# SFITS v2 Legacy Audit

Audit performed against the `sfits-v2` branch. No database files or records were changed.

## Active V2 backend

- `Backend/server.js`: package entry point (`npm start`); mounts the V2 API and serves `Frontend/`.
- `Backend/routes/`, `controllers/`, `services/`, `middleware/`, `validators/`, and `config/db.js`: active modular V2 implementation.
- `Backend/tests/phase5.test.js`, `phase6.test.js`, and `phase7.test.js`: retained V2 integration tests.
- `Frontend/login.html`, `signup.html`, `auth.js`, and `logout.html`: current cookie-authentication flow.

## Legacy files with no active runtime reference found

- `Backend/server.legacy.js`: the old monolithic Express server, bearer-token in-memory session implementation, schema mutation/seed startup logic, and old route definitions. `package.json` starts `Backend/server.js`; no current source imports `server.legacy.js`. Retained because old frontend pages still depend on its endpoints and removal would break them.
- `Database/schema.sql` and `Database/seed.sql`: legacy database assets; no runtime references found. Retained because they may document/preserve the original project.

## Shared files retained

- `Database/schema_v2.sql`, `migration_v2.sql`, and `seed_v2.sql`: database artifacts retained; no scripts were run.
- `Frontend/styles.css` and `theme.js`: shared visual/theme assets. `theme.js` uses localStorage for theme preference only, not authentication.
- `Backend/.env.example`, root package manifests, and existing tests.

## Further investigation / current compatibility gaps

`Backend/server.js` does not mount the old route set. The following calls remain in frontend pages and have no compatible V2 route as currently defined:

- Founder pages: `GET /startups/:user_id` is represented by authenticated `GET /api/startups/my`, but startup dashboard data (`/startupDashboard/:startup_id`) has no matching endpoint. Startup page CRUD calls (`/addStartup`, `/updateStartup`, `/deleteStartup`) need page-level rewrites to V2's `POST /api/startups`, `PUT /api/startups/:startup_id`, and ownership-protected routes.
- Founder management pages: `/addFounder`, `/founders/:user_id`, `/updateFounder`, and `/deleteFounder/:id` do not match V2's startup-scoped founder endpoints (`/api/startups/:startup_id/founders` and `/:founder_id`).
- Funding page: `/addFunding` and `/funding/:user_id` do not match V2's startup-scoped rounds endpoints (`/api/startups/:startup_id/rounds`).
- Cap table/history pages: `/capTableAtDate/:startup_id` has no date-filtered V2 equivalent; V2 provides current `/api/startups/:startup_id/cap-table` and `/equity-history`.
- Investor dashboard/pages: `/getInvestor/:user_id` and `/investorSummary/:investor_id` have no equivalent as written. Investor investments do have authenticated `GET /api/investors/investments`; browsing startups and rounds does not have a corresponding V2 discovery API.
- Investor investment page: `/allRounds` and `/addInvestment` have no matching V2 routes. V2 uses invitations and commitments, followed by founder confirmation.
- Investor directories: old `/investors`, `/addInvestor`, and `/updateInvestor` do not match V2's founder-only `/api/investors/directory`; investor profile is self-managed at `/api/investors/profile`.

These pages still use localStorage user IDs and, in places, bearer-token headers. They need coordinated UI and data-flow changes before they can use cookie-authenticated V2 APIs. Those changes were left out to avoid inventing routes or altering the broader dashboard workflows.

## CSP and authentication changes

- Helmet remains enabled. CSP permits same-origin resources, Tailwind CDN, jsDelivr (Chart.js/Remix Icon), and inline styles needed by the existing HTML. Tailwind CDN requires `unsafe-eval`; inline JavaScript is blocked.
- Login/signup event handlers moved to `Frontend/auth.js`; login and signup now call `/api/auth/login` and `/api/auth/signup` with same-origin credentials and parse the V2 JSON contract.
- Login verifies the new HttpOnly cookie through `/api/auth/me` before routing by the returned role. No JWT is written to browser storage.
- Logout links now post to `/api/auth/logout` through `Frontend/logout.html`.

## Known risks

- Most non-authentication HTML pages still contain inline scripts and inline event attributes. Under this CSP, those inline scripts/handlers are blocked. They also still contain legacy API calls. The strict inline-script policy is therefore not yet compatible with every page.
- Tailwind's CDN build depends on `unsafe-eval` and remote script availability. A self-hosted/prebuilt Tailwind stylesheet would remove that dependency, but is a wider styling change.
- Signup creates a `USERS` row only; it does not create a founder/investor profile. Existing V2 flows require those role profiles for some features.
- `Backend/server.legacy.js` contains startup-time schema and data mutations. Do not execute it against the V2 database.
