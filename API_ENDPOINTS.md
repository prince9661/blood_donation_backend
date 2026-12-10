# Blood Donation Platform — API Endpoints Reference

Base URL: `/api/v1`

All responses follow a consistent envelope:
- **Success**: `{ "success": true, "data": ..., "message": "..." }` (list endpoints also include `meta` for pagination)
- **Error**: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`

---

## 1. System & Meta

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| GET | `/health` | Public | Health check for uptime, server status, and environment readiness. |
| GET | `/meta/blood-groups` | Public | Returns the list of valid blood groups (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`). |

---

## 2. Authentication (`/auth`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register a new donor/user account with email, password, and required blood group; sends verification email. |
| POST | `/auth/login` | Public | Authenticate with email and password; returns short-lived access token (15m) and rotating refresh token (7–30d). |
| POST | `/auth/refresh-token` | Public (Refresh Token) | Exchange a valid refresh token for a new access + refresh token pair; revokes the entire token family on reuse. |
| POST | `/auth/logout` | Authenticated | Revoke the current refresh token/session. |
| POST | `/auth/logout-all` | Authenticated | Revoke all active refresh tokens/sessions for the current user. |
| POST | `/auth/verify-email` | Public | Verify user email address using the verification token. |
| POST | `/auth/resend-verification` | Public | Resend the email verification link/token. |
| POST | `/auth/forgot-password` | Public | Request a password reset email/token. |
| POST | `/auth/reset-password` | Public | Set a new password using a valid password reset token. |
| PATCH | `/auth/change-password` | Authenticated | Change password while logged in (requires current password). |

---

## 3. Users & Donor Profile (`/users/me`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| GET | `/users/me` | `user` | Fetch the authenticated user's profile and donor details. |
| PATCH | `/users/me` | `user` | Update profile fields (name, phone, blood group, date of birth, gender). |
| DELETE | `/users/me` | `user` | Soft-delete or deactivate the user's account. |
| PUT | `/users/me/location` | `user` | Update current latitude/longitude (stored as PostGIS `geography(Point, 4326)`). |
| PATCH | `/users/me/availability` | `user` | Toggle donor availability (`is_available`) for receiving blood request alerts. |
| POST | `/users/me/device-tokens` | `user` | Register an FCM device token for push notifications. |
| DELETE | `/users/me/device-tokens/:tokenId` | `user` | Unregister/remove an FCM device token (e.g., on device logout). |
| GET | `/users/me/eligibility` | `user` | Check donor eligibility (age 18–65, cooldown days since last donation) and next eligible date. |
| GET | `/users/me/donations` | `user` | Paginated history of the user's donations. |
| GET | `/users/me/points` | `user` | Current points balance and paginated `points_ledger` entries. |
| GET | `/users/me/badges` | `user` | List badges earned by the user. |

---

## 4. Blood Requests (`/blood-requests`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| POST | `/blood-requests` | `user`, `hospital` | Create a blood request (blood group, units, urgency, location, hospital, expiry); starts BullMQ 2km escalation job. |
| GET | `/blood-requests` | Authenticated | Paginated list of blood requests with filters (`status`, `bloodGroup`, `urgency`). |
| GET | `/blood-requests/mine` | Authenticated | Paginated list of requests created by the current user. |
| GET | `/blood-requests/nearby` | `user` | Open requests near the donor's location that match blood compatibility. |
| GET | `/blood-requests/:id` | Authenticated | View request details (exact location/phone hidden until donor accepts). |
| PATCH | `/blood-requests/:id` | Owner | Edit an open blood request (units, urgency, notes, expiry). |
| POST | `/blood-requests/:id/cancel` | Owner / `admin` | Cancel an open request and stop pending escalation jobs. |
| POST | `/blood-requests/:id/fulfil` | Owner / `hospital` | Mark request as fulfilled and stop pending escalation jobs. |
| POST | `/blood-requests/:id/escalate` | Owner / `admin` | Manually advance escalation to the next radius ring immediately. |

---

