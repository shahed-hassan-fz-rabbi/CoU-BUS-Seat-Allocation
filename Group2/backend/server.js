import express from 'express';
import cors from 'cors';
import rider from './routes/riderTrips.js';
import admin from './routes/adminTrips.js';

const app = express();
app.use(cors({ origin: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/ }));
app.use(express.json());
app.use('/api', rider, admin);
app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err.message);
  res.status(status).json({ error: status < 500 ? err.message : 'Database request failed. Check the PostgreSQL connection and seed data.' });
});
app.listen(5000, 'localhost', () => console.log('Bus API running at http://localhost:5000'));
