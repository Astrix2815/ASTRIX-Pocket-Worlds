#!/usr/bin/env bash
set -Eeuo pipefail

required_vars=(
  NEON_DATABASE_URL
  NEON_STORAGE_ENDPOINT
  NEON_STORAGE_REGION
  NEON_STORAGE_BUCKET
  NEON_STORAGE_ACCESS_KEY_ID
  NEON_STORAGE_SECRET_ACCESS_KEY
  BACKUP_AGE_RECIPIENT
  R2_ENDPOINT
  R2_BUCKET
  R2_ACCESS_KEY_ID
  R2_SECRET_ACCESS_KEY
)
for name in "${required_vars[@]}"; do
  if [[ -z "${!name:-}" ]]; then
    echo "::error::Missing required backup configuration: ${name}"
    exit 1
  fi
done

for command_name in psql pg_dump aws age tar zstd python3 sha256sum; do
  command -v "$command_name" >/dev/null 2>&1 || {
    echo "::error::Required command not found: $command_name"
    exit 1
  }
done

work_root="${RUNNER_TEMP:-/tmp}"
work_dir="$(mktemp -d "$work_root/pocket-worlds-backup.XXXXXX")"
stage_dir="$work_dir/stage"
archive_path="$work_dir/pocket-worlds.tar.zst.age"
mkdir -p "$stage_dir/player-assets"
trap 'rm -rf "$work_dir"' EXIT

echo "Checking the direct Neon database connection and PostgreSQL client version..."
server_version_num="$(psql -X -A -t -v ON_ERROR_STOP=1 "$NEON_DATABASE_URL" -c 'SHOW server_version_num;')"
server_major="$((server_version_num / 10000))"
dump_version="$(pg_dump --version)"
dump_major="$(printf '%s\n' "$dump_version" | awk '{print $NF}' | cut -d. -f1)"
if [[ ! "$server_major" =~ ^[0-9]+$ || ! "$dump_major" =~ ^[0-9]+$ || "$dump_major" -lt "$server_major" ]]; then
  echo "::error::pg_dump must be the same major version as or newer than the Neon server. Server major=$server_major; client=$dump_version"
  exit 1
fi

echo "Exporting PostgreSQL, including every schema accessible to the database-owner role..."
pg_dump \
  --format=custom \
  --no-owner \
  --no-acl \
  --compress=6 \
  --file="$stage_dir/database.dump" \
  "$NEON_DATABASE_URL"

echo "Copying the private Neon Object Storage bucket to the temporary backup directory..."
env \
  AWS_ACCESS_KEY_ID="$NEON_STORAGE_ACCESS_KEY_ID" \
  AWS_SECRET_ACCESS_KEY="$NEON_STORAGE_SECRET_ACCESS_KEY" \
  AWS_DEFAULT_REGION="$NEON_STORAGE_REGION" \
  aws s3 sync \
    "s3://$NEON_STORAGE_BUCKET" \
    "$stage_dir/player-assets" \
    --endpoint-url "$NEON_STORAGE_ENDPOINT" \
    --region "$NEON_STORAGE_REGION" \
    --only-show-errors

echo "Building a manifest with checksums without printing player data..."
python3 - "$stage_dir" "$server_version_num" "$dump_version" <<'PY'
import hashlib
import json
import os
import pathlib
import sys
from datetime import datetime, timezone

stage = pathlib.Path(sys.argv[1])
server_version_num = int(sys.argv[2])
dump_version = sys.argv[3]

def digest(path: pathlib.Path) -> str:
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()

database = stage / "database.dump"
assets_root = stage / "player-assets"
asset_entries = []
total_asset_bytes = 0
for path in sorted(p for p in assets_root.rglob("*") if p.is_file()):
    size = path.stat().st_size
    total_asset_bytes += size
    asset_entries.append({
        "key": path.relative_to(assets_root).as_posix(),
        "bytes": size,
        "sha256": digest(path),
    })

manifest = {
    "format": "astrix-pocket-worlds-offsite-backup-v1",
    "createdAt": datetime.now(timezone.utc).isoformat(),
    "sourceCommit": os.environ.get("GITHUB_SHA", "manual"),
    "postgresServerVersionNum": server_version_num,
    "pgDumpVersion": dump_version,
    "database": {
        "file": "database.dump",
        "bytes": database.stat().st_size,
        "sha256": digest(database),
    },
    "objectStorage": {
        "bucket": os.environ["NEON_STORAGE_BUCKET"],
        "objectCount": len(asset_entries),
        "totalBytes": total_asset_bytes,
        "objects": asset_entries,
    },
}
(stage / "manifest.json").write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8",
)
print(
    f"Prepared database={manifest['database']['bytes']} bytes; "
    f"assets={len(asset_entries)} objects / {total_asset_bytes} bytes."
)
PY

