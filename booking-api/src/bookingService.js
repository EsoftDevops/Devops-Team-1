// The booking "business logic": validate -> check service -> save -> confirm.
// It does not know about HTTP or SQL; routes and repositories handle those.
const { validateBookingRequest } = require('./validation/bookingValidator');
const { generateReference } = require('./utils/reference');

class BookingError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;   // the HTTP status code to send back
    this.details = details; // optional list of field errors
  }
}

function toConfirmation(row) {
  return {
    reference: row.reference,
    status: row.status,
    service: {
      id: row.service_id,
      name: row.service_name,
      level: row.service_level,
      durationMinutes: row.duration_minutes,
      priceLkr: row.price_lkr,
    },
    date: row.booking_date,
    time: row.booking_time,
    customer: { name: row.customer_name, email: row.customer_email, phone: row.customer_phone },
    notes: row.notes,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

function createBookingService({ repository, timeZone = 'Asia/Colombo', clock = () => new Date() }) {
  async function createBooking(body) {
    // Steps 2-4: validate customer details, service id format, date and time
    const { errors, value } = validateBookingRequest(body, { timeZone, now: clock() });
    if (errors.length > 0) throw new BookingError(400, 'Validation failed', errors);

    // Step 3 (continued): the service must exist and be bookable
    const service = await repository.findServiceById(value.serviceId);
    if (!service || !service.is_active) {
      throw new BookingError(404, `Service ${value.serviceId} does not exist or is not available.`);
    }

    // Steps 5-6: generate a reference and save, but only if the class still has space
    const result = await repository.saveBookingIfSpaceAvailable({
      reference: generateReference(),
      serviceId: value.serviceId,
      date: value.date,
      time: value.time,
      customer: value.customer,
      notes: value.notes,
    }, service.capacity);

    if (result.saved === false && result.reason === 'FULL') {
      throw new BookingError(409, `Sorry, ${service.name} at ${value.time} on ${value.date} is fully booked.`);
    }
    if (result.saved === false && result.reason === 'DUPLICATE') {
      throw new BookingError(409, 'You have already booked this class at this time.');
    }

    // Step 7: the confirmation sent back to the customer
    return toConfirmation(result.booking);
  }

  async function getBookingByReference(reference) {
    const row = await repository.findBookingByReference(reference);
    return row ? toConfirmation(row) : null;
  }

  async function listBookings(filters) {
    const rows = await repository.listBookings(filters);
    return rows.map(toConfirmation);
  }

  return { createBooking, getBookingByReference, listBookings };
}

module.exports = { createBookingService, BookingError };
