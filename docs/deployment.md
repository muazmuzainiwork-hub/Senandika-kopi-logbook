# Hosting and private configuration

## Build

```sh
python3 build.py
```

The generated Worker entry point is `dist/server/index.js`. The Worker expects a Cloudflare D1 binding named `DB` and creates its ledger table on first use. Use a new database for a new deployment. The local preview uses disposable SQLite instead.

## Keep the app owner-only

This source does not include sign-in. The hosted app needs an owner-only access layer in front of **all** routes, including `/api/ledger` and the backup endpoints. Do not deploy the Worker and database as a publicly accessible app. A public GitHub repository does not make the running ledger public.

Use the deployment platform's private settings for the Worker and database binding. No project ID or live configuration is included here. A push to this repository does not deploy or sync the existing Senandika Kopi site.

## Optional DuitNow QR

For a private build, supply your own `src/duitnow-payment.jpeg` before building. The file is ignored by Git. The app shows the image under **Record payment → Show DuitNow QR** only if it is included at build time. Because the build embeds the image, keep the generated `dist/` private too.

Scanning the QR does not create a ledger entry. Record a payment manually after checking that you received it.

## Backups

Use **Settings → Backup and restore** to export a ledger copy for private storage. The backup may contain names, transactions, recipes, and balances. Keep it out of GitHub and verify the destination before restoring a backup.
