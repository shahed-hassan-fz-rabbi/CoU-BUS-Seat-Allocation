# Group 6 — প্রোজেক্ট প্ল্যান ও Agent-Ready টাস্ক গাইড

**মডিউল:** Digital Boarding Pass, QR Code & Check-in Verification (`FR-G6-01` – `FR-G6-08`)  
**প্রোজেক্ট:** CoU Bus Seat Allocation System (SRS v1.0)  
**ওয়ার্কিং ফোল্ডার:** `Group6/`  
**টেক স্ট্যাক:** MongoDB Atlas + Mongoose · Express.js · React 19 (Vite + Tailwind CSS v4)  
**টিম:** ৫ জন (`Member 1` – `Member 5`)

> **এজেন্ট দিয়ে কোড করার নিয়ম:** প্রতিজন মেম্বার নিচের **Section 1 (Shared Contract)** + **নিজের Member সেকশনের Prompt Block** কপি করে নিজের AI Coding Agent-কে দেবে। কেউ অন্য মেম্বারের ফাইল এডিট করবে না, যাতে কোনো Merge Conflict না হয়।

---

## ১. Shared Immutable Contract (সবাইকে মানতেই হবে)

### ১.১ লক করা সিদ্ধান্তসমূহ
- **Database:** শুধু **MongoDB Atlas** (`mongoose` দিয়ে কানেক্ট হবে; লোকাল MongoDB লাগবে না)। কানেকশন স্ট্রিং থাকবে `Group6/server/.env`-এর `MONGO_URI`-তে।
- **Authentication & RBAC:** সিম্পল **Email + Password Login** (`POST /api/auth/login`) -> `JWT` রিটার্ন করবে।
  - Role ৩টা: `RIDER`, `CHECKER`, `ADMIN`।
  - `CHECKER` শুধু তার `assignedTripIds`-এর ট্রিপেই স্ক্যান/চেক-ইন/রোস্টার দেখতে পারবে (`FR-G1-07`, `NFR-3-04`)।
  - `RIDER` শুধু নিজের বুকিংয়ের বোর্ডিং পাস দেখবে (`NFR-8-01`)।
- **UI ভাষা (`NFR-5-01`):** **Bengali-first (`bn` default)** + হেডারে ১-ক্লিক `বাংলা / EN` টগল। সব ইউজার-ফেসিং এরর মেসেজ পরিষ্কার বাংলা ও ইংরেজিতে থাকতে হবে (`NFR-5-04`)।
- **Mobile Support (`FR-G6-03`):** **Mobile-first Responsive React Web App** (অ্যান্ড্রয়েড Chrome ব্রাউজারেই ক্যামেরা দিয়ে QR স্ক্যান চলবে)।
- **Privacy (`NFR-3-05`):** QR payload বা সার্ভারের `console.log`-এ কখনোই স্টুডেন্টের নাম, ইমেইল, বা রোল (PII) প্লেইন টেক্সটে লেখা যাবে না।

### ১.২ ফোল্ডার স্ট্রাকচার (`Group6/`)

