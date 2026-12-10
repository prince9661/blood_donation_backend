# Blood Donation Platform — Complete API Input & Output Specification

**Base URL**: `/api/v1`  
**Swagger UI**: `/api/docs`

## Standard Response Envelopes

### Success Response
```json
{
  "success": true,
  "data": {},
  "message": "OK"
}
```

### Paginated List Response
```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "totalPages": 3,
    "hasNext": true,
    "hasPrev": false
  },
  "message": "OK"
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "email", "message": "Invalid email" }]
  }
}
```

---

## 1. System & Meta

### `GET /health`
- **Auth**: Public
- **Input**: None
- **Output (`data`)**:
  - `status` (string: `"ok"`)
  - `uptimeSeconds` (number)
  - `timestamp` (ISO datetime string)

### `GET /meta/blood-groups`
- **Auth**: Public
- **Input**: None
- **Output (`data`)**:
  - `bloodGroups` (string[]: `["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]`)
  - `donorToRecipient` (object mapping donor blood group -> compatible recipient blood groups[])
  - `recipientToDonor` (object mapping recipient blood group -> compatible donor blood groups[])

---

## 2. Authentication (`/auth`)

### `POST /auth/register`
- **Auth**: Public
- **Input (`body`)**:
  - `email` (string, required)
  - `password` (string, min 8, max 128, required)
  - `name` (string, min 2, max 120, required)
  - `bloodGroup` (enum: `A+ | A- | B+ | B- | AB+ | AB- | O+ | O-`, required)
  - `role` (enum: `user | hospital`, optional, default `"user"`)
  - `phone` (string, optional)
  - `dob` (string `YYYY-MM-DD`, optional)
  - `gender` (enum: `male | female | other`, optional)
  - `city` (string, optional)
  - `lat` (number -90..90, optional)
  - `lng` (number -180..180, optional)
- **Output (`data`)** (`201 Created`):
  - `user` (object: `id`, `email`, `name`, `phone`, `dob`, `gender`, `role`, `status`, `email_verified`, `blood_group`, `city`, `last_donation_at`, `is_available`, `lat`, `lng`, `created_at`, `updated_at`)
  - `accessToken` (string, JWT 15m)
  - `refreshToken` (string, 7d)
  - `verificationToken` (string, included in non-production environments)

### `POST /auth/login`
- **Auth**: Public
- **Input (`body`)**:
  - `email` (string, required)
  - `password` (string, required)
- **Output (`data`)**:
  - `user` (object: user + donor profile fields)
  - `accessToken` (string)
  - `refreshToken` (string)

### `POST /auth/refresh-token`
- **Auth**: Public (Refresh Token)
- **Input (`body`)**:
  - `refreshToken` (string, required)
- **Output (`data`)**:
  - `accessToken` (string)
  - `refreshToken` (string, newly rotated)

### `POST /auth/logout`
- **Auth**: Bearer Token
- **Input (`body`)**:
  - `refreshToken` (string, optional)
- **Output (`data`)**: `null`

### `POST /auth/logout-all`
- **Auth**: Bearer Token
- **Input**: None
- **Output (`data`)**: `null`

### `POST /auth/verify-email`
- **Auth**: Public
- **Input (`body`)**:
  - `token` (string, required)
- **Output (`data`)**: `null`

### `POST /auth/resend-verification`
- **Auth**: Public
- **Input (`body`)**:
  - `email` (string, required)
- **Output (`data`)**: `null`

### `POST /auth/forgot-password`
- **Auth**: Public
- **Input (`body`)**:
  - `email` (string, required)
- **Output (`data`)**:
  - `resetToken` (string, included in non-production environments; `{}` in production)

### `POST /auth/reset-password`
- **Auth**: Public
- **Input (`body`)**:
  - `token` (string, required)
  - `newPassword` (string, min 8, max 128, required)
- **Output (`data`)**: `null`

### `PATCH /auth/change-password`
- **Auth**: Bearer Token
- **Input (`body`)**:
  - `currentPassword` (string, required)
  - `newPassword` (string, min 8, max 128, required)
- **Output (`data`)**: `null`

---

## 3. Users & Donor Profile (`/users/me`)

### `GET /users/me`
- **Auth**: Bearer Token (any role)
- **Input**: None
- **Output (`data`)**:
  - `id`, `email`, `name`, `phone`, `dob`, `gender`, `role`, `status`, `email_verified`, `blood_group`, `city`, `last_donation_at`, `is_available`, `lat`, `lng`, `created_at`, `updated_at`

