// API tests: send real HTTP requests to the app (Supertest) using the in-memory repository.
const request = require('supertest');
const { createApp } = require('../src/app');
const { createMemoryRepository } = require('./helpers/memoryRepository');

const ADMIN_KEY = 'test-admin-key';
const NOW = new Date('2026-12-07T04:00:00Z'); // Monday 09:30 in Colombo

let repo;
let app;

beforeEach(() => {
  repo = createMemoryRepository();
  app = createApp({ repository: repo, adminKey: ADMIN_KEY, timeZone: 'Asia/Colombo', clock: () => NOW });
});

const booking = (overrides = {}) => ({
  serviceId: 5,
  date: '2026-12-08',
  time: '07:00',
  customer: { name: 'Sandeepya Perera', email: 'sandeepya@example.com', phone: '0771234567' },
  ...overrides,
});

describe('POST /api/bookings', () => {
  test('creates a booking and returns 201 with a confirmation', async () => {
    const res = await request(app).post('/api/bookings').send(booking());
    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Booking confirmed');
    expect(res.body.booking.reference).toMatch(/^BK-[A-Z0-9]{6}$/);
    expect(res.body.booking).toMatchObject({
      status: 'confirmed', date: '2026-12-08', time: '07:00',
      service: { id: 5, name: 'Reformer' },
      customer: { name: 'Sandeepya Perera', email: 'sandeepya@example.com' },
    });
    expect(repo.bookings).toHaveLength(1);
  });

  test('returns 400 with details when fields are invalid', async () => {
    const res = await request(app).post('/api/bookings')
      .send(booking({ customer: { name: '', email: 'x', phone: '1' } }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(res.body.details.length).toBeGreaterThanOrEqual(3);
    expect(repo.bookings).toHaveLength(0); // nothing saved
  });

  test('returns 400 for broken JSON', async () => {
    const res = await request(app).post('/api/bookings')
      .set('Content-Type', 'application/json').send('{"serviceId": 5,');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/not valid JSON/);
  });

  test('returns 404 for a service that does not exist', async () => {
    const res = await request(app).post('/api/bookings').send(booking({ serviceId: 999 }));
    expect(res.status).toBe(404);
  });

  test('returns 404 for an inactive service', async () => {
    const res = await request(app).post('/api/bookings').send(booking({ serviceId: 9 }));
    expect(res.status).toBe(404);
  });

  test('returns 409 when the class is full', async () => {
    // Private session has capacity 1
    const first = await request(app).post('/api/bookings').send(booking({ serviceId: 7 }));
    expect(first.status).toBe(201);
    const second = await request(app).post('/api/bookings').send(booking({
      serviceId: 7, customer: { name: 'Second Person', email: 'second@example.com', phone: '0711111111' },
    }));
    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/fully booked/);
  });

  test('returns 409 when the same person books the same slot twice', async () => {
    await request(app).post('/api/bookings').send(booking());
    const again = await request(app).post('/api/bookings').send(booking());
    expect(again.status).toBe(409);
    expect(again.body.error).toMatch(/already booked/);
  });
});

describe('GET /api/bookings/:reference', () => {
  test('returns the saved booking', async () => {
    const created = await request(app).post('/api/bookings').send(booking());
    const ref = created.body.booking.reference;
    const res = await request(app).get(`/api/bookings/${ref}`);
    expect(res.status).toBe(200);
    expect(res.body.booking.reference).toBe(ref);
  });

  test('returns 404 for an unknown reference', async () => {
    const res = await request(app).get('/api/bookings/BK-ZZZZZZ');
    expect(res.status).toBe(404);
  });

  test('returns 400 for a badly formatted reference', async () => {
    const res = await request(app).get('/api/bookings/hello');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/admin/bookings', () => {
  test('refuses requests without the admin key', async () => {
    const res = await request(app).get('/api/admin/bookings');
    expect(res.status).toBe(401);
  });

  test('refuses a wrong admin key', async () => {
    const res = await request(app).get('/api/admin/bookings').set('x-admin-key', 'wrong');
    expect(res.status).toBe(401);
  });

  test('lists bookings and filters by date', async () => {
    await request(app).post('/api/bookings').send(booking());
    await request(app).post('/api/bookings').send(booking({ date: '2026-12-09' }));
    const all = await request(app).get('/api/admin/bookings').set('x-admin-key', ADMIN_KEY);
    expect(all.status).toBe(200);
    expect(all.body.count).toBe(2);
    const oneDay = await request(app).get('/api/admin/bookings?date=2026-12-09').set('x-admin-key', ADMIN_KEY);
    expect(oneDay.body.count).toBe(1);
    expect(oneDay.body.bookings[0].date).toBe('2026-12-09');
  });

  test('rejects a badly formatted date filter', async () => {
    const res = await request(app).get('/api/admin/bookings?date=tomorrow').set('x-admin-key', ADMIN_KEY);
    expect(res.status).toBe(400);
  });
});

describe('health and unknown routes', () => {
  test('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('GET /health returns 503 when the database is down', async () => {
    const downApp = createApp({ repository: createMemoryRepository({ healthy: false }), adminKey: ADMIN_KEY });
    const res = await request(downApp).get('/health');
    expect(res.status).toBe(503);
  });

  test('unknown address returns 404 JSON', async () => {
    const res = await request(app).get('/api/nothing-here');
    expect(res.status).toBe(404);
  });
});
