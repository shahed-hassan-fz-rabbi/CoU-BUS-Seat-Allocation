তোমাদের Group 1-এর কাজ যেহেতু React.js + Node.js দিয়ে করতে হবে, তাই ৫ জনের মধ্যে এমনভাবে দায়িত্ব ভাগ করা ভালো, যাতে প্রত্যেকে আলাদা module নিয়ে কাজ করতে পারে এবং শেষে সবগুলো একসঙ্গে integrate করা যায়।

তোমাদের SRS অনুযায়ী Group 1-এর মূল কাজ হলো Authentication, Registration & User Profile Management। এখানে মোট ৯টি functional requirement আছে — FR-G1-01 থেকে FR-G1-09 পর্যন্ত।

# 1. পাঁচজনের কাজের বিস্তারিত বণ্টন

## Member 1 — Login & Authentication

Requirement: FR-G1-01

মূল দায়িত্ব: Existing CoU Bus Tracker account ব্যবহার করে user-কে login করানো।

React.js — Frontend

- Login page তৈরি করা।
- Email/username ও password input field।
- Form validation এবং error message দেখানো।
- Login loading state এবং success হলে dashboard-এ redirect।
- Authentication state অনুযায়ী protected page access নিয়ন্ত্রণে সহায়তা করা।

Node.js + Express.js — Backend

- `POST /api/auth/login` API তৈরি।
- Existing Tracker-এর authentication mechanism ব্যবহার করা।
- User-এর credentials যাচাই করা।
- সফল login-এর পর বিদ্যমান ব্যবস্থার সঙ্গে সামঞ্জস্যপূর্ণ session/token তৈরি বা ব্যবহার করা।
- Invalid credentials, suspended account এবং server error handle করা।

Deliverables

- Login page
- Login API
- Authentication middleware-এর সঙ্গে integration
- Login-related test cases

যে বিষয়টি খেয়াল রাখতে হবে: Existing Tracker-এর account system ব্যবহার করতে হবে; নতুন আলাদা user account database তৈরি করে duplicate করা যাবে না।

## Member 2 — Registration & Email OTP

Requirement: FR-G1-02

মূল দায়িত্ব: প্রথমবার web portal ব্যবহারকারীকে existing email-OTP verification flow-এর মাধ্যমে authenticate করানো।

React.js — Frontend

- First-time user verification page।
- Email input ও OTP entry form।
- OTP verification status দেখানো।
- Invalid বা expired OTP-এর error message।
- Resend OTP button ও loading state।
- Verification সফল হলে login/profile flow-এ redirect।

Node.js + Express.js — Backend

- `POST /api/auth/send-otp`
- `POST /api/auth/verify-otp`
- Existing OTP service/API-এর সঙ্গে integration।
- OTP expiration ও verification status যাচাই।
- OTP resend-এর rate limit এবং repeated request নিয়ন্ত্রণ।
- OTP-কে নিরাপদভাবে handle করা; log বা response-এ আসল OTP প্রকাশ না করা।

Deliverables

- OTP verification page
- OTP API integration
- Expired/invalid OTP handling
- OTP-related test cases

গুরুত্বপূর্ণ: SRS-এ existing mobile app-এর email-OTP verification flow পুনর্ব্যবহার করতে বলা হয়েছে। তাই নতুন OTP system বানানোর আগে existing implementation পরীক্ষা করতে হবে।

## Member 3 — User Profile & Booking History

Requirement: FR-G1-03, FR-G1-06

মূল দায়িত্ব: Rider যেন নিজের profile, booking history এবং trust-score/penalty status দেখতে ও প্রয়োজনীয় তথ্য edit করতে পারে।

React.js — Frontend

- `Profile.jsx` — user profile page।
- `EditProfile.jsx` — profile edit form।
- Default boarding point নির্বাচন।
- Preferred seat type নির্বাচন।
- Emergency contact number input।
- `BookingHistory.jsx` — আগের ও বর্তমান booking-এর তালিকা।
- Trust score ও penalty status দেখানোর section।
- Form validation এবং save confirmation।

Node.js + Express.js — Backend

- `GET /api/users/me` — নিজের profile দেখা।
- `PUT /api/users/me` — নিজের profile update।
- `GET /api/users/me/bookings` — booking history দেখা।
- `GET /api/users/me/trust-status` — trust score/penalty status দেখা।
- শুধু authenticated user যেন নিজের তথ্য update করতে পারে, তা নিশ্চিত করা।
- Booking history ও trust status-এর তথ্য সংশ্লিষ্ট existing module/database থেকে নেওয়া।

