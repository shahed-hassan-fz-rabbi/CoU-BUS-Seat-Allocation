# 🚌 CoU Bus Seat Allocation System — Group 1 Implementation Plan
**Module:** Authentication, Registration & User Profile Management (FR-G1-01 to FR-G1-09)  
**Target Stack:** Node.js + Express.js (Backend) | React.js (Frontend) | MongoDB / PostgreSQL / Mock Store (Database)

---

## 1. Executive Summary & Architecture

Group 1 is responsible for the foundational security, access control, and user profile ecosystem of the **CoU Bus Seat Allocation** web portal. The system must support four primary roles:
- **Rider** (Students / Faculty / Staff)
- **Checker** (Bus conductors verifying boarding tickets)
- **Transport Admin** (Bus route & role managers)
- **Super Admin** (Full administrative privileges)

### High-Level System Architecture

```mermaid
graph TD
    Client[React.js Client] -->|HTTP / REST + Bearer Token| API[Express.js Server]
    API --> AuthMW[authenticate.js Middleware]
    AuthMW --> RoleMW[authorizeRole.js Middleware]
    
    API --> AuthRoutes[/api/auth]
    API --> UserRoutes[/api/users]
    API --> AdminRoutes[/api/admin]

    AuthRoutes --> AuthService[auth.service.js]
    AuthRoutes --> OTPService[otp.service.js]
    UserRoutes --> UserService[user.service.js]
    AdminRoutes --> AdminService[admin.service.js]

    AuthService --> DB[(Database / CoU Tracker Auth)]
    OTPService --> EmailService[Nodemailer / SMTP]
    UserService --> DB
    AdminService --> DB
```

---

## 2. Database Schema & Entity Design

To support all 9 requirements without conflicting with existing CoU Bus Tracker data, the following schema structure is defined:

### 2.1 `User` Entity
| Field | Type | Description |
|---|---|---|
| `_id` / `id` | String / UUID / ObjectId | Unique identifier |
| `couTrackerId` | String (optional) | Identifier linking to existing CoU Bus Tracker account |
| `studentId` / `username` | String (Unique) | Academic/Staff ID or username |
| `email` | String (Unique) | University email address |
| `passwordHash` | String | Bcrypt-hashed password (or validated via Tracker) |
| `role` | Enum | `'Rider'` \| `'Checker'` \| `'Transport Admin'` \| `'Super Admin'` |
| `isVerified` | Boolean | True once email OTP verification succeeds |
| `isSuspended` | Boolean | Account active/suspended flag (FR-G1-05) |
| `hasSeenWelcomeNotice` | Boolean | Set to true after acknowledging the first-login modal (FR-G1-09) |
| `tokenVersion` | Number | Incremented on logout/suspension for instant session revocation |
| `profile` | Object | Sub-document: |
| ↳ `fullName` | String | User's full name |
| ↳ `phone` | String | Contact phone number |
| ↳ `defaultBoardingPoint` | String | e.g., 'Campus Gate', 'Kotbari', 'Kandirpar' |
| ↳ `preferredSeatType` | String | e.g., 'Window', 'Aisle', 'Front' |
| ↳ `emergencyContact` | String | Emergency phone number |
| `createdAt` / `updatedAt` | Timestamp | Audit timestamps |

### 2.2 `OTP` Entity
| Field | Type | Description |
|---|---|---|
| `email` | String | Recipient university email |
| `otpHash` | String | Salted hash of 6-digit OTP code |
| `expiresAt` | Date | Expiration time (typically 5–10 minutes) |
| `attempts` | Number | Counter for failed verification attempts (max 3–5) |
| `resendCount` | Number | Rate-limit counter within a sliding 1-hour window |
| `createdAt` | Date | Creation timestamp |

