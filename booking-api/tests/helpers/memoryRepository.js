// A fake repository that keeps data in memory instead of PostgreSQL.
// It behaves like the real one, so tests run in milliseconds with no database.
const SAMPLE_SERVICES = [
  { id: 1, name: 'Mat & Chair', level: 'Beginner', duration_minutes: 50, price_lkr: 3500, capacity: 10, is_active: true },
  { id: 5, name: 'Reformer', level: 'Beginner', duration_minutes: 50, price_lkr: 5500, capacity: 6, is_active: true },
  { id: 7, name: 'Reformer Private Session', level: '1-to-1', duration_minutes: 55, price_lkr: 8500, capacity: 1, is_active: true },
  { id: 9, name: 'Old Class', level: 'All levels', duration_minutes: 45, price_lkr: 3000, capacity: 10, is_active: false },
];

function createMemoryRepository({ healthy = true } = {}) {
  const services = SAMPLE_SERVICES.map((s) => ({ ...s }));
  const bookings = [];

  const withService = (b) => {
    const s = services.find((x) => x.id === b.service_id);
    return { ...b, service_name: s.name, service_level: s.level, duration_minutes: s.duration_minutes, price_lkr: s.price_lkr };
  };

  return {
    bookings,
    async findServiceById(id) { return services.find((s) => s.id === id) || null; },
    async saveBookingIfSpaceAvailable(booking, capacity) {
      const sameSlot = bookings.filter((b) => b.service_id === booking.serviceId
        && b.booking_date === booking.date && b.booking_time === booking.time);
      if (sameSlot.some((b) => b.customer_email === booking.customer.email)) return { saved: false, reason: 'DUPLICATE' };
      if (sameSlot.length >= capacity) return { saved: false, reason: 'FULL' };
      const row = {
        reference: booking.reference, status: 'confirmed', service_id: booking.serviceId,
        booking_date: booking.date, booking_time: booking.time,
        customer_name: booking.customer.name, customer_email: booking.customer.email,
        customer_phone: booking.customer.phone, notes: booking.notes,
        created_at: new Date(Date.UTC(2026, 11, 7, 4, 0, bookings.length)),
      };
      bookings.push(row);
      return { saved: true, booking: withService(row) };
    },
    async findBookingByReference(reference) {
      const row = bookings.find((b) => b.reference === reference);
      return row ? withService(row) : null;
    },
    async listBookings({ date } = {}) {
      return bookings.filter((b) => !date || b.booking_date === date)
        .sort((a, b) => b.created_at - a.created_at).map(withService);
    },
    async ping() { if (!healthy) throw new Error('database down'); },
  };
}

module.exports = { createMemoryRepository };
