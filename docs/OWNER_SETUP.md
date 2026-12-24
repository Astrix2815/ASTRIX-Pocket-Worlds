# Pocket Worlds Owner Access

Owner access is a server-side role, not a browser preference.

## Enable the first Owner

1. Sign in to the same Neon Auth project that the production Pocket Worlds API uses.
2. Open the Neon project, select the production branch, then open **Auth → Users**.
3. Find the exact account intended to own the game. Copy its Neon Auth user ID (the immutable user ID, not the email, display name, or public player ID).
4. In the deployed Neon Function `worldapi` environment variables, add:
   - `OWNER_USER_IDS` = the exact Neon Auth user ID copied in step 3.
5. Save the variable and redeploy the Neon Function. Sign out and back into Pocket Worlds, then open Play Mode. The Owner badge should appear only after the API verifies the session.

For more than one trusted owner, use comma-separated Neon Auth user IDs. Keep this allowlist small. Never put this variable in the frontend's `VITE_*` variables, GitHub source, a public Worker variable, or a world/player save.

## What the role grants

The backend returns the Owner role only to a verified allowlisted subject. Owner inherits the existing player-report review permission and can load the report queue and record review transitions with an audit record. Additional economy/world/release administration APIs are not claimed by this first Owner panel. The role check does not grant access based on account display names.

## Safety boundary

If `OWNER_USER_IDS` is absent, nobody receives the Owner role. A non-owner receives `403 OWNER_FORBIDDEN`. Do not guess the subject ID; the UI must remain hidden until the exact account is confirmed.

The mini-game preview intentionally has no production auth/API endpoints, so it will not display the Owner badge. This protects production data while the feature branch is tested.
