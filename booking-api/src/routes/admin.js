const express = require('express');
const crypto = require('crypto');

// Simple protection for a student project: the admin page sends a secret key in a header.
// (A real system would use proper logins; that is out of scope here.)
function requireAdminKey(adminKey) {
  return (req, res, next) => {
    const given = Buffer.from(String(req.get('x-admin-key') || ''));
    const expected = Buffer.from(String(adminKey || ''));
    const ok = expected.length > 0 && given.length === expected.length && crypto.timingSafeEqual(given, expected);
    if (!ok) return res.status(401).json({ error: 'Admin key missing or wrong.' });
    return next();
  };
}

function adminRoutes(bookingService, adminKey) {
  const router = express.Router();
  router.use(requireAdminKey(adminKey));

  // GET /api/admin/bookings            - all bookings, newest first
  // GET /api/admin/bookings?date=2026-12-15 - only that day
  router.get('/bookings', async (req, res) => {
    const { date } = req.query;
    if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'date must be in the format YYYY-MM-DD.' });
    }
    const bookings = await bookingService.listBookings({ date });
    return res.json({ count: bookings.length, bookings });
  });

  return router;
}

module.exports = { adminRoutes };