```text
Group6/
├── plan.md
├── README.md
├── server/
│   ├── .env.example              # PORT, MONGO_URI, JWT_SECRET, QR_ENC_KEY (32-byte hex)
│   ├── .gitignore                # node_modules, .env
│   ├── config/
│   │   └── db.js                 # Mongoose Atlas connection
│   ├── models/
│   │   ├── User.js               # email, passwordHash, name, studentId, department, role, assignedTripIds
│   │   ├── Trip.js               # tripId, busNumber, route, direction, departureTime, tripDate, capacity
│   │   ├── Booking.js            # bookingId, bookingRef, tripId, userId, studentId, studentName, department, seatNumber, status
│   │   ├── BoardingPass.js       # bookingId, tripId, seatNumber, tripDate, tokenVersion, issuedAt, expiresAt, isRevoked
│   │   └── CheckInRecord.js      # bookingId (unique), tripId, status, boardedAt, checkedInBy, method, clientScannedAt, syncedAt
│   ├── utils/
│   │   └── qrCrypto.js           # AES-256-GCM encryptToken() & decryptToken()
│   ├── middleware/
│   │   └── auth.js               # requireAuth, requireRole(...roles), requireAssignedTrip
│   ├── seed/
│   │   └── seed.js               # Atlas-এ ডেমো Users, Trips, Bookings সিড করার স্ক্রিপ্ট
│   ├── routes/
│   │   ├── auth.routes.js        # Member 1
│   │   ├── boardingpass.routes.js# Member 1
│   │   ├── checkin.routes.js     # Member 1 (verify + reset)
│   │   ├── manual.routes.js      # Member 3 (FR-G6-06)
│   │   ├── roster.routes.js      # Member 4 (FR-G6-07)
│   │   └── sync.routes.js        # Member 5 (FR-G6-08)
│   └── server.js                 # সব রাউট মাউন্ট করা থাকবে
└── client/
    └── src/
        ├── i18n/
        │   └── translations.js   # bn (default) + en ডিকশনারি
        ├── services/
        │   └── api.js            # JWT header সহ fetch helper
        ├── context/
        │   └── AuthContext.jsx   # Login state, role, language (bn/en)
        ├── pages/
        │   ├── LoginPage.jsx     # Email + Password লগইন (Member 1)
        │   └── PassAndCheckInPage.jsx # মেইন শেল + ট্যাব লেআউট (Member 1)
        └── components/
            ├── BoardingPassView.jsx   # Member 1 (FR-G6-01, 02)
            ├── QrScannerPanel.jsx     # Member 2 (FR-G6-03)
            ├── ManualCheckInPanel.jsx # Member 3 (FR-G6-06)
            ├── LiveRosterPanel.jsx    # Member 4 (FR-G6-07)
            └── OfflineSyncBar.jsx     # Member 5 (FR-G6-08)
```

### ১.৩ স্ট্যান্ডার্ড Mongoose স্কিমা ফিল্ডস
- **`User`**: `{ email (unique), passwordHash, name, studentId, department, role: 'RIDER'|'CHECKER'|'ADMIN', assignedTripIds: [String] }`
- **`Trip`**: `{ tripId (unique, e.g. 'TRIP-101'), busNumber, route, direction, departureTime, tripDate (String 'YYYY-MM-DD'), capacity }`
- **`Booking`**: `{ bookingId (unique, e.g. 'BK-801'), bookingRef (unique, e.g. 'COU-26-801'), tripId, userId (ObjectId), studentId, studentName, department, seatNumber, status: 'CONFIRMED'|'BOARDED'|'NO_SHOW', boardedAt, checkedInBy, checkInMethod }`
- **`BoardingPass`**: `{ bookingId (unique), tripId, seatNumber, tripDate, tokenVersion: 1, issuedAt, expiresAt, isRevoked: false }`
- **`CheckInRecord`**: `{ bookingId (unique), tripId, status: 'BOARDED'|'NO_SHOW', boardedAt, checkedInBy, method: 'QR_SCAN'|'MANUAL'|'OFFLINE_SYNC', clientScannedAt, syncedAt }`

### ১.৪ স্ট্যান্ডার্ড API ও Error Code কন্ট্রাক্ট

সব API রেসপন্স ফরম্যাট: `{ success: boolean, code?: string, message: string, messageBn?: string, ... }`