Deliverables

- Profile ও edit-profile page
- Booking history page/section
- Profile-related API
- Input validation এবং authorization testing

Dependency: Booking history ও trust score অন্য group-এর module-এ তৈরি হলে Member 3 তাদের API contract অনুযায়ী integration করবে; একই logic নতুন করে বানাবে না।

## Member 4 — Admin Panel & Role Management

Requirement: FR-G1-04, FR-G1-08

মূল দায়িত্ব: Admin যেন user-এর role পরিবর্তন করতে পারে এবং Checker account-কে নির্দিষ্ট bus trip-এর সঙ্গে link করতে পারে।

React.js — Frontend

- `AdminUsers.jsx` — user list/table।
- User search ও filtering।
- Role পরিবর্তনের dropdown/form।
- Rider, Checker, Transport Admin ও Super Admin role দেখানো।
- `CheckerTripAssignment.jsx` — Checker-এর সঙ্গে bus trip assign করার interface।
- Confirmation dialog এবং success/error notification।

Node.js + Express.js — Backend

- `GET /api/admin/users` — user list।
- `PATCH /api/admin/users/:id/role` — role update।
- `POST /api/admin/checker-assignments` — Checker-কে trip assign।
- `GET /api/admin/checker-assignments` — assignment list।
- Admin-only authorization middleware।
- অনুমোদিত role-ই assign করা হচ্ছে কি না যাচাই।
- কে role পরিবর্তন করেছে, তা audit log-এ রাখার ব্যবস্থা, যদি project-এর audit module/API সমর্থন করে।

Deliverables

- Admin user-management interface
- Role-management API
- Checker-trip assignment interface/API
- Unauthorized access ও role validation test

Security rule: সাধারণ Rider যেন নিজের role পরিবর্তন করতে না পারে। Super Admin-এর ক্ষমতা এবং অন্যান্য Admin-এর ক্ষমতা আলাদা হলে সেগুলো স্পষ্টভাবে নির্ধারণ করতে হবে।

## Member 5 — Session Security, Access Control & Integration

Requirement: FR-G1-05, FR-G1-07, FR-G1-09

মূল দায়িত্ব: Account suspension-এর পর access বন্ধ করা, Checker-only screen নিরাপদ রাখা এবং প্রথম login-এ welcome notice দেখানো। পাশাপাশি integration ও testing-এ সমন্বয় করা।

React.js — Frontend

- `ProtectedRoute.jsx` — login ছাড়া protected page access আটকানো।
- `RoleBasedRoute.jsx` — role অনুযায়ী page access নিয়ন্ত্রণ।
- `WelcomeNotice.jsx` — প্রথম login-এর পর seat-booking feature সম্পর্কে notice।
- Logout এবং session-expired handling।
- Unauthorized page ও account-suspended message।
- অন্য সদস্যদের frontend integration এবং bug fixing।

Node.js + Express.js — Backend

- Authentication/authorization middleware তৈরি বা বিদ্যমান middleware উন্নত করা।
- `POST /api/auth/logout` — session/token strategy অনুযায়ী logout।
- `POST /api/admin/users/:id/suspend` — account suspension endpoint, যদি existing admin API-তে না থাকে।
- Suspension-এর পর active session/token invalidate করার ব্যবস্থা।
- Checker-only boarding verification endpoint-এ server-side role check।
- Welcome notice-এর জন্য প্রয়োজনীয় status/flag API integration।
- Login, role access ও suspension-এর security test।

Integration & Testing

- পাঁচজনের branch ও code merge করা।
- Frontend থেকে backend API ঠিকভাবে কাজ করছে কি না পরীক্ষা।
- Postman দিয়ে API test।
- Login → profile → role authorization → logout flow পরীক্ষা।
- Integration bug ও conflict সমাধানে সমন্বয় করা।

Deliverables

- Session/security middleware
- Protected route ও welcome notice integration
- Suspension এবং Checker-access test
- Final integrated module

সতর্কতা: JWT ব্যবহার করলেই token সঙ্গে সঙ্গে বাতিল করা যায় না। FR-G1-05 বাস্তবায়নের জন্য existing authentication architecture অনুযায়ী server-side session revocation, token versioning বা অন্য উপযুক্ত revocation strategy লাগতে পারে।

## 2. কোন FR কার দায়িত্বে থাকবে?

এই mapping অনুসরণ করলে requirement বাদ পড়বে না।