stage_bytes="$(du -sb "$stage_dir" | awk '{print $1}')"
available_bytes="$(df -PB1 "$work_root" | awk 'NR == 2 {print $4}')"
minimum_free_bytes="$((stage_bytes + 536870912))"
if (( available_bytes < minimum_free_bytes )); then
  echo "::error::Not enough temporary disk space to create the encrypted archive safely."
  exit 1
fi

echo "Creating the compressed, client-side encrypted backup archive..."
tar \
  --sort=name \
  --mtime='UTC 1970-01-01' \
  --owner=0 \
  --group=0 \
  --numeric-owner \
  --use-compress-program='zstd -T2 -6' \
  -C "$stage_dir" \
  -cf - . | age -r "$BACKUP_AGE_RECIPIENT" -o "$archive_path"

archive_bytes="$(stat -c '%s' "$archive_path")"
archive_sha256="$(sha256sum "$archive_path" | awk '{print $1}')"
maximum_archive_bytes=9000000000
if (( archive_bytes <= 0 || archive_bytes > maximum_archive_bytes )); then
  echo "::error::Encrypted backup is empty or exceeds the 9 GB safety ceiling. Existing remote backup was not changed."
  exit 1
fi

backup_key="pocket-worlds/latest.tar.zst.age"
r2() {
  env \
    AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" \
    AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" \
    AWS_DEFAULT_REGION=auto \
    "$@"
}

echo "Checking that the destination is a dedicated, non-versioned R2 bucket..."
versioning_json="$(r2 aws s3api get-bucket-versioning \
  --bucket "$R2_BUCKET" \
  --endpoint-url "$R2_ENDPOINT" \
  --region auto \
  --output json)"
versioning_status="$(printf '%s' "$versioning_json" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("Status", ""))')"
if [[ "$versioning_status" == "Enabled" || "$versioning_status" == "Suspended" ]]; then
  echo "::error::Disable R2 bucket versioning. This workflow keeps one rolling backup object to stay within the free storage allowance."
  exit 1
fi

listing="$(r2 aws s3 ls "s3://$R2_BUCKET/" --recursive --summarize \
  --endpoint-url "$R2_ENDPOINT" --region auto)"
existing_bucket_bytes="$(printf '%s\n' "$listing" | awk '/Total Size:/ {print $3}' | tail -n1)"
existing_bucket_bytes="${existing_bucket_bytes:-0}"
if [[ ! "$existing_bucket_bytes" =~ ^[0-9]+$ ]]; then
  echo "::error::Could not determine current destination bucket usage; refusing to upload."
  exit 1
fi

old_backup_bytes="$(r2 aws s3api head-object \
  --bucket "$R2_BUCKET" \
  --key "$backup_key" \
  --endpoint-url "$R2_ENDPOINT" \
  --region auto \
  --query ContentLength \
  --output text 2>/dev/null || true)"
if [[ ! "$old_backup_bytes" =~ ^[0-9]+$ ]]; then
  old_backup_bytes=0
fi
if (( old_backup_bytes > existing_bucket_bytes )); then
  echo "::error::Destination bucket size check was inconsistent; refusing to upload."
  exit 1
fi

other_bucket_bytes="$((existing_bucket_bytes - old_backup_bytes))"
projected_bucket_bytes="$((other_bucket_bytes + archive_bytes))"
maximum_bucket_bytes=9000000000
if (( projected_bucket_bytes > maximum_bucket_bytes )); then
  echo "::error::The new backup would take this dedicated bucket above 9 GB. Existing backup was preserved; check account-wide R2 usage and reduce the data footprint before retrying."
  exit 1
fi

echo "Uploading the encrypted archive to the private R2 bucket..."
r2 aws s3 cp "$archive_path" "s3://$R2_BUCKET/$backup_key" \
  --endpoint-url "$R2_ENDPOINT" \
  --region auto \
  --metadata "sha256=$archive_sha256,format=age-tar-zstd" \
  --no-progress \
  --only-show-errors

uploaded_bytes="$(r2 aws s3api head-object \
  --bucket "$R2_BUCKET" \
  --key "$backup_key" \
  --endpoint-url "$R2_ENDPOINT" \
  --region auto \
  --query ContentLength \
  --output text)"
uploaded_sha256="$(r2 aws s3api head-object \
  --bucket "$R2_BUCKET" \
  --key "$backup_key" \
  --endpoint-url "$R2_ENDPOINT" \
  --region auto \
  --query 'Metadata.sha256' \
  --output text)"
if [[ "$uploaded_bytes" != "$archive_bytes" || "$uploaded_sha256" != "$archive_sha256" ]]; then
  echo "::error::The uploaded object did not pass the size/checksum metadata verification."
  exit 1
fi

echo "::notice::Encrypted offsite backup uploaded and verified: key=$backup_key bytes=$uploaded_bytes sha256=$uploaded_sha256"
