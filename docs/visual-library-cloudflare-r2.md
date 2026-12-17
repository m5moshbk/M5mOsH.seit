# M5mOsH AI — Cloud Visual Library (R2) Readiness

Status: **blocked on enabling Cloudflare R2 in the account**. The Cloudflare API returned error 10042: "Please enable R2 through the Cloudflare Dashboard." No bucket or Worker has been created.

## Existing state
- The current visual library is part of `index.html`.
- Image records are stored in browser IndexedDB (`m5mosh-visual-library`).
- JSON export/import is available for local backup and restore.
- Local browser storage is device/browser-specific and is not a cloud backup.
- Do not claim cloud sync or Render deployment until tested.

## Target architecture
1. Private R2 bucket: `m5mosh-visual-assets`.
2. Cloudflare Worker API as the only object access layer.
3. Metadata database (D1 or the app's authenticated backend) for owner, object key, filename, MIME type, byte size, category, timestamps, and access policy.
4. Authenticated upload/download/delete endpoints. Derive ownership from a verified session; never trust a client-supplied owner ID.
5. Browser requests short-lived upload/download grants from the authenticated API. Never expose R2 access keys or Worker secrets in frontend code.
6. CORS allowlist limited to the production site origin and required methods/headers. Keep the bucket private; do not enable public bucket access by default.

## Required security and validation
- Require an authenticated user for list, upload, read, and delete.
- Enforce an allowlist of image MIME types and verify file signatures server-side.
- Set explicit maximum file size and per-user quotas.
- Generate opaque object keys server-side; do not use raw user filenames as keys.
- Apply rate limits and request-size limits.
- Set private cache behavior; do not place private media in shared public caches.
- Keep secrets in Worker environment bindings, never in GitHub or browser JavaScript.
- Preserve the local library and backup/restore until cloud upload, download, deletion, and recovery are tested end-to-end.

## Activation checklist
1. In Cloudflare Dashboard, open R2 Object Storage and enable the service / complete any required billing setup.
2. Create the private bucket `m5mosh-visual-assets`.
3. Confirm the intended production origin for CORS (currently the app URL is `https://m5mosh-seit.onrender.com`; verify the final custom domain before locking CORS).
4. Decide which existing authentication system will issue and verify user sessions. Do not deploy an upload endpoint until this is established.
5. Create the Worker with an R2 binding and authenticated API routes.
6. Configure secrets and environment variables in Cloudflare, not in source control.
7. Integrate the UI with cloud sync while retaining local export/import as a fallback.
8. Test unauthorized access, cross-user isolation, oversized files, invalid file types, upload/download/delete, and restore.
9. Verify the production deployment manually.

## Current blocker
The connected Cloudflare account could be identified, but listing R2 buckets failed with API error 10042 because R2 has not been enabled in the Dashboard. Continue after activation; do not create a fake success state or expose a public bucket as a shortcut.
