# Permission matrix

Enforced in the API by `workers/api/src/lib/permissions.ts` (`can(role, action, module)`), never only in the UI.
A permission failure returns **403**, never 404.

| Role | view | create | edit | archive | upload | approve | export |
|---|---|---|---|---|---|---|---|
| owner, partner | yes | yes | yes | yes | yes | yes | yes |
| manager | yes | yes | yes | yes | yes | no | yes |
| supervisor | yes | yes | yes | no | yes | no | no |
| vet (health, medicine, cow modules only) | yes | yes | yes | no | yes | no | no |
| operator | yes | yes | no | no | yes | no | no |

Current state: the database `partners.role` column only allows `owner` and `partner`, and `AUTH_DISABLED=true`
runs every request as the first owner. The matrix is built and unit tested, but other roles cannot exist yet and
nothing is restricted in practice until login is turned back on and a roles migration is added.

Photos live in the private R2 bucket (`STORAGE`). They are served only by `GET /api/v1/media/file/:id`
(company scoped, `Cache-Control: private`). The bucket is never public.

Tests: `node --experimental-strip-types --test workers/api/test/permissions.test.mjs`
