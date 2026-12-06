const express = require('express');
const { isValidReference } = require('../utils/reference');

function bookingRoutes(bookingService) {
  const router = express.Router();

  // POST /api/bookings - receive a booking request, validate it, save it, confirm it
  router.post('/', async (req, res) => {
    const booking = await bookingService.createBooking(req.body);
    res.status(201).json({ message: 'Booking confirmed', booking });
  });

  // GET /api/bookings/BK-7F3K9Q - one booking, for the confirmation page
  router.get('/:reference', async (req, res) => {
    const reference = req.params.reference.toUpperCase();
    if (!isValidReference(reference)) {
      return res.status(400).json({ error: 'Reference must look like BK-7F3K9Q.' });
    }
    const booking = await bookingService.getBookingByReference(reference);
    if (!booking) return res.status(404).json({ error: `No booking found with reference ${reference}.` });
    return res.json({ booking });
  });

  return router;
}

module.exports = { bookingRoutes };
