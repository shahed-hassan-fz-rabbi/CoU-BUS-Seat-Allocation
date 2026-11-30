# CoU Bus Seat Allocation System — Group 1 Work Distribution

**Scope:** Authentication, Registration & User Profile Management (`FR-G1-01` to `FR-G1-09`)  
**Stack:** React.js (Vite) + Node.js + Express.js + **MongoDB (Mongoose)**

---

## Git Branch Architecture (Base + 5 Member Branches)

- **`main` (Shared Base):** Contains only the core foundation (`client/`, `server/`, `package.json`, `.gitignore`, `WORK_DISTRIBUTION.md`, `extra-files/`) with dynamic module loading in [`server/src/app.js`](./server/src/app.js) and [`client/src/App.jsx`](./client/src/App.jsx).
- **Member Branches (branched from `main`):**
  1. `feat/member-1-login` — adds [`member-1-login-auth/`](./member-1-login-auth/README.md) (`FR-G1-01`)
  2. `feat/member-2-otp` — adds [`member-2-registration-otp/`](./member-2-registration-otp/README.md) (`FR-G1-02`, `FR-G1-09`)
  3. `feat/member-3-profile` — adds [`member-3-profile-history/`](./member-3-profile-history/README.md) (`FR-G1-03`, `FR-G1-06`)
  4. `feat/member-4-admin` — adds [`member-4-admin-roles/`](./member-4-admin-roles/README.md) (`FR-G1-04`, `FR-G1-08`)
  5. `feat/member-5-security` — adds [`member-5-security-integration/`](./member-5-security-integration/README.md) (`FR-G1-05`, `FR-G1-07`, Integration)
- **`group1` (Integrated Branch):** Merges all 5 member branches onto `main` with zero conflicts.

---

## Commands
```bash
npm install
npm --workspace=server run seed
npm test
npm run build
npm run start:server
npm run start:client
```