### `PATCH /users/me`
- **Auth**: Bearer Token (any role)
- **Input (`body`)**:
  - `name` (string, optional)
  - `phone` (string, optional)
  - `dob` (string `YYYY-MM-DD`, optional)
  - `gender` (enum: `male | female | other`, optional)
  - `bloodGroup` (enum: valid blood group, optional)
  - `city` (string, optional)
- **Output (`data`)**: Updated user + donor profile object

### `DELETE /users/me`
- **Auth**: Bearer Token (any role)
- **Input**: None
- **Output (`data`)**: `null`

### `PUT /users/me/location`
- **Auth**: Bearer Token (`user`)
- **Input (`body`)**:
  - `lat` (number -90..90, required)
  - `lng` (number -180..180, required)
  - `city` (string, optional)
- **Output (`data`)**: Updated user + donor profile object (with `lat`, `lng`, `city`)

### `PATCH /users/me/availability`
- **Auth**: Bearer Token (`user`)
- **Input (`body`)**:
  - `isAvailable` (boolean, required)
- **Output (`data`)**: Updated user + donor profile object (`is_available`)

### `POST /users/me/device-tokens`
- **Auth**: Bearer Token (any role)
- **Input (`body`)**:
  - `token` (string, min 10, max 512, required)
  - `platform` (enum: `ios | android | web`, optional, default `"android"`)
- **Output (`data`)** (`201 Created`):
  - `id`, `user_id`, `platform`, `created_at`, `updated_at` (raw token is not echoed)

### `DELETE /users/me/device-tokens/:tokenId`
- **Auth**: Bearer Token (any role)
- **Input (`params`)**:
  - `tokenId` (UUID, required)
- **Output (`data`)**: `null`

### `GET /users/me/eligibility`
- **Auth**: Bearer Token (`user`)
- **Input**: None
- **Output (`data`)**:
  - `eligible` (boolean)
  - `age` (number | null)
  - `cooldownDays` (number)
  - `minAge` (number)
  - `maxAge` (number)
  - `lastDonationAt` (ISO datetime | null)
  - `nextEligibleDate` (ISO datetime | null)
  - `reasons` (string[])

### `GET /users/me/donations`
- **Auth**: Bearer Token (`user`)
- **Input (`query`)**: `page` (number), `limit` (number)
- **Output (`data` + `meta`)**: Array of `{ id, request_id, donor_id, hospital_id, blood_group, units, status, donated_at, confirmed_at, created_at, donor_name, hospital_name }`

### `GET /users/me/points`
- **Auth**: Bearer Token (`user`)
- **Input (`query`)**: `page` (number), `limit` (number)
- **Output (`data` + `meta`)**:
  - `balance` (number)
  - `ledger` (array of `{ id, donation_id, points, reason, description, created_at }`)

### `GET /users/me/badges`
- **Auth**: Bearer Token (`user`)
- **Input**: None
- **Output (`data`)**: Array of `{ id, code, name, description, icon, awarded_at }`

---

## 4. Blood Requests (`/blood-requests`)

### `POST /blood-requests`
- **Auth**: Bearer Token (`user`, `hospital`)
- **Input (`body`)**:
  - `patientName` (string, required)
  - `bloodGroup` (enum: valid blood group, required)
  - `unitsNeeded` (integer 1..20, optional, default `1`)
  - `urgency` (enum: `normal | urgent | critical`, optional, default `"normal"`)
  - `lat` (number -90..90, required)
  - `lng` (number -180..180, required)
  - `address` (string, optional)
  - `city` (string, optional)
  - `contactPhone` (string, optional)
  - `hospitalId` (UUID, optional)
  - `note` (string, optional)
  - `expiresAt` (ISO datetime string, optional, default +24h)
- **Output (`data`)** (`201 Created`):
  - `id`, `requester_id`, `hospital_id`, `patient_name`, `blood_group`, `units_needed`, `units_fulfilled`, `urgency`, `address`, `city`, `contact_phone`, `note`, `status`, `current_stage`, `expires_at`, `fulfilled_at`, `cancelled_at`, `created_at`, `updated_at`, `lat`, `lng`, `requester_name`, `hospital_name`

### `GET /blood-requests`
- **Auth**: Bearer Token
- **Input (`query`)**:
  - `status` (enum: `open | fulfilled | cancelled | expired`, optional)
  - `bloodGroup` (enum: valid blood group, optional)
  - `urgency` (enum: `normal | urgent | critical`, optional)
  - `page` (number, optional), `limit` (number, optional)
- **Output (`data` + `meta`)**: Array of `{ id, requester_id, hospital_id, patient_name, blood_group, units_needed, units_fulfilled, urgency, city, status, current_stage, expires_at, created_at, hospital_name }`