| Method & Endpoint | কে কল করবে | মূল কাজ | ওনার |
| --- | --- | --- | --- |
| `POST /api/auth/login` | Public | Email + Password দিয়ে JWT লগইন | Member 1 |
| `GET /api/auth/me` | Authenticated | কারেন্ট ইউজারের রোল ও `assignedTripIds` | Member 1 |
| `GET /api/boarding-pass/trips` | Authenticated | ট্রিপ লিস্ট (Checker হলে শুধু assigned trips) | Member 1 |
| `GET /api/boarding-pass/bookings` | Rider / Admin | রাইডারের নিজের কনফার্মড বুকিং লিস্ট | Member 1 |
| `GET /api/boarding-pass/:bookingId` | Rider (own) / Admin | ডিজিটাল পাস + AES-256-GCM এনক্রিপ্টেড `qrToken` | Member 1 |
| `POST /api/check-in/verify` | Checker (assigned) | QR ডিক্রিপ্ট, ভ্যালিডেট ও `BOARDED` মার্ক | Member 1 |
| `POST /api/check-in/manual` | Checker (assigned) | নাম / রোল / bookingRef দিয়ে ম্যানুয়াল চেক-ইন | Member 3 |
| `GET /api/check-in/manual/search` | Checker (assigned) | নাম / রোল / bookingRef দিয়ে লাইভ সার্চ (`?tripId=&q=`) | Member 3 |
| `GET /api/check-in/roster/:tripId` | Checker (assigned) / Admin | লাইভ রোস্টার (`boarded`, `notYetBoarded`, `noShow` + লিস্ট) | Member 4 |
| `PATCH /api/check-in/roster/:bookingId/no-show` | Checker (assigned) / Admin | আনবোর্ডেড যাত্রীকে `NO_SHOW` মার্ক করা | Member 4 |
| `POST /api/check-in/sync-batch` | Checker (assigned) | অফলাইনে কিউ করা স্ক্যান ব্যাচ সিঙ্ক (idempotent) | Member 5 |

**স্ট্যান্ডার্ড Error Codes:**
- `INVALID_QR` — নকল, বিকৃত বা ভুল ফরম্যাটের QR কোড
- `EXPIRED_QR` — QR কোডের মেয়াদ শেষ
- `BOOKING_NOT_FOUND` — বুকিং পাওয়া যায়নি
- `TRIP_MISMATCH` — অন্য ট্রিপের পাস
- `DATE_MISMATCH` — অন্য তারিখের পাস
- `ALREADY_BOARDED` — এই পাস দিয়ে আগেই বোর্ডিং হয়ে গেছে
- `FORBIDDEN_TRIP` — চেকার এই ট্রিপের দায়িত্বে নেই

---

## ২. পাঁচজন মেম্বারের কাজ ও Copy-Paste Agent Prompts

---

### Member 1 (Group Leader) — ফাউন্ডেশন + `FR-G6-01`, `FR-G6-02`, `FR-G6-04`, `FR-G6-05`
- **দায়িত্ব:** MongoDB Atlas সেটআপ, সব Mongoose মডেল ও সিড স্ক্রিপ্ট, Email+Password Auth/RBAC, AES-256-GCM Encrypted QR, ডিজিটাল বোর্ডিং পাস (ডাউনলোড/প্রিন্ট), এবং কোর QR ভেরিফিকেশন + রিজেকশন ইঞ্জিন।
- **Git Branch:** `main` (প্রথমে Phase 0 ফাউন্ডেশন পুশ করবে, যাতে বাকি ৪ জন এর ওপর ব্রাঞ্চ করে কাজ শুরু করতে পারে)
- **Owned Files:**
  - Backend: `server/config/db.js`, `server/models/*`, `server/seed/seed.js`, `server/utils/qrCrypto.js`, `server/middleware/auth.js`, `server/routes/auth.routes.js`, `server/routes/boardingpass.routes.js`, `server/routes/checkin.routes.js`, `server/server.js`, `server/.env.example`
  - Frontend: `client/src/App.jsx`, `client/src/context/AuthContext.jsx`, `client/src/services/api.js`, `client/src/i18n/translations.js`, `client/src/pages/LoginPage.jsx`, `client/src/pages/PassAndCheckInPage.jsx`, `client/src/components/BoardingPassView.jsx`