### 2.3 `CheckerAssignment` Entity
| Field | Type | Description |
|---|---|---|
| `id` | String | Assignment ID |
| `checkerId` | Reference(User) | Must have role `Checker` |
| `tripId` | String | Assigned trip ID (from Route/Trip module) |
| `busNumber` | String | Assigned bus identifier (e.g., 'Bus-04 / Meghna') |
| `assignedDate` | Date | Date and shift of the assigned trip |
| `assignedBy` | Reference(User) | Admin who granted the assignment |
| `status` | Enum | `'Scheduled'` \| `'Active'` \| `'Completed'` \| `'Cancelled'` |

---

## 3. Standardized API Contracts

All API endpoints follow a unified JSON response schema:
```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

### 3.1 Authentication & OTP Endpoints
| Method | Endpoint | Access | Responsibility | Description |
|---|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Member 1 | Validates credentials against tracker/local DB; returns JWT token + user summary. |
| `POST` | `/api/auth/send-otp` | Public | Member 2 | Generates 6-digit OTP, enforces rate limiting, sends email. |
| `POST` | `/api/auth/verify-otp` | Public | Member 2 | Validates OTP; marks user account as email-verified. |
| `POST` | `/api/auth/logout` | Authenticated | Member 5 | Invalidates session (increments tokenVersion or blacklists token). |

### 3.2 User Profile & History Endpoints
| Method | Endpoint | Access | Responsibility | Description |
|---|---|---|---|---|
| `GET` | `/api/users/me` | Authenticated | Member 3 | Returns current authenticated user profile, roles, and flags. |
| `PUT` | `/api/users/me` | Authenticated | Member 3 | Updates profile (boarding point, seat preference, emergency contact). |
| `GET` | `/api/users/me/bookings` | Authenticated | Member 3 | Retrieves active and past booking history (stubbed / Group 2 adapter). |
| `GET` | `/api/users/me/trust-status` | Authenticated | Member 3 | Retrieves trust score, penalty status, and strike count. |
| `PATCH` | `/api/users/me/welcome-notice` | Authenticated | Member 5 | Marks `hasSeenWelcomeNotice = true` once dismissed. |

### 3.3 Admin & Checker Management Endpoints
| Method | Endpoint | Access | Responsibility | Description |
|---|---|---|---|---|
| `GET` | `/api/admin/users` | Admin Only | Member 4 | Paginated user list with filters (role, status, search). |
| `PATCH` | `/api/admin/users/:id/role` | Super/Transport Admin | Member 4 | Updates a user's role with validation rules. |
| `POST` | `/api/admin/users/:id/suspend` | Super/Transport Admin | Member 5 | Sets `isSuspended: true` and revokes all active tokens immediately. |
| `POST` | `/api/admin/checker-assignments` | Transport Admin | Member 4 | Assigns a Checker to a specific bus trip. |
| `GET` | `/api/admin/checker-assignments` | Transport Admin / Checker | Member 4 | Lists active and historical trip assignments. |
| `GET` | `/api/checker/verify-screen` | Checker Only | Member 5 | Checker-only protected screen access validator (FR-G1-07). |

---

## 4. Work Breakdown by Team Member

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           GROUP 1 TEAM RESPONSIBILITIES                         │
├──────────────┬───────────────────────────────┬──────────────────────────────────┤
│ Member       │ Functional Requirements       │ Primary Focus Area               │
├──────────────┼───────────────────────────────┼──────────────────────────────────┤
│ Member 1     │ FR-G1-01                      │ Login Page & Auth Service        │
│ Member 2     │ FR-G1-02                      │ Email OTP & Verification Flow    │
│ Member 3     │ FR-G1-03, FR-G1-06            │ Profile, Booking History & Trust │
│ Member 4     │ FR-G1-04, FR-G1-08            │ Admin User/Role & Checker Trips  │
│ Member 5     │ FR-G1-05, FR-G1-07, FR-G1-09  │ Security MW, Session Revocation, │
│              │                               │ Protected Routes & Integration   │
└──────────────┴───────────────────────────────┴──────────────────────────────────┘
```