| SRS requirement                                     | দায়িত্বপ্রাপ্ত |
| --------------------------------------------------- | -------------- |
| FR-G1-01 — Existing account login                   | Member 1       |
| FR-G1-02 — First-time authentication/OTP            | Member 2       |
| FR-G1-03 — Profile view/edit                        | Member 3       |
| FR-G1-04 — Admin role assignment                    | Member 4       |
| FR-G1-05 — Suspension ও active session invalidation | Member 5       |
| FR-G1-06 — Booking history ও trust status           | Member 3       |
| FR-G1-07 — Checker-only access                      | Member 5       |
| FR-G1-08 — Checker-trip assignment                  | Member 4       |
| FR-G1-09 — Welcome notice                           | Member 5       |

## 3. Project folder structure

সবাই একই Git repository ব্যবহার করবে। Frontend ও backend আলাদা folder-এ থাকবে।

```

cou-bus-seat-allocation/
├── client/
│   └── src/
│       ├── components/
│       │   ├── ProtectedRoute.jsx
│       │   ├── RoleBasedRoute.jsx
│       │   └── WelcomeNotice.jsx
│       ├── pages/
│       │   ├── Login.jsx
│       │   ├── VerifyOTP.jsx
│       │   ├── Profile.jsx
│       │   ├── EditProfile.jsx
│       │   ├── BookingHistory.jsx
│       │   └── admin/
│       │       ├── AdminUsers.jsx
│       │       └── CheckerTripAssignment.jsx
│       ├── services/
│       │   ├── authApi.js
│       │   ├── userApi.js
│       │   └── adminApi.js
│       └── App.jsx
│
├── server/
│   └── src/
│       ├── routes/
│       │   ├── auth.routes.js
│       │   ├── user.routes.js
│       │   └── admin.routes.js
│       ├── controllers/
│       │   ├── auth.controller.js
│       │   ├── user.controller.js
│       │   └── admin.controller.js
│       ├── services/
│       │   ├── auth.service.js
│       │   ├── otp.service.js
│       │   └── session.service.js
│       ├── middleware/
│       │   ├── authenticate.js
│       │   └── authorizeRole.js
│       ├── app.js
│       └── server.js
│
└── README.md

```

এটি একটি প্রস্তাবিত structure। Existing project-এর structure ও coding convention আগে দেখে নিতে হবে। একইভাবে, database model, auth service এবং API-এর নাম বিদ্যমান codebase অনুযায়ী বদলাবে।

## 4. পাঁচজন একসঙ্গে কাজ করার নিয়ম

Step 1 — Common setup

একজন project lead হিসেবে Git repository, React app, Express server, environment variables ও linting setup সমন্বয় করবে। সবাই নিজের branch-এ কাজ করবে।

Step 2 — API contract ও database

শুরুতেই ঠিক করবে user ID, role names, profile fields, session/token mechanism এবং existing Tracker-এর সঙ্গে integration কীভাবে হবে। সবাই আলাদা schema বা API উদ্ভাবন করবে না।

Step 3 — Parallel development

প্রত্যেকে নিজের React page, API/controller/service এবং প্রয়োজনীয় test তৈরি করবে। Backend-এর response format আগে থেকে নির্ধারিত থাকবে।

Step 4 — Integration

প্রতিটি feature আলাদাভাবে পরীক্ষা করে merge করবে। Member 5 integration coordination করবে, কিন্তু প্রত্যেকে নিজের code-এর bug ঠিক করবে।

## 5. কাজ শুরুর আগে তিনটি বিষয় নিশ্চিত করো

1. Existing authentication: CoU Bus Tracker-এর backend/API বা source code তোমাদের কাছে আছে কি না। না থাকলে existing account reuse করার requirement পূরণ করতে university/project supervisor-এর কাছ থেকে integration details নিতে হবে।
2. Database: Existing system-এ MySQL, MongoDB বা অন্য কোন database ব্যবহৃত হচ্ছে তা যাচাই করো। Group 1-এর জন্য অপ্রয়োজনে নতুন database তৈরি কোরো না।
3. API ownership: Booking history, trust score এবং bus-trip assignment অন্য group-এর সঙ্গে সম্পর্কিত। তাদের সঙ্গে endpoint ও data format সমন্বয় করো।

আমার পরামর্শ: প্রথমে Member 1 ও Member 2 authentication flow তৈরি করবে, Member 3 profile, Member 4 role management এবং Member 5 security ও integration করবে। তবে সবাইকে শুরু থেকেই API contract ও database design-এ অংশ নিতে হবে। এভাবে পাঁচজনের কাজ সমানভাবে ভাগ হবে এবং শেষে পুরো Group 1-এর module একসঙ্গে কাজ করবে।