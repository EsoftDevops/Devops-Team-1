// Builds the Express app. Kept separate from server.js so tests can use the app
// without starting a real server or a real database.
const express = require('express');
const { createBookingService, BookingError } = require('./bookingService');
const { bookingRoutes } = require('./routes/bookings');
const { adminRoutes } = require('./routes/admin');

function createApp({ repository, adminKey, timeZone, clock }) {
  const app = express();
  const bookingService = createBookingService({ repository, timeZone, clock });

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' })); // reads JSON request bodies into req.body

  // Health check - used by Docker, the pipeline and monitoring
  app.get('/health', async (req, res) => {
    try {
      await repository.ping();
      res.json({ status: 'ok', service: 'booking-api', database: 'connected' });
    } catch (error) {
      res.status(503).json({ status: 'error', service: 'booking-api', database: 'unreachable' });
    }
  });

  app.use('/api/bookings', bookingRoutes(bookingService));
  app.use('/api/admin', adminRoutes(bookingService, adminKey));

  // Unknown address
  app.use((req, res) => res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` }));

  // Error handler - turns problems into clear JSON answers
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof BookingError) {
      return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body is not valid JSON.' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large.' });
    }
    console.error(err); // shows in `docker logs` - never send internal details to the user
    return res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return app;
}

module.exports = { createApp };
