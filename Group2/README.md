# CoU Bus Seat Allocation · Group 2

Run these three commands from this folder in Windows PowerShell. Use Node.js 22.12+ and a running PostgreSQL server with the command-line tools installed. The default local login is `postgres` with password `postgres` on port 5432. If your password differs, update the URL in `backend/.env` first. URL-encode special characters in the password.

1. Import the demo. This creates `cou_bus_g2` if needed. **Each import drops and recreates the four module tables and their seed records.**

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\backend\import-demo.ps1
   ```

2. Start the API and keep this terminal open.

   ```powershell
   cmd /d /c "npm --prefix backend ci && npm --prefix backend start"
   ```

3. Start the frontend in a second terminal.

   ```powershell
   cmd /d /c "npm --prefix frontend ci && npm --prefix frontend run dev"
   ```

Open [the rider and admin portals](http://localhost:5173). Both use the [local API](http://localhost:5000/api/trips) without a login. The rider board refreshes every 15 seconds. Booking requires a scheduled trip, both booking switches on, a current booking window and available seats. Window inputs use the database's local time.

## Reassignment demo

The supplied seed demonstrates a capacity rejection. Trip 1 has 28 riders and trip 2 has only 25 free seats. For a successful transfer on a freshly seeded demo database, run the following optional SQL in your PostgreSQL query editor. It sets trip 1's demo bookings to 20.

```sql
UPDATE trips SET booked_seats = 20 WHERE trip_id = 1;
```

In Admin Portal, cancel trip 1, select trip 2, enter a reason and confirm. Trip 2 then shows 35 of 40 seats booked. Trip 1 shows zero bookings and a cancelled badge. The audit log records the transfer of 20 riders.

## API

| Method and path | Input or result |
| --- | --- |
| GET /api/trips | Bilingual schedule and seat counts. Optional route_id, day_of_week, direction and search filters combine. |
| GET /api/routes | Route names, codes and booking switches |
| PATCH /api/routes/:id/toggle | Flip the route switch |
| PATCH /api/trips/:id/toggle | Flip a scheduled trip's switch |
| PATCH /api/trips/:id/window | JSON with booking_open_at and booking_close_at, e.g. `2026-11-22T08:00` |
| POST /api/trips/:id/cancel-reassign | JSON with target_trip_id and reason. Both trips must be scheduled and the target must have room for all riders. |
| GET /api/reassignments | Newest transfers first with source and target bus and route names |