#### Member 1 — Agent Prompt (কপি-পেস্ট করো)
```text
তুমি CoU Bus Seat Allocation System-এর Group 6 (Member 1 - Group Leader)-এর কাজ করবে।
ওয়ার্কিং ডিরেক্টরি: Group6/। স্ট্যাক: MongoDB Atlas (Mongoose), Express, React (Vite + Tailwind v4)।
Section 1-এর Shared Contract হুবহু অনুসরণ করবে।

তোমার কাজ:
1. Backend Foundation (Group6/server):
   - mongoose ও bcryptjs ও dotenv ইনস্টল করো। server/.env.example তৈরি করো (PORT, MONGO_URI, JWT_SECRET, QR_ENC_KEY)।
   - config/db.js-এ MongoDB Atlas কানেকশন সেটআপ করো।
   - models/-এ User, Trip, Booking, BoardingPass, CheckInRecord মডেল তৈরি করো (Shared Contract অনুযায়ী)।
   - seed/seed.js তৈরি করো যেখানে ডেমো Rider (rider@cou.ac.bd), Checker (checker@cou.ac.bd, assignedTripIds: ['TRIP-101']), Admin (admin@cou.ac.bd), ২টা Trip (TRIP-101, TRIP-102), এবং ৬টা Booking (TRIP-101-এ ৫টা, TRIP-102-এ ১টা) থাকবে।
2. Auth & RBAC (routes/auth.routes.js, middleware/auth.js):
   - POST /api/auth/login (email + password -> bcrypt verify -> JWT) এবং GET /api/auth/me।
   - requireAuth, requireRole, requireAssignedTrip মিডলওয়্যার।
3. FR-G6-02 — Encrypted QR (utils/qrCrypto.js):
   - Node built-in crypto দিয়ে AES-256-GCM encryptToken / decryptToken বানাও।
   - Payload-এ শুধু { bid, tid, st, dt, v, exp } থাকবে (কোনো PII না)। টোকেন প্রিফিক্স: "COUBP1."।
4. FR-G6-01 — Boarding Pass API & UI (routes/boardingpass.routes.js, BoardingPassView.jsx):
   - GET /api/boarding-pass/trips, /bookings, /:bookingId (Rider শুধু নিজের পাস দেখবে)।
   - BoardingPassView.jsx-এ বুকিং সিলেক্টর, QR কোড, প্রিন্ট বাটন, এবং PNG/PDF ডাউনলোড বাটন যোগ করো। পাস localStorage-এ ক্যাশ রাখো যেন অফলাইনেও দেখা যায়।
5. FR-G6-04 & FR-G6-05 — Core QR Verification Engine (routes/checkin.routes.js):
   - POST /api/check-in/verify: ডিক্রিপ্ট -> expiry চেক -> booking চেক -> tripId ম্যাচ -> tripDate ম্যাচ (DATE_MISMATCH) -> ALREADY_BOARDED চেক -> সফল হলে Booking-এ status='BOARDED', boardedAt সেভ ও CheckInRecord তৈরি।
   - সব এরর রেসপন্সে code, message (EN) ও messageBn (BN) থাকবে। সার্ভার লগে কোনো PII লিখবে না।
6. Frontend Shell & Bengali-First i18n:
   - LoginPage.jsx (Email + Password ফর্ম, বাংলা প্রাইমারি) এবং PassAndCheckInPage.jsx (যেখানে Member 2, 3, 4, 5-এর কম্পোনেন্ট মাউন্ট করার ক্লিন স্লট থাকবে)।
   - App.jsx-এ '/' এবং '/pass-checkin' দুটো রুটই কাজ করবে।
   - server.js-এ manual.routes.js, roster.routes.js, sync.routes.js-এর placeholder মাউন্ট করে রাখো যেন বাকি ৪ জন কনফ্লিক্ট ছাড়া কাজ করতে পারে।
```

---

