// Unit tests: check the validation rules on their own.
const { validateBookingRequest } = require('../src/validation/bookingValidator');

// Pretend "now" is Monday 7 December 2026, 09:30 in Colombo (04:00 UTC)
const NOW = new Date('2026-12-07T04:00:00Z');
const check = (body) => validateBookingRequest(body, { timeZone: 'Asia/Colombo', now: NOW });

const valid = () => ({
  serviceId: 5,
  date: '2026-12-08', // Tuesday
  time: '07:00',
  customer: { name: 'Sandeepya Perera', email: 'Sandeepya@Example.com', phone: '077 123 4567' },
});

const fields = (result) => result.errors.map((e) => e.field);

describe('validateBookingRequest', () => {
  test('accepts a correct booking and cleans the values', () => {
    const result = check(valid());
    expect(result.errors).toEqual([]);
    expect(result.value.customer.email).toBe('sandeepya@example.com');
    expect(result.value.customer.phone).toBe('0771234567');
  });

  test('rejects an empty body with one error per missing field', () => {
    expect(fields(check({}))).toEqual(
      expect.arrayContaining(['customer.name', 'customer.email', 'customer.phone', 'serviceId', 'date', 'time']),
    );
  });

  test.each([
    ['customer.name', { name: 'A' }],
    ['customer.email', { email: 'not-an-email' }],
    ['customer.phone', { phone: '12345' }],
  ])('rejects bad %s', (field, change) => {
    const body = valid();
    body.customer = { ...body.customer, ...change };
    expect(fields(check(body))).toContain(field);
  });

  test('accepts an international Sri Lankan number', () => {
    const body = valid();
    body.customer.phone = '+94771234567';
    expect(check(body).errors).toEqual([]);
  });

  test.each([['abc'], [-3], [2.5]])('rejects serviceId %p', (serviceId) => {
    expect(fields(check({ ...valid(), serviceId }))).toContain('serviceId');
  });

  test.each([
    ['a date that does not exist', { date: '2026-02-31' }, 'date'],
    ['a past date', { date: '2026-12-01' }, 'date'],
    ['a Sunday', { date: '2026-12-13' }, 'date'],
    ['more than 30 days ahead', { date: '2027-02-01' }, 'date'],
    ['a badly formatted time', { time: '7am' }, 'time'],
    ['a time with no class', { time: '12:00' }, 'time'],
    ['a weekday-only time on Saturday', { date: '2026-12-12', time: '17:30' }, 'time'],
    ['a time already passed today', { date: '2026-12-07', time: '09:00' }, 'time'],
  ])('rejects %s', (label, change, field) => {
    expect(fields(check({ ...valid(), ...change }))).toContain(field);
  });

  test('accepts a later time today', () => {
    expect(check({ ...valid(), date: '2026-12-07', time: '17:30' }).errors).toEqual([]);
  });
});
