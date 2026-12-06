import { Router } from 'express';
import { pool, id, fail } from '../db.js';

const router = Router();
router.patch('/routes/:id/toggle', async (req, res) => {
  const { rows } = await pool.query('UPDATE routes SET is_booking_enabled = NOT is_booking_enabled WHERE route_id = $1 RETURNING *', [id(req.params.id)]);
  if (!rows.length) fail(404, 'Route not found.');
  res.json(rows[0]);
});

async function updateTrip(sql, values, res) {
  const { rows } = await pool.query(sql, values);
  if (!rows.length) {
    const trip = await pool.query('SELECT trip_id FROM trips WHERE trip_id = $1', [values[0]]);
    if (!trip.rowCount) fail(404, 'Trip not found.');
    fail(409, 'Only scheduled trips can be edited.');
  }
  res.json(rows[0]);
}
router.patch('/trips/:id/toggle', (req, res) => updateTrip(
  "UPDATE trips SET is_booking_open = NOT is_booking_open WHERE trip_id = $1 AND trip_status = 'SCHEDULED' RETURNING *",
  [id(req.params.id)], res));

function localTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}[T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(value)) fail(400, 'Enter a valid local date and time.');
  const date = new Date(value.slice(0, 10) + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.slice(0, 10) || value.startsWith('0000')) fail(400, 'Enter a valid calendar date.');
  const [time, fraction = ''] = value.replace(' ', 'T').split('.');
  return (time.length === 16 ? time + ':00' : time) + '.' + fraction.padEnd(6, '0');
}
router.patch('/trips/:id/window', (req, res) => {
  const open = localTimestamp(req.body?.booking_open_at);
  const close = localTimestamp(req.body?.booking_close_at);
  if (open >= close) fail(400, 'Closing time must follow opening time.');
  return updateTrip("UPDATE trips SET booking_open_at=$2, booking_close_at=$3 WHERE trip_id=$1 AND trip_status='SCHEDULED' RETURNING *", [id(req.params.id), open, close], res);
});

router.post('/trips/:id/cancel-reassign', async (req, res) => {
  const sourceId = id(req.params.id);
  const targetId = id(req.body?.target_trip_id);
  const reason = req.body?.reason ?? '';
  if (typeof reason !== 'string') fail(400, 'Reason must be text.');
  if (targetId === sourceId) fail(400, 'Choose a different target trip.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Lock in ID order so simultaneous transfers see consistent capacities.
    const { rows } = await client.query('SELECT * FROM trips WHERE trip_id IN ($1,$2) ORDER BY trip_id FOR UPDATE', [sourceId, targetId]);
    if (rows.length !== 2) fail(404, 'Source or target trip not found.');
    const source = rows.find(t => t.trip_id === sourceId);
    const target = rows.find(t => t.trip_id === targetId);
    if ([source, target].some(t => t.trip_status !== 'SCHEDULED')) fail(409, 'Both trips must be scheduled.');
    if (target.remaining_seats < source.booked_seats) fail(409, 'Target trip has too few remaining seats.');
    await client.query("UPDATE trips SET trip_status='CANCELLED', is_booking_open=FALSE, booked_seats=0 WHERE trip_id=$1", [sourceId]);
    await client.query('UPDATE trips SET booked_seats=booked_seats+$2 WHERE trip_id=$1', [targetId, source.booked_seats]);
    const inserted = await client.query(`INSERT INTO trip_reassignments
      (cancelled_trip_id, target_trip_id, reassigned_riders_count, reason)
      VALUES ($1,$2,$3,$4) RETURNING *`, [sourceId, targetId, source.booked_seats, reason.trim() || null]);
    await client.query('COMMIT');
    res.status(201).json(inserted.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

router.get('/reassignments', async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT a.*, sb.bus_number AS source_bus_number, sb.bus_name_bn AS source_bus_name_bn,
      sb.bus_name_en AS source_bus_name_en, sr.route_name_bn AS source_route_name_bn, sr.route_name_en AS source_route_name_en,
      tb.bus_number AS target_bus_number, tb.bus_name_bn AS target_bus_name_bn,
      tb.bus_name_en AS target_bus_name_en, tr.route_name_bn AS target_route_name_bn, tr.route_name_en AS target_route_name_en
    FROM trip_reassignments a
    JOIN trips s ON s.trip_id=a.cancelled_trip_id JOIN buses sb ON sb.bus_id=s.bus_id JOIN routes sr ON sr.route_id=s.route_id
    JOIN trips t ON t.trip_id=a.target_trip_id JOIN buses tb ON tb.bus_id=t.bus_id JOIN routes tr ON tr.route_id=t.route_id
    ORDER BY a.reassigned_at DESC, a.reassignment_id DESC`);
  res.json(rows);
});
export default router;
