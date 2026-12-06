// All SQL for bookings lives here. $1, $2 ... are placeholders: pg fills them in
// safely, which protects us from SQL injection. Never build SQL by joining strings.

const BOOKING_COLUMNS = `
  b.reference, b.status, b.service_id, b.booking_date, b.booking_time,
  b.customer_name, b.customer_email, b.customer_phone, b.notes, b.created_at,
  s.name AS service_name, s.level AS service_level, s.duration_minutes, s.price_lkr`;

function createPgBookingRepository(pool) {
  async function findServiceById(id) {
    const { rows } = await pool.query(
      'SELECT id, name, level, capacity, is_active FROM services WHERE id = $1',
      [id],
    );
    return rows[0] || null;
  }

  // Saves the booking inside a transaction so two people can't take the last place at the same moment.
  async function saveBookingIfSpaceAvailable(booking, capacity) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Lock this service's row: other bookings for the same service wait here until we finish
      await client.query('SELECT id FROM services WHERE id = $1 FOR UPDATE', [booking.serviceId]);

      const duplicate = await client.query(
        `SELECT 1 FROM bookings
          WHERE service_id = $1 AND booking_date = $2 AND booking_time = $3 AND customer_email = $4`,
        [booking.serviceId, booking.date, booking.time, booking.customer.email],
      );
      if (duplicate.rowCount > 0) {
        await client.query('ROLLBACK');
        return { saved: false, reason: 'DUPLICATE' };
      }

      const taken = await client.query(
        `SELECT COUNT(*)::int AS count FROM bookings
          WHERE service_id = $1 AND booking_date = $2 AND booking_time = $3 AND status = 'confirmed'`,
        [booking.serviceId, booking.date, booking.time],
      );
      if (taken.rows[0].count >= capacity) {
        await client.query('ROLLBACK');
        return { saved: false, reason: 'FULL' };
      }

      await client.query(
        `INSERT INTO bookings
           (reference, service_id, booking_date, booking_time, customer_name, customer_email, customer_phone, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [booking.reference, booking.serviceId, booking.date, booking.time,
          booking.customer.name, booking.customer.email, booking.customer.phone, booking.notes],
      );
      const saved = await client.query(
        `SELECT ${BOOKING_COLUMNS} FROM bookings b JOIN services s ON s.id = b.service_id WHERE b.reference = $1`,
        [booking.reference],
      );
      await client.query('COMMIT');
      return { saved: true, booking: saved.rows[0] };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release(); // always give the connection back to the pool
    }
  }

  async function findBookingByReference(reference) {
    const { rows } = await pool.query(
      `SELECT ${BOOKING_COLUMNS} FROM bookings b JOIN services s ON s.id = b.service_id WHERE b.reference = $1`,
      [reference],
    );
    return rows[0] || null;
  }

  async function listBookings({ date } = {}) {
    const where = date ? 'WHERE b.booking_date = $1' : '';
    const params = date ? [date] : [];
    const { rows } = await pool.query(
      `SELECT ${BOOKING_COLUMNS} FROM bookings b JOIN services s ON s.id = b.service_id
        ${where} ORDER BY b.created_at DESC LIMIT 500`,
      params,
    );
    return rows;
  }

  async function ping() {
    await pool.query('SELECT 1');
  }

  return { findServiceById, saveBookingIfSpaceAvailable, findBookingByReference, listBookings, ping };
}

module.exports = { createPgBookingRepository };