### 👤 Member 1: Login & Authentication (FR-G1-01)
- **Frontend (`client/src/pages/Login.jsx`)**:
  - Clean, responsive login form (Email/Username + Password).
  - Client-side validation with real-time feedback.
  - Loading spinner & error banners for invalid credentials or suspended accounts.
  - Integration with React AuthContext to store token & user info in state/localStorage.
  - Redirect logic: Redirect to `/admin/users` if Admin, `/checker` if Checker, or `/profile` if Rider.
- **Backend (`server/src/controllers/auth.controller.js` & `auth.service.js`)**:
  - `POST /api/auth/login` implementation.
  - Credentials validation (adapter hook for CoU Bus Tracker API or local password verification).
  - Checking `isSuspended` flag before issuing JWT token.
  - Returning standardized JWT with `userId`, `role`, and `tokenVersion`.

---

### 👤 Member 2: First-Time Registration & Email OTP (FR-G1-02)
- **Frontend (`client/src/pages/VerifyOTP.jsx`)**:
  - Step 1: Input email to request OTP.
  - Step 2: 6-digit segmented OTP input box with auto-focus.
  - Countdown timer for OTP expiration (e.g., 2:00 minutes).
  - "Resend OTP" button (disabled until timer elapses).
  - Error state handling for expired or invalid OTP.
- **Backend (`server/src/services/otp.service.js`)**:
  - Cryptographically secure 6-digit OTP generation (`crypto.randomInt`).
  - Hashing OTP before storage to prevent plaintext exposure.
  - Nodemailer / SMTP email integration with university-styled HTML template.
  - Rate limiting (maximum 3 requests per 15 minutes per email).
  - Mark `isVerified: true` upon successful verification.

---

### 👤 Member 3: User Profile, Booking History & Trust Score (FR-G1-03, FR-G1-06)
- **Frontend (`client/src/pages/Profile.jsx`, `EditProfile.jsx`, `BookingHistory.jsx`)**:
  - Display student/staff ID, verified university email, and current role badge.
  - Editable form: Default boarding point (dropdown of official CoU bus stops), preferred seat type (Window, Aisle, Front, Any), emergency contact phone.
  - Booking history tab: Table/cards showing trip date, bus name, seat number, and status (`Confirmed`, `Completed`, `Cancelled`).
  - Trust score & penalty widget: Visual gauge or status card showing penalty points, suspension warnings, or clean record.
- **Backend (`server/src/controllers/user.controller.js`)**:
  - `GET /api/users/me` and `PUT /api/users/me` with sanitization.
  - Integration adapter for `GET /api/users/me/bookings` and `/trust-status` (provides mock data for Group 2/3 until external API integration is complete).

---

### 👤 Member 4: Admin Panel, Role Management & Checker Trips (FR-G1-04, FR-G1-08)
- **Frontend (`client/src/pages/admin/AdminUsers.jsx`, `CheckerTripAssignment.jsx`)**:
  - User management table with pagination, search by ID/email, and filter by role.
  - Role change modal with confirmation dialog (prevent accidental privilege escalation).
  - Checker trip assignment panel: Select Checker from list, select trip date/bus, and submit assignment.
  - Toast notifications for success/error handling.
- **Backend (`server/src/controllers/admin.controller.js`)**:
  - `GET /api/admin/users` with query filters (`page`, `search`, `role`).
  - `PATCH /api/admin/users/:id/role`: Enforces Super Admin / Transport Admin authorization; forbids assigning non-existent roles.
  - `POST /api/admin/checker-assignments`: Validates that the assignee has role `Checker`.
  - `GET /api/admin/checker-assignments`: Retrieves scheduled trip assignments.

---

### 👤 Member 5: Session Security, Access Control & Integration Lead (FR-G1-05, FR-G1-07, FR-G1-09)
- **Frontend Security (`client/src/components/`)**:
  - `ProtectedRoute.jsx`: Redirects unauthenticated requests to `/login`.
  - `RoleBasedRoute.jsx`: Checks required roles; redirects unauthorized users to a friendly 403 Forbidden page.
  - `WelcomeNotice.jsx`: First-login popup modal explaining the CoU Bus Seat Allocation system rules and guidelines; sends dismissal acknowledgment to API.
  - Global Axios / Fetch interceptor: Catches 401 (expired session) and 403 (suspended) to purge tokens and redirect.