## 5. Donor Responses (`/blood-requests/:id/responses`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| POST | `/blood-requests/:id/responses` | `user` | Donor accepts or declines a blood request; accepting reveals exact location and contact phone. |
| GET | `/blood-requests/:id/responses` | Owner / `hospital` | List donor responses (requester/hospital sees donors who accepted). |
| PATCH | `/blood-requests/:id/responses/:responseId` | Donor (owner) | Withdraw a previously submitted acceptance. |

---

## 6. Donations (`/donations`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| POST | `/donations` | `hospital` | Record a donation attempt against a blood request or walk-in donor. |
| POST | `/donations/:id/confirm` | `hospital` | Confirm donation was completed; awards points in a DB transaction (`points_ledger`), updates last donation date & badges. |
| POST | `/donations/:id/reject` | `hospital` | Mark donation as rejected (donor no-show or failed medical screening). |
| GET | `/donations/:id` | Donor / `hospital` / `admin` | Get full details of a specific donation record. |

---

## 7. Hospitals (`/hospitals`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| POST | `/hospitals/register` | Public | Register a new hospital account (created in `pending` state awaiting admin verification). |
| GET | `/hospitals` | Authenticated / Public | Paginated list of verified hospitals. |
| GET | `/hospitals/nearby` | Authenticated | Find verified hospitals near a given lat/lng using PostGIS `ST_DWithin`. |
| GET | `/hospitals/:id` | Authenticated | Get public profile and details of a hospital. |
| PATCH | `/hospitals/me` | `hospital` | Update the authenticated hospital's profile, address, or contact info. |
| GET | `/hospitals/me/inventory` | `hospital` | View blood stock units across all blood groups for the hospital. |
| PUT | `/hospitals/me/inventory/:bloodGroup` | `hospital` | Update available units for a specific blood group. |
| GET | `/hospitals/me/requests` | `hospital` | Paginated list of blood requests routed to this hospital. |
| POST | `/hospitals/me/requests/:id/accept` | `hospital` | Hospital confirms it can fulfil the request from its inventory. |
| GET | `/hospitals/me/donations` | `hospital` | Paginated list of donations recorded/handled by this hospital. |

---

## 8. Notifications (`/notifications`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| GET | `/notifications` | Authenticated | Paginated list of in-app notifications (supports read/unread filter). |
| PATCH | `/notifications/:id/read` | Authenticated | Mark a single notification as read. |
| PATCH | `/notifications/read-all` | Authenticated | Mark all unread notifications for the user as read. |
| DELETE | `/notifications/:id` | Authenticated | Delete an in-app notification. |

---

## 9. Gamification (`/leaderboard`, `/badges`)

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| GET | `/leaderboard` | Authenticated | Paginated top donors ranked by points from `points_ledger`. |
| GET | `/badges` | Authenticated | List all available platform badges and their criteria. |

---

## 10. Admin (`/admin`)

All `/admin` routes require the `admin` role and write entries to `audit_logs` on mutating actions.

| Method | Endpoint | Auth / Role | Purpose & Usage |
| --- | --- | --- | --- |
| GET | `/admin/users` | `admin` | Paginated list of all users with search and status filters. |
| PATCH | `/admin/users/:id/status` | `admin` | Suspend, ban, or reactivate a user account. |
| GET | `/admin/hospitals` | `admin` | Paginated list of hospitals (filterable by verification status). |
| PATCH | `/admin/hospitals/:id/verification` | `admin` | Approve or reject a hospital registration. |
| GET | `/admin/blood-requests` | `admin` | Paginated view of all blood requests across the platform. |
| GET | `/admin/donations` | `admin` | Paginated view of all donations across the platform. |
| POST | `/admin/points/adjust` | `admin` | Manually credit or debit points for a user via `points_ledger` with reason. |
| GET | `/admin/stats` | `admin` | Platform analytics (total users, active requests, fulfilled donations, blood group demand). |
| GET | `/admin/reports` | `admin` | Paginated list of user-submitted reports for fake/abusive requests. |
| PATCH | `/admin/reports/:id` | `admin` | Resolve or dismiss a report. |
| GET | `/admin/settings` | `admin` | View configurable system settings (radius steps, wait times, points per donation, cooldown days, age limits). |
| PATCH | `/admin/settings` | `admin` | Update configurable system settings. |
| GET | `/admin/audit-logs` | `admin` | Paginated trail of all admin actions. |

