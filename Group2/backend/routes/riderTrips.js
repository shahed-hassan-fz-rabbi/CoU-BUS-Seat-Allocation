import { Router } from 'express';
import { pool, id, fail } from '../db.js';

const router = Router();
router.get('/routes', async (_req, res) => {
  res.json((await pool.query('SELECT route_id, route_code, route_name_bn, route_name_en, is_booking_enabled FROM routes ORDER BY route_code')).rows);
});
router.get('/trips', async (req, res) => {
  const { route_id, day_of_week, direction, search } = req.query;
  if ([route_id, day_of_week, direction, search].some(v => v !== undefined && typeof v !== 'string')) fail(400, 'Filters must be text values.');
  const result = await pool.query(`
    SELECT t.*, b.bus_number, b.bus_name_bn, b.bus_name_en, r.route_code,
           r.route_name_bn, r.route_name_en, r.is_booking_enabled,
           (t.trip_status = 'SCHEDULED' AND r.is_booking_enabled AND t.is_booking_open
             AND LOCALTIMESTAMP >= t.booking_open_at AND LOCALTIMESTAMP < t.booking_close_at
             AND t.remaining_seats > 0) AS booking_available
    FROM trips t JOIN buses b USING (bus_id) JOIN routes r USING (route_id)
    WHERE ($1::int IS NULL OR t.route_id = $1)
      AND ($2::text IS NULL OR lower(t.day_of_week) = lower($2))
      AND ($3::text IS NULL OR t.direction = $3)
      AND ($4::text IS NULL OR strpos(lower(concat_ws(' ', b.bus_number, b.bus_name_bn, b.bus_name_en,
              r.route_code, r.route_name_bn, r.route_name_en)), lower($4)) > 0)
    ORDER BY t.trip_date, t.departure_time, t.trip_id`, [route_id ? id(route_id) : null, day_of_week || null, direction || null, search?.trim() || null]);
  res.json(result.rows);
});
export default router;
