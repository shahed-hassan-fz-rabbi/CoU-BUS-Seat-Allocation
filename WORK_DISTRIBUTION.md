# CoU Bus Seat Allocation System — Group 1 Work Distribution

**Scope:** Authentication, Registration & User Profile Management (`FR-G1-01` to `FR-G1-09`)  
**Stack:** React.js (Vite) + Node.js + Express.js + **MongoDB (Mongoose)**

---

## Git Branch Architecture (Base + 5 Feature Folders)

- **`main` (Shared Base):** Contains only the core foundation (`client/`, `server/`, `package.json`, `package-lock.json`, `.gitignore`, `WORK_DISTRIBUTION.md`, `extra-files/`) with dynamic module loading in [`server/src/app.js`](./server/src/app.js) and [`client/src/App.jsx`](./client/src/App.jsx).
- **Member Feature Folders (one folder per member, merged into `main`):**
  1. **Member 1 (`FR-G1-01`):** [`Login-Authentication/`](./Login-Authentication/README.md)
  2. **Member 2 (`FR-G1-02`, `FR-G1-09`):** [`Registration-OTP-Verification/`](./Registration-OTP-Verification/README.md)
  3. **Member 3 (`FR-G1-03`, `FR-G1-06`):** [`User-Profile-Management/`](./User-Profile-Management/README.md)
  4. **Member 4 (`FR-G1-04`, `FR-G1-08`):** [`Admin-Role-Management/`](./Admin-Role-Management/README.md)
  5. **Member 5 (`FR-G1-05`, `FR-G1-07`, Integration):** [`Security-Access-Integration/`](./Security-Access-Integration/README.md)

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
