# Relay Desk

A MERN equipment checkout app for a small studio or campus library. A desk attendant can see who has a camera, when it is due and whether it is safe to lend it again. Each asset has a unique tag and can have only one active loan.

![Relay Desk with eight sample assets and an overdue recorder](docs/inventory.png)

## Try it locally

Use Node.js 22.13+ (tested with 22.17.1), npm and a running MongoDB 7 or 8 instance. The app defaults to a local database named `relay_desk` on port 27017. To override the defaults, copy `.env.example` to `.env` and edit it locally. Keep credentials out of Git.

```sh
git clone https://github.com/aditya11h/relay-desk.git
cd relay-desk
npm ci
npm run build
npm run seed
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). The optional seed command inserts eight fictional items only when the collection is empty. To start with an empty inventory, skip that command. Rebuild after changing the frontend and restart after changing the server.

### One-minute walkthrough

1. Choose **Overdue** to find the field recorder. Choose **All items** to reset the status filter.
2. Select **Add item**. Enter a name, a unique tag like `CAM-42` and a category. Tags are trimmed and uppercased.
3. Choose **Check out**. Enter a borrower and a date from today onward. Reload and search by borrower to confirm the loan persisted.
4. Select **Return**, confirm, then use the history icon to see the completed loan. The item becomes available again.
5. To try a conflict, open the same available item in two tabs before checking it out. Submit both forms. The second tab offers a refresh so the attendant can review the current borrower.

<details>
<summary>Mobile borrower search</summary>

<img src="docs/mobile.png" alt="Mobile search for Morgan showing one camera due today" width="320">

</details>

## Architecture

React renders the filters, inventory rows and native dialogs in [src/main.jsx](src/main.jsx). [src/api.js](src/api.js) wraps Fetch and retains HTTP status for conflict recovery. Vite produces the static bundle. One Express server serves the bundle and JSON routes from the same origin. [server/db.js](server/db.js) defines Mongoose schemas and indexes. [server/app.js](server/app.js) validates the request and updates MongoDB.

| Request | Input | Success |
| --- | --- | --- |
| GET /api/items | None | 200 with items, categories and today's UTC date |
| POST /api/items | name, tag, category | 201 with the saved item |
| POST /api/items/:id/checkout | borrower, due (YYYY-MM-DD) | 200 with the new current loan |
| POST /api/items/:id/return | loanId from current._id | 200 with the updated history |

Invalid fields or IDs return 400, missing items 404, duplicate tags or stale operations 409 and oversized JSON 413. The client displays the error and preserves input on validation failures.

**Why store loans inside the asset?** A checkout matches both the asset ID and `current: null` in one MongoDB write. A return matches the current loan ID, prepends the completed loan to history, keeps the newest 20 entries and clears the active loan in one update. A competing write cannot overwrite the winning checkout. A delayed return cannot clear a subsequent loan, even if the borrower names match.

**Dates and filters.** The server compares normalized calendar dates in UTC. An item due today remains on loan until the next UTC day. Overdue and on-loan counts are mutually exclusive. The cards show inventory totals while the footer reports filtered results.

## Verification

With MongoDB running, use the following commands after building the client.

```sh
npm test
npm run test:ui
```

Each suite creates a unique temporary database using the local MongoDB service or `TEST_MONGODB_URI`. The account must be able to create and drop that temporary database. Tests never select the application database. The browser test uses Playwright Core with installed Microsoft Edge. Set `BROWSER_CHANNEL=chrome` in .env to use installed Chrome instead. Set `CAPTURE=1` for the browser test to refresh the screenshots.

| Check | Observed result |
| --- | --- |
| Production build | Vite built the React bundle successfully |
| Five API integration tests | Passed against local MongoDB, including duplicate tags, malformed input, leap dates, concurrent checkout, stale returns and history truncation |
| Desktop and 390 px browser workflow | Passed creation, duplicate recovery, filtering, loan persistence after reload, return, history and recovery after a failed fetch |
| Two-tab regression | An old return was rejected. Refresh showed the new borrower and a direct database read confirmed the loan remained active |

## AI-assisted development

I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) with OpenRouter for a read-only backend review and a follow-up React review. Codex assisted with implementation, tests and documentation. The checks below distinguish suggestions from observed behavior.

| Activity | Code0 feedback | Independent verification and outcome |
| --- | --- | --- |
| Concurrent checkout | Code0 identified the conditional update as the guard against double checkout. | Two concurrent HTTP requests produced exactly one 200 and one 409. The conditional write stayed in place. |
| Return identity | Code0 flagged the original timestamp match and disabled subdocument IDs. | I compared the original route with the revised schema. The final API uses the loan ObjectId. Duplicate and stale returns both returned 409. |
| Date validation | Code0 distinguished the strict due-date check from the original permissive timestamp parser. | The suite accepted today and a leap day, rejected invalid calendar dates and rejected a free-form date as a loan ID. |
| History testing | Code0 suggested testing the 20-entry cap and conflict paths with an in-memory database. | I used a separate database on a real MongoDB server. After 21 returns, the newest 20 remained in reverse order. |
| Conflict recovery | Code0 suggested reloading and automatically retrying a return based on the earlier timestamp design. | I rejected automatic retry because it could target another borrower's loan. The UI now offers a manual refresh. A two-tab test verified that refresh performs no return. |

## Scope and limitations

This is a local, single-desk demo with no login or access controls. It binds to loopback. Use fictional borrower names and keep it off the public internet. A production rollout would need authentication, authorization, a retention policy and audit storage. Inventory loads in one request, history is capped per item and other tabs do not update live. Refresh after other users make changes or at UTC midnight.
