# Encrypted off-site backups (Neon Free → Cloudflare R2)

## What this protects

The weekly GitHub Actions workflow exports the Production Neon database and the
configured Neon Object Storage bucket, encrypts the combined archive locally
with age, and uploads only the encrypted archive to a private Cloudflare R2
bucket.

The database dump is made using a **direct, non-pooled database-owner connection**.
It includes every schema and table that role can read, including Neon Auth data
when the owner role has access to the neon_auth schema. The dump is custom-format
PostgreSQL and excludes source role ownership and ACL statements; roles and
least-privilege grants must be recreated from the ordered migrations/runbook.

The current Object Storage bucket is **player-assets**. The workflow downloads
every object key and byte, then includes the object files and a SHA-256 manifest
in the encrypted archive. Standard object keys and files are preserved. Custom
S3 user metadata and HTTP cache headers are not guaranteed to survive the
download/re-upload restore path; the app's image MIME type is inferred from
file extensions when uploaded again.

## Free-tier cost controls

- Cloudflare R2 Standard currently includes 10 GB-month storage, 1 million
  Class A operations and 10 million Class B operations per month; egress is
  free. Storage and operations above the allowance are billable. See
  [R2 pricing](https://developers.cloudflare.com/r2/pricing/).
- This workflow keeps one rolling archive at
  **pocket-worlds/latest.tar.zst.age**, rather than retaining many full copies.
  R2 bucket versioning must be disabled. S3's completed object replacement
  publishes the new archive at the same key; an unsuccessful upload does not
  intentionally delete the previous object.
- The script refuses to upload an archive larger than 9 GB, and also checks
  that the dedicated backup bucket would remain under 9 GB after replacement.
  This leaves a margin below R2's 10 GB free allowance. The check covers this
  bucket only: **other R2 buckets in the same Cloudflare account also use the
  same account allowance**, so check total R2 usage in the Cloudflare dashboard.
- Create a dedicated bucket and do not store unrelated objects in it. Keep it
  private, use Standard storage, and leave versioning off. Do not configure a
  lifecycle rule that expires the latest backup.
- Neon Free currently provides 1 GB Postgres storage per project and 5 GB
  Object Storage per project. That puts the full source data within the 9 GB
  archive ceiling today, but compression and future growth still need checking.
  If a backup grows past the guard, the job fails and preserves the previous
  remote backup.
- A weekly full snapshot gives a worst-case backup point approximately seven
  days old. Run the workflow manually before risky migrations or large data
  changes. Neon Free's short instant-restore history remains useful for recent
  mistakes, but is not the off-site copy.

## One-time setup

### 1. Create the encryption key on a trusted computer

Install the age utility, then run:

~~~bash
age-keygen -o pocket-worlds-backup.agekey
~~~

The command prints a public recipient beginning with age1. Save that
recipient in the GitHub Actions **variable** BACKUP_AGE_RECIPIENT. Keep
pocket-worlds-backup.agekey offline in a safe place, preferably with a
second offline copy. It is the private decryption key. Never upload it to
GitHub, R2, Neon, a chat, or the repository.

Losing this private key makes the encrypted backup unrecoverable.

### 2. Create a private R2 bucket

In Cloudflare Dashboard:

1. Open **R2 Object Storage** and create a Standard bucket named
   **pocket-worlds-backups**.
2. Keep public access disabled.
3. Keep bucket versioning disabled.
4. Create an R2 API token scoped only to this bucket with object read/write
   access. Do not use an account-wide administrator token.

The R2 endpoint is
**https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com**.
Set it as the GitHub Actions variable R2_ENDPOINT.

### 3. Create a read-only Neon Object Storage credential

Create a Neon credential scoped to **read** the Production player-assets
bucket. Do not reuse the application Function's credential and do not grant
write access. Copy the S3 endpoint, region, Access Key ID and Secret Access Key
from the Neon Object Storage connection details.

### 4. Add GitHub Actions variables and secrets

In the repository, open **Settings → Secrets and variables → Actions**.

Add these **Variables**:

| Variable | Value |
|---|---|
| OFFSITE_BACKUP_ENABLED | true (enable only after every secret is set) |
| BACKUP_AGE_RECIPIENT | The public age1 recipient |
| NEON_STORAGE_ENDPOINT | The Production Neon S3 endpoint |
| NEON_STORAGE_REGION | The region shown by Neon |
| NEON_STORAGE_BUCKET | player-assets |
| R2_ENDPOINT | https://<CLOUDFLARE_ACCOUNT_ID>.r2.cloudflarestorage.com |
| R2_BUCKET | pocket-worlds-backups |

Add these **Secrets**:

| Secret | Value |
|---|---|
| NEON_DATABASE_URL | Production direct/non-pooled PostgreSQL URL using a database-owner role |
| NEON_STORAGE_ACCESS_KEY_ID | Neon Object Storage read-only Access Key ID |
| NEON_STORAGE_SECRET_ACCESS_KEY | Neon Object Storage read-only Secret Access Key |
| R2_ACCESS_KEY_ID | R2 bucket-scoped Access Key ID |
| R2_SECRET_ACCESS_KEY | R2 bucket-scoped Secret Access Key |

Do not paste any secret into a GitHub issue, PR description, commit, workflow
file, or chat. Do not use the restricted pocket_worlds_api application role
for NEON_DATABASE_URL: it is intentionally unable to read Neon Auth and
administrative data. Use the database-owner URL, with connection pooling
turned off. A dump failure is safer than silently producing an incomplete
backup.

### 5. Run the first backup manually

After the PR containing this workflow is merged and all variables/secrets are
set:

1. Open **Actions → Encrypted Neon offsite backup**.
2. Choose **Run workflow** on main.
3. Confirm the job succeeds and the log reports the archive size and SHA-256.
4. In the private R2 bucket, verify
   **pocket-worlds/latest.tar.zst.age** exists and its size matches the job log.

The scheduled workflow runs every Monday at 03:17 Asia/Bangkok. If
OFFSITE_BACKUP_ENABLED is not exactly true, the backup job is skipped.
Pull-request runs only validate YAML and shell syntax; they do not connect to
Production or upload anything.

## Restore procedure

Restore into a **new Neon branch**, never directly over Production.

1. Download **pocket-worlds/latest.tar.zst.age** from the private R2 bucket.
2. On a trusted machine with the private pocket-worlds-backup.agekey, decrypt
   and extract:

~~~bash
age -d -i pocket-worlds-backup.agekey latest.tar.zst.age > latest.tar.zst
mkdir pocket-worlds-restore
tar --zstd -xf latest.tar.zst -C pocket-worlds-restore
~~~

3. Inspect pocket-worlds-restore/manifest.json and verify the database and
   asset SHA-256 values before restoring.
4. Create a new Neon restore branch. Use pg_restore --no-owner --no-acl
   against its direct connection string to restore
   pocket-worlds-restore/database.dump. Do not use --clean against a
   branch with existing application data.
5. Recreate the private player-assets bucket on that branch, then upload the
   extracted player-assets/ files using the new branch's own S3 credentials.
   Never reuse Production storage credentials on a restore branch.
6. Re-provision Neon Auth integration/provider configuration, Neon Function
   worldapi, Cloudflare Worker secrets and deployment, and other external
   services using the recovery runbook. The archive does not contain OAuth
   provider secrets, Neon Function deployments, Cloudflare Worker versions,
   TURN secrets or Durable Object runtime state.
7. Run docs/RECOVERY_CHECK.sql and complete the full recovery tests before
   any routing or Production cutover.

This restore procedure is documented but has **not yet been exercised against
an uploaded R2 archive**. Do not mark off-site recovery complete until the
first successful backup has been decrypted and restored on a disposable branch.

## Security and operational notes

- Backup contents are encrypted with the operator's age public key before
  upload. R2 stores ciphertext, not a plain SQL dump or readable player files.
- The workflow has read-only access to Neon database/storage and write access
  only to the dedicated R2 bucket.
- The workflow never writes to Neon or Production application services.
- Neon Auth provider metadata, OAuth client secrets, SMTP credentials, Cloudflare
  API tokens, TURN keys and GitHub secrets must remain in the operator's
  password manager/secret vault and be re-entered during recovery.
- Cloudflare Durable Object room/session state and any invitation metadata
  stored there are outside this Neon database/Object Storage backup.
- This first implementation keeps one latest full backup to fit the free
  allowance. It is not immutable/WORM storage and does not replace a second
  offline copy. Keep the age private key offline and periodically download the
  encrypted R2 archive to a separate trusted device.
