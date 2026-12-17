# Demo school and school data sources

The portal reads a school's roster (families, students, teachers, classes) through
`lib/sis` and never calls a student information system directly.

| `schools.sis_source` | Where the roster comes from | File |
|---|---|---|
| `none` | Nothing: families sign up with the school code, or come from the FACTS file import | — |
| `mock` | Made-up people (Faker) in OneRoster 1.2 format. Only for a school with `is_demo = true` (database rule) | `lib/sis/mock.ts` |
| `oneroster` | Any OneRoster 1.2 server. Settings in `schools.sis_config` (`baseUrl`, `schoolId`, `tokenUrl`, optional `scope`); client id and secret in the environment as `SIS_<CODE>_CLIENT_ID` / `SIS_<CODE>_CLIENT_SECRET` | `lib/sis/oneroster-adapter.ts` |
| `facts` | Not written yet: waits for FACTS' API documentation. Fails with a clear message | `lib/sis/facts-adapter.ts` |

`lib/sis/sync.ts` copies the roster into `families` / `children` / `child_years`
(only rows with `sis_id` in that school; it never deletes). Staff run it from
**Families → School data → Sync now**.

Not covered yet, on purpose: grades, attendance, billing and messages. They are not
in OneRoster's rostering part and their FACTS format is unknown.

## The demo school (`/s/demo`)

```
DEMO_DATABASE_URL=postgres://… DEMO_PASSWORD='…' npx tsx scripts/demo-school.ts [--reset]
```

Creates "Maple Grove Demo School": 61 made-up households (one child in shared custody),
99 students, 15 teachers, 43 classes, a notice, six calendar events, and three sign-ins
(`office@demo.famitenly.test` for the staff panel, `parent1@` and `parent2@` for two
families), all with `DEMO_PASSWORD`. Emails are `example.com` / `.test` and phones
555-01xx, so nothing reaches a real person. It refuses to run if a non-demo school
already uses the code `demo`.

`sis_config` for the demo: `{"seed": 2026, "families": 60, "round": 0}`. Setting
`round` to 1 simulates changes in the school's system (a new family, a withdrawn
student, a grade change) for the next sync.

## Tests

```
createdb sis_test && psql sis_test -f db/schema.sql
TEST_DATABASE_URL=postgres://…/sis_test npx tsx scripts/test-sis.ts
```