### Member 2 — `FR-G6-03` (চেকারের লাইভ ক্যামেরা QR স্ক্যানার)--- saiful
- **দায়িত্ব:** মোবাইল/ডেস্কটপ ব্রাউজারে দ্রুত ও নির্ভরযোগ্য ক্যামেরা QR স্ক্যানার, স্ক্যান-লক/কুলডাউন, অডিও/ভিজ্যুয়াল ফিডব্যাক, এবং পরিষ্কার বাংলা/ইংরেজি রেজাল্ট কার্ড।
- **Git Branch:** `group6/member2-qr-scanner`
- **Owned Files:** `Group6/client/src/components/QrScannerPanel.jsx` (এবং প্রয়োজনে `Group6/client/src/utils/scannerAudio.js`)

#### Member 2 — Agent Prompt (কপি-পেস্ট করো)
```text
তুমি CoU Bus Seat Allocation System-এর Group 6 (Member 2)-এর কাজ করবে।
তোমার অ্যাসাইনড রিকোয়ারমেন্ট: FR-G6-03 (Checker Camera QR Scanner)।
ওয়ার্কিং ডিরেক্টরি: Group6/। অন্য মেম্বারের ফাইল এডিট করবে না—শুধু তোমার owned ফাইলগুলোতে কাজ করবে:
- Group6/client/src/components/QrScannerPanel.jsx
- Group6/client/src/utils/scannerAudio.js (অপশনাল)

তোমার কাজ:
1. QrScannerPanel.jsx তৈরি করো যা props হিসেবে নেবে: { selectedTripId, isOfflineMode, onOfflineQueueAdd, onCheckInSuccess, lang }।
2. html5-qrcode ব্যবহার করে রিয়ার ক্যামেরা (facingMode: 'environment') অন/অফ করার UI বানাও (মোবাইল ব্রাউজারে ফুল রেসপন্সিভ)।
3. Scan Cooldown / Debounce (খুব জরুরি): একবার QR ডিটেক্ট হলে কমপক্ষে ২.৫ সেকেন্ডের জন্য নতুন স্ক্যান লক রাখো, যেন একই QR পরপর ফায়ার হয়ে সাথে সাথে ALREADY_BOARDED এরর না দেখায়।
4. স্ক্যান করা টোকেন:
   - অনলাইনে থাকলে POST /api/check-in/verify (JWT header সহ, api.js ব্যবহার করে) কল করবে।
   - অফলাইনে থাকলে (isOfflineMode === true) onOfflineQueueAdd(token) কল করে লোকাল কিউতে পাঠাবে।
5. রেজাল্ট ফিডব্যাক:
   - সফল হলে সবুজ কার্ড (যাত্রীর নাম, সিট নম্বর, বোর্ডিং টাইম) + হালকা সাকসেস বিপ (Web Audio API দিয়ে)।
   - রিজেক্ট হলে (INVALID_QR, EXPIRED_QR, ALREADY_BOARDED, TRIP_MISMATCH, DATE_MISMATCH) লাল কার্ডে পরিষ্কার বাংলা/ইংরেজি মেসেজ (messageBn / message) + এরর বিপ।
6. ক্যামেরা পারমিশন না থাকলে বা ডেস্কটপে টেস্টিংয়ের জন্য নিচে "Manual Token Paste" ইনপুট বক্স রাখো।
7. কম্পোনেন্ট আনমাউন্ট হলে ক্যামেরা স্ট্রিম ক্লিনভাবে বন্ধ (stop + clear) করতে হবে।
8. পুরো UI Bengali-first হবে (lang === 'bn' হলে বাংলা, 'en' হলে ইংরেজি)।
```

---

### Member 3 — `FR-G6-06` (ম্যানুয়াল সার্চ ও চেক-ইন ফলব্যাক)--- Mizba
- **দায়িত্ব:** QR স্ক্যান করা না গেলে স্টুডেন্টের নাম, স্টুডেন্ট ID, বা booking reference দিয়ে রিয়েল-টাইম সার্চ করে ম্যানুয়ালি চেক-ইন করা।
- **Git Branch:** `group6/member3-manual-checkin`
- **Owned Files:**
  - Backend: `Group6/server/routes/manual.routes.js`
  - Frontend: `Group6/client/src/components/ManualCheckInPanel.jsx`