- **Backend Security (`server/src/middleware/`)**:
  - `authenticate.js`: Decodes JWT, validates `tokenVersion` against user record (FR-G1-05 session invalidation), checks `isSuspended`.
  - `authorizeRole.js`: Role checking higher-order middleware (e.g., `authorizeRole(['Admin', 'Super Admin'])`).
  - `POST /api/admin/users/:id/suspend`: Increments user's `tokenVersion` so existing tokens become invalid immediately.
  - `POST /api/auth/logout`: Clears cookie or increments `tokenVersion`.
- **Integration & Quality Lead**:
  - Scaffold project structure and unified ESLint/Prettier configuration.
  - Merge coordination across 5 feature branches.
  - Maintain a shared Postman collection / API test suite.

---

## 5. Security & Session Revocation Strategy (FR-G1-05)

Standard JWTs are stateless and cannot be immediately revoked until expiration. To satisfy **FR-G1-05 (Instant suspension & active session invalidation)**:

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Server as Express Server
    participant DB as User Database
    actor SuspendedUser as Suspended User

    Admin->>Server: POST /api/admin/users/:id/suspend
    Server->>DB: Set isSuspended=true & tokenVersion = tokenVersion + 1
    Server-->>Admin: Account Suspended

    SuspendedUser->>Server: GET /api/users/me (Bearer Token with old tokenVersion)
    Server->>DB: Fetch user by token.userId
    Note over Server: Check token.tokenVersion === user.tokenVersion<br/>AND user.isSuspended === false
    Server-->>SuspendedUser: 403 Forbidden (Account Suspended / Session Revoked)
```

**Implementation Mechanism:**
1. The JWT payload contains `{ userId, role, tokenVersion }`.
2. In `authenticate.js`, the middleware retrieves the user's current `tokenVersion` and `isSuspended` state.
3. If `user.isSuspended === true` or `payload.tokenVersion !== user.tokenVersion`, the request is immediately rejected with HTTP 403 / 401.

---

## 6. Phased Implementation Timeline

| Phase | Milestone | Deliverables | Target Timeline |
|---|---|---|---|
| **Phase 1** | Project Setup & Contracts | Vite React app & Express backend initialized; shared models and API contracts committed. | Days 1–2 |
| **Phase 2** | Core Authentication | Member 1 (Login) & Member 2 (OTP) finish initial flows; Member 5 implements `authenticate.js` & `ProtectedRoute`. | Days 3–5 |
| **Phase 3** | Profile & Admin Capabilities | Member 3 (Profile/History) & Member 4 (Admin/Checker Assignment) complete UI and controllers. | Days 6–8 |
| **Phase 4** | Security & Session Revocation | Member 5 integrates instant revocation (FR-G1-05), Checker route guards (FR-G1-07), and Welcome Notice (FR-G1-09). | Days 9–10 |
| **Phase 5** | Integration, Testing & Review | Cross-member API integration, Postman test execution, error-edge case validation, final documentation. | Days 11–12 |

---

## 7. Git Workflow & Collaboration Rules

1. **Main Branches**:
   - `main`: Production-ready, stable releases.
   - `group1`: Group 1 integration branch (all feature branches merge here via PR).
2. **Feature Branch Convention**:
   - `feat/m1-login`
   - `feat/m2-otp-registration`
   - `feat/m3-user-profile`
   - `feat/m4-admin-roles`
   - `feat/m5-security-session`
3. **Commit Convention**: Conventional commits (e.g., `feat: implement login validation`, `fix: handle expired otp error`).

---

## 8. Immediate Next Actions

To begin immediately, we can:
1. **Scaffold the directory structure**: Create `client/` (React + Vite) and `server/` (Node.js + Express).
2. **Build the server foundation**: Initialize `package.json`, Express server, routing hierarchy, and auth middleware.
3. **Build the client foundation**: Initialize React client, routing with React Router, Auth Context, and basic styling.
