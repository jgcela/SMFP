# API of the phone apps (version 1, families only)

Every address belongs to one school: `/s/<code>/api/app/v1/...` (St. Mary: `stmary`).
Answers are JSON and never cached. Errors look like `{ "error": { "code", "message", ... } }`.
Signed-in calls send `Authorization: Bearer <token>` (the token from sign-in). A session
lasts 30 days from the last time the app used it.

| Method | Address | Who | What |
|---|---|---|---|
| GET | `/api/app/v1/version` | anyone | `minVersion` of the app that still works (env `APP_MIN_VERSION`) |
| GET | `school` | anyone | name, logo and colours of the school; unknown code → 404 `not-found`, suspended → 403 `suspended` |
| POST | `sign-in` `{email, password}` | family | `{token, family}`; 401 wrong, 403 `not-family`/`status`, 429 too many tries |
| POST | `sign-out` | family | ends the session |
| GET | `me` | family | family and the school's look |
| GET | `home` | family | `alert` (school notice, or next no-school day), `upcoming` (14 days), `popularDocuments`, `quickLinks` |
| GET | `calendar[?from&to]` | family | `events`, `categories` with colours, `pdf` |
| GET | `documents` | family | groups and documents |
| GET | `documents/<id>` | family | `url` of an uploaded document, valid 10 minutes |
| GET | `family` | family | details, children, absences and requests sent, form choices |
| POST | `family/absences` `{childId, dateFrom, dateTo?, reason, note?}` | family | 201; 422 with `field` |
| POST | `family/requests` `{type, date, childId?, message}` | family | 201; 422 with `field` |
| POST | `family/details` `{parentNames, phone, contact2Name?, contact2Phone?, contact2Relation?}` | family | 200; 422 with `field` |
| GET | `volunteer` | family | opportunities, spots left, `signedUp` |
| POST / DELETE | `volunteer/<id>` | family | sign up / cancel; 409 `full` or `closed` |
| GET | `staff-favorites` | family | staff cards, photo links valid 1 hour |
| GET | `wishlists` | family | teachers' wishlists |
| GET | `contact` | family | office, people, other links |

Links come as `{ url, documentId?, external }`: when `documentId` is there, open it
through `documents/<id>`. Sections the school does not use answer 404 `module-off`.
A token only works at its own school's address.

Checks: `scripts/test-app-api.ts` (throwaway database; instructions at the top).