#### Member 3 — Agent Prompt (কপি-পেস্ট করো)
```text
তুমি CoU Bus Seat Allocation System-এর Group 6 (Member 3)-এর কাজ করবে।
তোমার অ্যাসাইনড রিকোয়ারমেন্ট: FR-G6-06 (Manual Search & Check-in Fallback)।
ওয়ার্কিং ডিরেক্টরি: Group6/। অন্য মেম্বারের ফাইল এডিট করবে না—শুধু তোমার owned ফাইলগুলোতে কাজ করবে:
- Group6/server/routes/manual.routes.js
- Group6/client/src/components/ManualCheckInPanel.jsx

তোমার কাজ:
1. Backend (Group6/server/routes/manual.routes.js):
   - middleware/auth.js থেকে requireAuth, requireRole('CHECKER', 'ADMIN'), requireAssignedTrip ব্যবহার করো।
   - GET /api/check-in/manual/search?tripId=TRIP-101&q=... :
     Booking কালেকশন থেকে ওই tripId-তে studentName, studentId, অথবা bookingRef দিয়ে case-insensitive রেজেক্স সার্চ করে সর্বোচ্চ ১০ জন যাত্রীর তালিকা রিটার্ন করো।
   - POST /api/check-in/manual (body: { bookingId বা query, tripId }):
     যাত্রী খুঁজে বের করে ALREADY_BOARDED চেক করো; না হলে Booking-এ status='BOARDED', boardedAt=new Date(), checkedInBy=req.user.name, checkInMethod='MANUAL' আপডেট করো এবং CheckInRecord তৈরি করো।
   - সব এরর ও সাকসেস রেসপন্সে message (EN) ও messageBn (BN) দাও। সার্ভার লগে PII প্রিন্ট করবে না।
2. Frontend (Group6/client/src/components/ManualCheckInPanel.jsx):
   - props নেবে: { selectedTripId, onCheckInSuccess, lang }।
   - সার্চ বক্স (300ms debounce) যেখানে নাম, রোল (যেমন 12208019) বা bookingRef (যেমন COU-26-801) লিখলেই ম্যাচিং যাত্রীদের লিস্ট দেখাবে।
   - প্রতিটি রেজাল্টে সিট নম্বর, নাম, রোল, ডিপার্টমেন্ট, বর্তমান স্ট্যাটাস, আর কনফার্মড হলে ১-ক্লিক "চেক-ইন / Check In" বাটন।
   - চেক-ইন সফল হলে onCheckInSuccess() কল করবে এবং বাংলা/ইংরেজি কনফার্মেশন দেখাবে।
   - পুরো UI Bengali-first ও মোবাইল-ফ্রেন্ডলি হবে।
```

---

### Member 4 — `FR-G6-07` (লাইভ বোর্ডিং রোস্টার ও No-Show ম্যানেজমেন্ট) --- Noman
- **দায়িত্ব:** চেকারের assigned trip-এর লাইভ প্যাসেঞ্জার তালিকা — `Boarded`, `Not-Yet-Boarded`, এবং `No-Show` কাউন্ট, ফিল্টার ট্যাব, সার্চ, এবং `No-Show` মার্ক করা।
- **Git Branch:** `group6/member4-live-roster`
- **Owned Files:**
  - Backend: `Group6/server/routes/roster.routes.js`
  - Frontend: `Group6/client/src/components/LiveRosterPanel.jsx`