### `GET /blood-requests/mine`
- **Auth**: Bearer Token
- **Input (`query`)**: `status`, `bloodGroup`, `urgency`, `page`, `limit`
- **Output (`data` + `meta`)**: Array of requester's blood requests

### `GET /blood-requests/nearby`
- **Auth**: Bearer Token (`user`)
- **Input (`query`)**:
  - `lat` (number, optional; defaults to donor's saved location)
  - `lng` (number, optional; defaults to donor's saved location)
  - `radiusKm` (number 1..100, optional, default `15`)
  - `page`, `limit`
- **Output (`data` + `meta`)**: Array of compatible open requests `{ id, requester_id, hospital_id, patient_name, blood_group, units_needed, units_fulfilled, urgency, city, status, expires_at, created_at, distance_km }`

### `GET /blood-requests/:id`
- **Auth**: Bearer Token
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**:
  - Full request object (`lat`, `lng`, `address`, `contact_phone` are `null` and `location_hidden: true` unless viewer is requester, admin, hospital, or an accepted donor)

### `PATCH /blood-requests/:id`
- **Auth**: Bearer Token (Owner or `admin`)
- **Input (`params` + `body`)**:
  - `params.id` (UUID, required)
  - `body`: `patientName`, `unitsNeeded`, `urgency`, `lat`, `lng`, `address`, `city`, `contactPhone`, `note`, `expiresAt` (all optional)
- **Output (`data`)**: Updated blood request object

### `POST /blood-requests/:id/cancel`
- **Auth**: Bearer Token (Owner or `admin`)
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**: Updated blood request object (`status: "cancelled"`, `cancelled_at`)

### `POST /blood-requests/:id/fulfil`
- **Auth**: Bearer Token (Owner, assigned `hospital`, or `admin`)
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**: Updated blood request object (`status: "fulfilled"`, `fulfilled_at`)

### `POST /blood-requests/:id/escalate`
- **Auth**: Bearer Token (Owner or `admin`)
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**:
  - `stopped` (boolean)
  - `stage` (number, if not stopped)
  - `radiusKm` (number | null, if not stopped)
  - `notifiedCount` (number, if not stopped)
  - `reason` (string, if stopped)

---

## 5. Donor Responses & Reports (`/blood-requests/:id/...`)

### `POST /blood-requests/:id/responses`
- **Auth**: Bearer Token (`user`)
- **Input (`params` + `body`)**:
  - `params.id` (UUID, required)
  - `body.status` (enum: `accepted | declined`, required)
  - `body.note` (string, optional)
- **Output (`data`)** (`201 Created`):
  - `response` (`id`, `request_id`, `donor_id`, `status`, `note`, `responded_at`, `created_at`, `updated_at`)
  - `request` (full request object with `lat`, `lng`, `address`, `contact_phone` — included only when `status === "accepted"`)

### `GET /blood-requests/:id/responses`
- **Auth**: Bearer Token (Requester, `hospital`, or `admin`)
- **Input (`params` + `query`)**: `id` (UUID, required), `page`, `limit`
- **Output (`data` + `meta`)**: Array of `{ id, request_id, donor_id, status, note, responded_at, donor_name, donor_phone, donor_blood_group, donor_lat, donor_lng }` (`donor_phone`, `donor_lat`, `donor_lng` are `null` unless `status === "accepted"`)

### `PATCH /blood-requests/:id/responses/:responseId`
- **Auth**: Bearer Token (`user`, response owner)
- **Input (`params`)**: `id` (UUID), `responseId` (UUID)
- **Output (`data`)**: Updated response object (`status: "withdrawn"`)

### `POST /blood-requests/:id/reports`
- **Auth**: Bearer Token
- **Input (`params` + `body`)**:
  - `params.id` (UUID, required)
  - `body.reason` (string, min 3, max 120, required)
  - `body.description` (string, optional)
- **Output (`data`)** (`201 Created`):
  - `id`, `request_id`, `reporter_id`, `reason`, `description`, `status`, `created_at`, `updated_at`

---

## 6. Hospitals (`/hospitals`)

### `POST /hospitals/register`
- **Auth**: Public
- **Input (`body`)**:
  - `email` (string, required)
  - `password` (string, min 8, required)
  - `name` (string, required)
  - `licenseNumber` (string, required)
  - `phone` (string, optional)
  - `address` (string, optional)
  - `city` (string, optional)
  - `lat` (number, optional)
  - `lng` (number, optional)
- **Output (`data`)** (`201 Created`):
  - `id`, `user_id`, `name`, `email`, `phone`, `address`, `city`, `license_number`, `verification_status` (`"pending"`), `lat`, `lng`, `created_at`, `updated_at`

### `GET /hospitals`
- **Auth**: Bearer Token
- **Input (`query`)**: `city` (string, optional), `page`, `limit`
- **Output (`data` + `meta`)**: Array of approved hospital objects

### `GET /hospitals/nearby`
- **Auth**: Bearer Token
- **Input (`query`)**:
  - `lat` (number, required)
  - `lng` (number, required)
  - `radiusKm` (number 1..100, optional, default `25`)
  - `page`, `limit`
- **Output (`data` + `meta`)**: Array of approved hospitals with `distance_km`

### `GET /hospitals/:id`
- **Auth**: Bearer Token
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**: Hospital object + `inventory` (array of `{ blood_group, units_available, updated_at }`)

### `PATCH /hospitals/me`
- **Auth**: Bearer Token (`hospital`)
- **Input (`body`)**: `name`, `phone`, `address`, `city`, `licenseNumber`, `lat`, `lng` (all optional)
- **Output (`data`)**: Updated hospital object

### `GET /hospitals/me/inventory`
- **Auth**: Bearer Token (`hospital`)
- **Input**: None
- **Output (`data`)**: Array of `{ blood_group, units_available, updated_at }`

### `PUT /hospitals/me/inventory/:bloodGroup`
- **Auth**: Bearer Token (`hospital`, must be approved)
- **Input (`params` + `body`)**:
  - `params.bloodGroup` (enum: valid blood group, required)
  - `body.unitsAvailable` (integer 0..10000, required)
- **Output (`data`)**: `{ id, hospital_id, blood_group, units_available, created_at, updated_at }`

### `GET /hospitals/me/requests`
- **Auth**: Bearer Token (`hospital`)
- **Input (`query`)**: `page`, `limit`
- **Output (`data` + `meta`)**: Array of `blood_requests` routed to this hospital

### `POST /hospitals/me/requests/:id/accept`
- **Auth**: Bearer Token (`hospital`, must be approved)
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**: Fulfilled blood request object (`status: "fulfilled"`, `units_fulfilled`)

### `GET /hospitals/me/donations`
- **Auth**: Bearer Token (`hospital`)
- **Input (`query`)**: `page`, `limit`
- **Output (`data` + `meta`)**: Array of donations handled by this hospital

---

## 7. Donations (`/donations`)

### `POST /donations`
- **Auth**: Bearer Token (`hospital`, must be approved)
- **Input (`body`)**:
  - `donorId` (UUID, required)
  - `requestId` (UUID, optional)
  - `bloodGroup` (enum: valid blood group, optional; defaults to donor's blood group)
  - `units` (integer 1..5, optional, default `1`)
- **Output (`data`)** (`201 Created`):
  - `id`, `request_id`, `donor_id`, `hospital_id`, `blood_group`, `units`, `status` (`"pending"`), `recorded_by`, `donated_at`, `donor_name`, `donor_email`, `hospital_name`, `request_urgency`

### `POST /donations/:id/confirm`
- **Auth**: Bearer Token (`hospital`, must be approved)
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**:
  - `donation` (updated donation object with `status: "confirmed"`, `confirmed_at`)
  - `pointsAwarded` (number)
  - `ledgerEntry` (`id`, `user_id`, `donation_id`, `points`, `reason`, `description`, `created_by`, `created_at`)
  - `newlyAwardedBadges` (array of newly unlocked badge objects)

### `POST /donations/:id/reject`
- **Auth**: Bearer Token (`hospital`)
- **Input (`params` + `body`)**:
  - `params.id` (UUID, required)
  - `body.reason` (string, min 3, max 500, required)
- **Output (`data`)**: Updated donation object (`status: "rejected"`, `rejection_reason`)

### `GET /donations/:id`
- **Auth**: Bearer Token (Donor owner, assigned `hospital`, or `admin`)
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**: Donation detail object

---

## 8. Notifications (`/notifications`)

### `GET /notifications`
- **Auth**: Bearer Token
- **Input (`query`)**: `unreadOnly` (`"true" | "false"`, optional), `page`, `limit`
- **Output (`data` + `meta`)**: Array of `{ id, user_id, type, title, body, data, is_read, read_at, created_at, updated_at }`

### `PATCH /notifications/:id/read`
- **Auth**: Bearer Token
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**: Updated notification object (`is_read: true`, `read_at`)

### `PATCH /notifications/read-all`
- **Auth**: Bearer Token
- **Input**: None
- **Output (`data`)**: `{ updatedCount }`

### `DELETE /notifications/:id`
- **Auth**: Bearer Token
- **Input (`params`)**: `id` (UUID, required)
- **Output (`data`)**: `null`

---

## 9. Gamification (`/leaderboard`, `/badges`)

### `GET /leaderboard`
- **Auth**: Bearer Token
- **Input (`query`)**: `city` (string, optional), `page`, `limit`
- **Output (`data` + `meta`)**: Array of `{ user_id, name, blood_group, city, total_points }`

### `GET /badges`
- **Auth**: Bearer Token
- **Input (`query`)**: `page`, `limit`
- **Output (`data` + `meta`)**: Array of `{ id, code, name, description, icon, criteria_type, criteria_value, created_at, updated_at }`

---

## 10. Admin (`/admin`)

All `/admin` routes require `role === "admin"`.

### `GET /admin/users`
- **Input (`query`)**: `status`, `role`, `search`, `page`, `limit`
- **Output (`data` + `meta`)**: Array of `{ id, email, name, phone, role, status, email_verified, created_at, blood_group, city, is_available }`

### `GET /admin/users/:id`
- **Input (`params`)**: `id` (UUID)
- **Output (`data`)**: User + donor profile + `pointsBalance` (number) + `badges` (array)

### `PATCH /admin/users/:id/status`
- **Input (`params` + `body`)**: `params.id` (UUID), `body.status` (`active | suspended | banned`)
- **Output (`data`)**: `{ id, email, name, role, status, updated_at }`

### `GET /admin/hospitals`
- **Input (`query`)**: `status` (`pending | approved | rejected`), `city`, `page`, `limit`
- **Output (`data` + `meta`)**: Array of hospital objects

### `PATCH /admin/hospitals/:id/verification`
- **Input (`params` + `body`)**:
  - `params.id` (UUID)
  - `body.status` (`approved | rejected`, required)
  - `body.rejectionReason` (string, optional)
- **Output (`data`)**: Updated hospital object

### `GET /admin/blood-requests`
- **Input (`query`)**: `status`, `bloodGroup`, `urgency`, `page`, `limit`
- **Output (`data` + `meta`)**: Array of blood request objects

### `PATCH /admin/blood-requests/:id/status`
- **Input (`params` + `body`)**: `params.id` (UUID), `body.status` (`open | fulfilled | cancelled | expired`)
- **Output (`data`)**: Updated blood request object

### `GET /admin/donations`
- **Input (`query`)**: `status` (`pending | confirmed | rejected`), `page`, `limit`
- **Output (`data` + `meta`)**: Array of donation objects

### `POST /admin/points/adjust`
- **Input (`body`)**:
  - `userId` (UUID, required)
  - `points` (non-zero integer, required)
  - `reason` (string, optional, default `"admin_adjustment"`)
  - `description` (string, optional)
- **Output (`data`)**: `{ entry, balance }`

### `GET /admin/stats`
- **Input**: None
- **Output (`data`)**:
  - `totalDonors` (number)
  - `totalApprovedHospitals` (number)
  - `totalConfirmedDonations` (number)
  - `activeBloodRequests` (number)
  - `averageResponseSeconds` (number | null)

### `GET /admin/reports`
- **Input (`query`)**: `status` (`open | resolved | dismissed`), `page`, `limit`
- **Output (`data` + `meta`)**: Array of `{ id, request_id, reporter_id, reason, description, status, resolved_by, resolution_note, resolved_at, created_at, reporter_name, reporter_email, request_blood_group, request_status }`

### `PATCH /admin/reports/:id`
- **Input (`params` + `body`)**:
  - `params.id` (UUID)
  - `body.status` (`resolved | dismissed`, required)
  - `body.resolutionNote` (string, optional)
- **Output (`data`)**: Updated report object

### `GET /admin/settings`
- **Input**: None
- **Output (`data`)**: Array of `{ key, value, description, updated_at }`

### `PATCH /admin/settings`
- **Input (`body`)** (all optional):
  - `escalation_radii_km` (number[3], e.g. `[2, 5, 10]`)
  - `escalation_wait_seconds` (`{ normal, urgent, critical }`)
  - `donor_cooldown_days` (integer 1..365)
  - `donor_min_age` (integer 16..30)
  - `donor_max_age` (integer 40..80)
  - `points_per_donation` (integer 1..10000)
  - `critical_bonus_points` (integer 0..10000)
- **Output (`data`)**: Array of updated setting rows

### `GET /admin/audit-logs`
- **Input (`query`)**: `actorId` (UUID, optional), `entityType` (string, optional), `page`, `limit`
- **Output (`data` + `meta`)**: Array of `{ id, actor_id, action, entity_type, entity_id, metadata, ip_address, created_at, actor_name, actor_email }`

