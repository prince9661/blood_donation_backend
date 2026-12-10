# Blood Donation Platform: Backend Plan

Nov 25, 2026 · @Prince

## Requirements

A mobile blood donation platform with three roles (user, hospital, admin) where emergency requests reach nearby compatible donors in widening rings: 2 km, 5 km, 10 km, then everyone.

**Functional**

- Email signup and login; blood group is required at signup. Email verification and password reset.
- Access token (15 min) and refresh token (7 to 30 days) with rotation; refresh tokens stored hashed in the DB.
- Roles `user`, `hospital`, `admin`, enforced by RBAC middleware.
- Donor eligibility: about 90 days since last donation (make it a config value, some regions use 56), age 18 to 65, availability toggle.
- Blood compatibility matrix (for example O- can donate to every group), not just an exact group match.
- Blood requests with urgency, units needed, hospital or location, and an expiry.
- Escalating notifications: 2 km, 5 km, 10 km, then all users, with a wait window between stages.
- Donor accept or decline responses.
- Hospital confirmation that the donation really happened; only this awards points.
- Points, badges and a leaderboard.
- Hospital blood inventory.
- Admin: manage users, verify hospitals, view all requests, analytics, handle reports.
- Push notifications (FCM), an in-app notification list, and optional SMS fallback.

**Non-functional**

- Geo queries with PostGIS: a `geography(Point)` column, a GiST index, and `ST_DWithin`.
- Background jobs for escalation timers with BullMQ + Redis. Do not use `setTimeout`; it dies on restart.
- Security: bcrypt or argon2, helmet, rate limiting, input validation (Zod or Joi), CORS.
- Privacy: never expose a donor's exact location or phone number until they accept.
- Audit logs for admin actions, pagination on every list, one consistent error format.

**Stack:** Node.js, Express, PostgreSQL + PostGIS, Redis, BullMQ, Firebase Cloud Messaging, JWT, Zod, Prisma or `pg`/Knex, Docker, Jest + Supertest, Swagger.

## API endpoints

Base URL `/api/v1`. Conventions: plural nouns, kebab-case, HTTP verbs carry the action.

**Auth**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create account with blood group |
| POST | `/auth/login` | Returns access + refresh token |
| POST | `/auth/refresh-token` | Rotate refresh token, new access token |
| POST | `/auth/logout` | Revoke current refresh token |
| POST | `/auth/logout-all` | Revoke all sessions |
| POST | `/auth/verify-email` | Confirm email |
| POST | `/auth/resend-verification` | Resend verification mail |
| POST | `/auth/forgot-password` | Send reset link |
| POST | `/auth/reset-password` | Set new password via token |
| PATCH | `/auth/change-password` | Change while logged in |

**Users (me)**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/users/me` | Own profile |
| PATCH | `/users/me` | Name, phone, blood group, DOB, gender |
| PUT | `/users/me/location` | Lat/lng, sent when the app opens |
| PATCH | `/users/me/availability` | Available or not |
| POST | `/users/me/device-tokens` | Register FCM token |
| DELETE | `/users/me/device-tokens/:tokenId` | Remove FCM token |
| GET | `/users/me/eligibility` | Eligible now, next eligible date |
| GET | `/users/me/donations` | Donation history |
| GET | `/users/me/points` | Balance and ledger |
| DELETE | `/users/me` | Delete account |

**Blood requests**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/blood-requests` | Create request |
| GET | `/blood-requests` | List; filters: status, bloodGroup, urgency, page |
| GET | `/blood-requests/mine` | My requests |
| GET | `/blood-requests/nearby` | Open requests near me I can fulfil |
| GET | `/blood-requests/:id` | Detail |
| PATCH | `/blood-requests/:id` | Edit while open |
| POST | `/blood-requests/:id/cancel` | Cancel |
| POST | `/blood-requests/:id/fulfil` | Requester marks complete |
| POST | `/blood-requests/:id/escalate` | Manually push to next radius |

**Donor responses**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/blood-requests/:id/responses` | Accept or decline |
| GET | `/blood-requests/:id/responses` | Requester or hospital sees who accepted |
| PATCH | `/blood-requests/:id/responses/:responseId` | Withdraw |

**Donations (confirmation and points)**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/donations` | Hospital records a donation against a request |
| POST | `/donations/:id/confirm` | Hospital confirms it was given |
| POST | `/donations/:id/reject` | Donor did not show up or was ineligible |
| GET | `/donations/:id` | Detail |