#### Member 4 — Agent Prompt (কপি-পেস্ট করো)
```text
তুমি CoU Bus Seat Allocation System-এর Group 6 (Member 4)-এর কাজ করবে।
তোমার অ্যাসাইনড রিকোয়ারমেন্ট: FR-G6-07 (Live Boarding Roster — Boarded, Not-Yet-Boarded, No-Show)।
ওয়ার্কিং ডিরেক্টরি: Group6/। অন্য মেম্বারের ফাইল এডিট করবে না—শুধু তোমার owned ফাইলগুলোতে কাজ করবে:
- Group6/server/routes/roster.routes.js
- Group6/client/src/components/LiveRosterPanel.jsx

তোমার কাজ:
1. Backend (Group6/server/routes/roster.routes.js):
   - requireAuth, requireRole('CHECKER', 'ADMIN'), requireAssignedTrip ব্যবহার করো।
   - GET /api/check-in/roster/:tripId :
     Trip ও Booking কালেকশন থেকে ওই ট্রিপের সব যাত্রী এনে stats হিসাব করো:
     { total, boarded, notYetBoarded, noShow } এবং সিট নম্বর অনুযায়ী সর্ট করা roster অ্যারে রিটার্ন করো।
   - PATCH /api/check-in/roster/:bookingId/no-show :
     যদি বুকিংটি এখনো BOARDED না হয়, তাহলে status='NO_SHOW' আপডেট করো এবং CheckInRecord-এ NO_SHOW রেকর্ড সেভ করো। BOARDED হয়ে থাকলে 409 রিটার্ন করো।
   - GET /api/check-in/roster/:tripId/occupancy :
     (Group 10 ইন্টিগ্রেশনের জন্য) শুধু { tripId, capacity, boardedCount, totalBooked } রিটার্ন করো।
2. Frontend (Group6/client/src/components/LiveRosterPanel.jsx):
   - props নেবে: { selectedTripId, refreshTrigger, onRosterChange, lang }।
   - উপরে ৪টি স্ট্যাটস কার্ড/ব্যাজ: মোট (Total), উঠেছে (Boarded), বাকি (Not Boarded), অনুপস্থিত (No-Show)।
   - ফিল্টার ট্যাব: সব | উঠেছে | এখনো আসেনি | অনুপস্থিত (All | Boarded | Not Boarded | No-Show) + কুইক সার্চ বক্স।
   - প্রতি ১৫ সেকেন্ডে অটো-রিফ্রেশ (এবং refreshTrigger বদলালে সাথে সাথে রিফ্রেশ)।
   - প্রতিটি যাত্রীর রো-তে সিট নম্বর, নাম, রোল, স্ট্যাটাস ব্যাজ, বোর্ডিং টাইম (থাকলে), এবং এখনো না উঠলে "No-Show মার্ক" বাটন।
   - পুরো UI Bengali-first ও মোবাইল-রেসপন্সিভ হবে।
```

---

### Member 5 — `FR-G6-08` (অফলাইন মোড ও ব্যাচ সিঙ্ক ইঞ্জিন) --- Parvez
- **দায়িত্ব:** নেটওয়ার্ক না থাকলেও চেক-ইন কিউ করে রাখা, ইন্টারনেট ফিরলে ডেটা লস ছাড়া সার্ভারে সিঙ্ক করা, এবং প্রতিটা আইটেমের সিঙ্ক রিপোর্ট দেখানো (`FR-G6-08`, `NFR-4-03`)।
- **Git Branch:** `group6/member5-offline-sync`
- **Owned Files:**
  - Backend: `Group6/server/routes/sync.routes.js`
  - Frontend: `Group6/client/src/components/OfflineSyncBar.jsx` এবং `Group6/client/src/hooks/useOfflineQueue.js`

