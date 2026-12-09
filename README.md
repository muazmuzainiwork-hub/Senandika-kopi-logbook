# Senandika Kopi Logbook

An owner-only coffee logbook for tracking pickups, customer credit and dues, and bean brew recipes. Record payments after you receive them. The app does not connect to your bank or reconcile DuitNow payments automatically.

- **Home and Ledger:** log pickups, record payments, see unpaid balances, and export customer statements.
- **Brew Guides:** save dose, yield, target time, grind size and tasting notes. The brew ratio is calculated from the weights. Search by brand or bean name and filter by brand, bean type, roast, source, or taste note.
- **Reports and Settings:** view monthly activity and charts, export CSV or print a PDF, manage coffee prices, and export or restore ledger backups.

## Recent updates

- A centered spinner appears while the ledger opens, with a static indicator for reduced-motion settings.
- Brew Guide search matches partial brand and bean names and works with the existing filters.
- Mobile forms scroll within the visible screen when the keyboard opens. The report month picker keeps focus when results refresh.

## Run locally

Requirements: Node.js 24+, Python 3, and Git. No npm packages are needed.

```sh
git clone https://github.com/muazmuzainiwork-hub/Senandika-kopi-logbook.git
cd Senandika-kopi-logbook
npm run dev
```

Open <http://127.0.0.1:3000>. Go to **Ledger → Add person** to start. The local preview starts empty and uses an in-memory SQLite database, so changes reset when the server stops. Set `PORT` to use a different port.

```sh
npm test
```

## Project structure

| Path | Purpose |
| --- | --- |
| `src/` | Browser UI, Worker routes, empty starter ledger, and PWA assets |
| `scripts/` | Local preview and SQLite adapter |
| `tests/` | Ledger, backup, brew guide, and report tests |
| `build.py` | Builds the Worker to `dist/server/index.js` |

## Hosting and data

The live app is deployed separately. This public repository contains no customer records, database backups, private payment QR, production credentials, or connection to the live database. For an independent deployment, see [Hosting and private configuration](docs/deployment.md).

[License](LICENSE)
