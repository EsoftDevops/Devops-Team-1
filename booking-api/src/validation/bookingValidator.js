// Checks everything the customer sent BEFORE we touch the database.
// Returns { errors: [...], value: {...cleaned data...} }.
// If errors is empty, the request is valid.
const { slotsForDate, studioNow, daysBetween, MAX_DAYS_AHEAD } = require('../utils/schedule');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Sri Lankan numbers: 0771234567 or +94771234567 (spaces and dashes are removed first)
const PHONE_PATTERN = /^(\+94|0)\d{9}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;

function isRealDate(value) {
  if (!DATE_PATTERN.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  // "2026-02-31" becomes March 3rd in JavaScript, so compare it back
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function clean(text) {
  return typeof text === 'string' ? text.trim() : '';
}

function validateBookingRequest(body, { timeZone = 'Asia/Colombo', now = new Date() } = {}) {
  const errors = [];
  const input = body && typeof body === 'object' ? body : {};
  const customer = input.customer && typeof input.customer === 'object' ? input.customer : {};

  // ---- 1. Customer information ----
  const name = clean(customer.name);
  if (!name) errors.push({ field: 'customer.name', message: 'Name is required.' });
  else if (name.length < 2 || name.length > 100) errors.push({ field: 'customer.name', message: 'Name must be 2 to 100 characters.' });

  const email = clean(customer.email).toLowerCase();
  if (!email) errors.push({ field: 'customer.email', message: 'Email is required.' });
  else if (email.length > 150 || !EMAIL_PATTERN.test(email)) errors.push({ field: 'customer.email', message: 'Email address is not valid.' });

  const phone = clean(customer.phone).replace(/[\s-]/g, '');
  if (!phone) errors.push({ field: 'customer.phone', message: 'Phone number is required.' });
  else if (!PHONE_PATTERN.test(phone)) errors.push({ field: 'customer.phone', message: 'Phone must look like 0771234567 or +94771234567.' });

  const notes = clean(input.notes);
  if (notes.length > 300) errors.push({ field: 'notes', message: 'Notes must be 300 characters or fewer.' });

  // ---- 2. Selected service (only the format here; the database check comes later) ----
  const serviceId = Number(input.serviceId);
  if (input.serviceId === undefined || input.serviceId === null || input.serviceId === '') {
    errors.push({ field: 'serviceId', message: 'serviceId is required.' });
  } else if (!Number.isInteger(serviceId) || serviceId <= 0) {
    errors.push({ field: 'serviceId', message: 'serviceId must be a positive whole number.' });
  }

  // ---- 3. Date and time ----
  const date = clean(input.date);
  const time = clean(input.time);
  const today = studioNow(timeZone, now);

  if (!date) errors.push({ field: 'date', message: 'Date is required (YYYY-MM-DD).' });
  else if (!isRealDate(date)) errors.push({ field: 'date', message: 'Date must be a real date in the format YYYY-MM-DD.' });

  if (!time) errors.push({ field: 'time', message: 'Time is required (HH:MM).' });
  else if (!TIME_PATTERN.test(time)) errors.push({ field: 'time', message: 'Time must be in the format HH:MM, e.g. 07:00.' });

  if (isRealDate(date)) {
    const daysAhead = daysBetween(today.date, date);
    const slots = slotsForDate(date);
    if (daysAhead < 0) {
      errors.push({ field: 'date', message: 'Date cannot be in the past.' });
    } else if (daysAhead > MAX_DAYS_AHEAD) {
      errors.push({ field: 'date', message: `Bookings can be made up to ${MAX_DAYS_AHEAD} days ahead.` });
    } else if (slots.length === 0) {
      errors.push({ field: 'date', message: 'The studio is closed on Sundays.' });
    } else if (TIME_PATTERN.test(time)) {
      if (!slots.includes(time)) {
        errors.push({ field: 'time', message: `No class at ${time} on this day. Available times: ${slots.join(', ')}.` });
      } else if (daysAhead === 0 && time <= today.time) {
        errors.push({ field: 'time', message: 'This time has already passed today.' });
      }
    }
  }

  return {
    errors,
    value: { serviceId, date, time, notes: notes || null, customer: { name, email, phone } },
  };
}

module.exports = { validateBookingRequest };