#### Member 5 — Agent Prompt (কপি-পেস্ট করো)
```text
তুমি CoU Bus Seat Allocation System-এর Group 6 (Member 5)-এর কাজ করবে।
তোমার অ্যাসাইনড রিকোয়ারমেন্ট: FR-G6-08 ও NFR-4-03 (Offline-Tolerant Mode & Lossless Batch Sync)।
ওয়ার্কিং ডিরেক্টরি: Group6/। অন্য মেম্বারের ফাইল এডিট করবে না—শুধু তোমার owned ফাইলগুলোতে কাজ করবে:
- Group6/server/routes/sync.routes.js
- Group6/client/src/hooks/useOfflineQueue.js
- Group6/client/src/components/OfflineSyncBar.jsx

তোমার কাজ:
1. Backend (Group6/server/routes/sync.routes.js):
   - requireAuth, requireRole('CHECKER', 'ADMIN'), requireAssignedTrip ব্যবহার করো।
   - POST /api/check-in/sync-batch (body: { tripId, items: [{ clientQueueId, qrToken, scannedAt }] }):
     প্রতিটি আইটেম utils/qrCrypto.js দিয়ে decryptToken() করে ভ্যালিডেট করো (expiry, trip match, date match, already boarded)।
     - Idempotent হতে হবে: একই পাস দুবার সিঙ্ক হলেও ক্র্যাশ করবে না, status: 'ALREADY_BOARDED' রিটার্ন করবে।
     - ভ্যালিড হলে Booking-এ status='BOARDED', checkInMethod='OFFLINE_SYNC', boardedAt=item.scannedAt সেভ করো এবং CheckInRecord-এ clientScannedAt ও syncedAt=new Date() সেভ করো।
     - রিটার্ন ফরম্যাট: { success: true, summary: { total, synced, duplicates, failed }, details: [...] }।
2. Frontend Hook (Group6/client/src/hooks/useOfflineQueue.js):
   - window 'online' / 'offline' ইভেন্ট অটো-ডিটেক্ট করো + ডেমো টেস্টিংয়ের জন্য ম্যানুয়াল Offline Simulate টগল রাখো।
   - localStorage ('cou_g6_offline_queue')-এ কিউ পারসিস্ট করো (ডুপ্লিকেট qrToken যেন একই কিউতে বারবার না ঢোকে)।
   - নেট ফিরলে (অথবা ইউজার "সিঙ্ক করুন" চাপলে) POST /api/check-in/sync-batch কল করো; সফলভাবে প্রসেস হওয়া আইটেম কিউ থেকে রিমুভ করো, নেটওয়ার্ক ফেইল হলে কিউ অক্ষত রাখো (zero data loss)।
3. Frontend UI (Group6/client/src/components/OfflineSyncBar.jsx):
   - অনলাইন/অফলাইন স্ট্যাটাস পিল, পেন্ডিং কিউ কাউন্ট, ম্যানুয়াল "এখনই সিঙ্ক করুন" বাটন, এবং সিঙ্ক শেষে সংক্ষিপ্ত রিপোর্ট (কয়টি সফল, কয়টি ডুপ্লিকেট, কয়টি বাতিল) বাংলা/ইংরেজিতে দেখাও।
```

---

## ৩. কাজের অর্ডার (Execution Order)

1. **Step 1 (Member 1 — সবার আগে):** `main` ব্রাঞ্চে MongoDB Atlas কানেকশন, সব Mongoose মডেল, সিড স্ক্রিপ্ট, Auth/RBAC, `qrCrypto.js`, `BoardingPassView.jsx`, এবং `PassAndCheckInPage.jsx`-এর শেল কমপ্লিট করে পুশ করবে।
2. **Step 2 (Members 2, 3, 4, 5 — একসাথে প্যারালাল):** সবাই `git pull origin main` করে নিজ নিজ ব্রাঞ্চ খুলবে, এই `plan.md` থেকে **Section 1 + নিজের Member Prompt** কপি করে এজেন্টকে দেবে এবং শুধু নিজের ফাইলগুলোতে কাজ করে PR খুলবে।
3. **Step 3 (Integration & Demo):** Member 1 সবার PR মার্জ করে `PassAndCheckInPage.jsx`-এ ৪টি কম্পোনেন্ট কানেক্ট করে পুরো সিস্টেম এন্ড-টু-এন্ড টেস্ট করবে।
