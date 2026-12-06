# Book a Service API (Member 04)

The backend API for CoreFlow Studio, our simplified fitness-class booking system modelled on Nufloe's user journey.
It receives booking requests, validates them, saves them in PostgreSQL, creates a booking reference and returns a confirmation.

## What it does

| # | Requirement | Where in the code |
|---|---|---|
| 1 | Receive a booking request | `POST /api/bookings` in `src/routes/bookings.js` |
| 2 | Validate customer information | `src/validation/bookingValidator.js` (name, email, phone) |
| 3 | Validate the selected service | Validator (format) + `bookingService.js` (exists and active) |
| 4 | Validate date and time | Validator: real date, not past, not Sunday, max 30 days ahead, a real class time |
| 5 | Save the booking | `src/repositories/pgBookingRepository.js` (transaction, capacity check) |
| 6 | Generate a booking reference | `src/utils/reference.js` (e.g. `BK-7F3K9Q`) |
| 7 | Return a confirmation | `201 Created` with the full booking; `GET /api/bookings/:reference` |
| 8 | Admin view of bookings | `GET /api/admin/bookings` in `src/routes/admin.js` (needs `x-admin-key`) |

## Run it on your laptop

You need Node.js (LTS) and Docker Desktop.

```bash
cd booking-api
npm install                  # download the packages
npm test                     # run the 35 automated tests (no database needed)

docker compose up --build    # start PostgreSQL + the API in containers
# open http://localhost:3002/health  ->  {"status":"ok",...}
docker compose down          # stop (add -v to also delete the saved bookings)
```

Running the API with Node instead of Docker (database still in Docker):

```bash
docker compose up -d db
cp .env.example .env         # then edit .env if needed
npm run dev                  # restarts automatically when you save a file
```

## Endpoints

| Method | Address | Success | Errors |
|---|---|---|---|
| GET | `/health` | 200 `{"status":"ok"}` | 503 if the database is unreachable |
| POST | `/api/bookings` | 201 booking confirmation | 400 invalid fields, 404 unknown service, 409 class full or already booked |
| GET | `/api/bookings/:reference` | 200 booking | 400 bad reference format, 404 not found |
| GET | `/api/admin/bookings?date=YYYY-MM-DD` | 200 `{count, bookings}` | 401 no or wrong `x-admin-key` |

### Example request

```json
POST /api/bookings
{
  "serviceId": 5,
  "date": "2026-12-15",
  "time": "07:00",
  "customer": { "name": "Sandeepya Perera", "email": "sandeepya@example.com", "phone": "0771234567" },
  "notes": "First class"
}
```

### Example response (201 Created)

```json
{
  "message": "Booking confirmed",
  "booking": {
    "reference": "BK-WY8DFT",
    "status": "confirmed",
    "service": { "id": 5, "name": "Reformer", "level": "Beginner", "durationMinutes": 50, "priceLkr": 5500 },
    "date": "2026-12-15",
    "time": "07:00",
    "customer": { "name": "Sandeepya Perera", "email": "sandeepya@example.com", "phone": "0771234567" },
    "notes": "First class",
    "createdAt": "2026-12-06T09:18:55.173Z"
  }
}
```

### Example error (400 Bad Request)

```json
{
  "error": "Validation failed",
  "details": [
    { "field": "customer.email", "message": "Email address is not valid." },
    { "field": "date", "message": "The studio is closed on Sundays." }
  ]
}
```

## Booking rules (mock availability)

- Classes run Monday to Friday at 07:00, 09:00, 17:30 and 18:45, and Saturday at 07:00 and 09:00. Sunday is closed.
- Bookings can be made from today up to 30 days ahead; times already passed today are refused.
- A class can't take more bookings than its `capacity` (from the `services` table).
- The same email can't book the same class at the same time twice.
- Saving happens inside a database transaction that locks the service row, so two people can't take the last place at once.

## Files

```
booking-api/
├── src/
│   ├── server.js                       starts the API and connects to PostgreSQL
│   ├── app.js                          Express app, routes, error handling
│   ├── config.js                       reads environment variables
│   ├── db.js                           PostgreSQL connection pool
│   ├── bookingService.js               booking logic: validate → check service → save → confirm
│   ├── routes/bookings.js              POST /api/bookings, GET /api/bookings/:reference
│   ├── routes/admin.js                 GET /api/admin/bookings
│   ├── validation/bookingValidator.js  all input checks
│   ├── repositories/pgBookingRepository.js  all SQL
│   └── utils/ (schedule.js, reference.js)
├── db/init.sql                         tables + sample services
├── tests/                              Jest + Supertest tests and an in-memory fake database
├── postman/booking-api.postman_collection.json
├── requests.http                       the same requests for VS Code REST Client
├── Dockerfile, .dockerignore, docker-compose.yml
└── .env.example
.github/workflows/booking-api.yml       CI: tests, audit, Docker build, health + smoke test
```

## How it connects to the other members' work

- **Service API**: owns the `services` table. This API only *reads* `services` (id, name, level, duration_minutes, price_lkr, capacity, is_active). `db/init.sql` contains a temporary copy with sample data. Agree the column names with the Service API member.
- **Booking frontend**: sends the JSON above to `POST /api/bookings`, shows the `reference` on the confirmation page, and calls `GET /api/bookings/:reference` if the page is reloaded. Error messages in `details` can be shown next to each form field.
- **Admin view**: calls `GET /api/admin/bookings` with the `x-admin-key` header.
- **Integration lead**: adds the `booking-api` service to the group's main `docker-compose.yml` and routes `/api/bookings` and `/api/admin` to it (for example through Nginx).