**Hospitals**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/hospitals/register` | Create hospital account, pending admin approval |
| GET | `/hospitals` | List |
| GET | `/hospitals/nearby` | Hospitals near me |
| GET | `/hospitals/:id` | Detail |
| PATCH | `/hospitals/me` | Update own profile |
| GET | `/hospitals/me/inventory` | Blood stock |
| PUT | `/hospitals/me/inventory/:bloodGroup` | Update units |
| GET | `/hospitals/me/requests` | Requests routed to this hospital |
| POST | `/hospitals/me/requests/:id/accept` | Hospital confirms it has stock |
| GET | `/hospitals/me/donations` | Donations handled |

**Notifications**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/notifications` | List |
| PATCH | `/notifications/:id/read` | Mark read |
| PATCH | `/notifications/read-all` | Mark all read |
| DELETE | `/notifications/:id` | Delete |

**Points and leaderboard**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/leaderboard` | Top donors, optionally by city |
| GET | `/badges` | All badges |
| GET | `/users/me/badges` | My badges |

**Admin** (all under `/admin`)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/admin/users` | List users |
| GET | `/admin/users/:id` | User detail |
| PATCH | `/admin/users/:id/status` | Ban, suspend, activate |
| GET | `/admin/hospitals` | List hospitals |
| PATCH | `/admin/hospitals/:id/verification` | Approve or reject |
| GET | `/admin/blood-requests` | All requests |
| PATCH | `/admin/blood-requests/:id/status` | Override status |
| GET | `/admin/donations` | All donations |
| POST | `/admin/points/adjust` | Manual point correction |
| GET | `/admin/stats` | Donations, active requests, response time |
| GET | `/admin/reports` | Abuse or fake-request reports |
| PATCH | `/admin/reports/:id` | Resolve a report |
| GET | `/admin/settings` | Radius steps, wait times, points, cooldown days |
| PATCH | `/admin/settings` | Change settings |
| GET | `/admin/audit-logs` | Admin action log |

**Utility**

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/meta/blood-groups` | Blood groups and compatibility matrix |

## Core logic notes

**Escalation flow** (runs as a background job):

1. Request created. Find eligible, available donors with a compatible blood group within 2 km (`ST_DWithin`) and notify them. Schedule a check in about 5 minutes (shorter for critical requests).
2. If there is no accepted response, notify the 5 km ring, excluding anyone already notified. Schedule the next check.
3. Repeat for 10 km, then notify all compatible users.
4. Stop immediately when the request is fulfilled, cancelled or expired. Store `notified_at` and `stage` per donor so nobody is notified twice.

**Points:** award only when the hospital confirms the donation (`donations.status = confirmed`), inside a DB transaction, by writing a row to a `points_ledger` table instead of incrementing a counter. This keeps points auditable and blocks fake farming.

**Suggested tables:** `users`, `refresh_tokens`, `donor_profiles` (blood group, location, last\_donation\_at, is\_available), `hospitals`, `hospital_inventory`, `blood_requests`, `request_notifications` (stage, sent\_at), `request_responses`, `donations`, `points_ledger`, `badges`, `user_badges`, `notifications`, `device_tokens`, `reports`, `audit_logs`, `settings`.

## Roadmap

Roughly 7 to 9 weeks solo. Phases 2 and 3 are the heart of the app; everything else layers on after them.

| Phase | Time | Goal |
| --- | --- | --- |
| 0. Setup | 2 to 3 days | Repo, Express structure, Docker (Postgres + PostGIS, Redis), env config, error handling, logging, Swagger |
| 1. Auth and users | 1 week | Register and login, access + refresh with rotation, email verify, reset password, RBAC, profile, location |
| 2. Blood requests | 1 week | Create, list, cancel; compatibility matrix; eligibility rules; geo queries |
| 3. Notifications and escalation | 1 to 1.5 weeks | FCM, device tokens, BullMQ staged radius jobs, accept and decline |
| 4. Hospitals and donations | 1 week | Hospital onboarding and approval, inventory, donation confirmation |
| 5. Points and gamification | 3 to 4 days | Ledger, badges, leaderboard |
| 6. Admin | 1 week | User and hospital management, stats, settings, audit logs, reports |
| 7. Hardening | 1 week | Rate limiting, validation, tests, load test of geo queries, security review |
| 8. Deploy | 3 to 4 days | CI/CD, hosting, monitoring, backups |

## Things to decide early

- **Fake or abusive requests:** add a report feature, and require a phone number or hospital reference for critical requests.
- **Safety:** donors should meet at a hospital, never at a private address.
- **Legal and medical rules:** donor data and eligibility rules vary by country, so check the ones that apply to you before launch.
