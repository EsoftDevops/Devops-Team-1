-- ============================================================
-- Book a Service API - database tables
-- Runs automatically the first time the PostgreSQL container starts.
-- ============================================================

-- The "services" table belongs to the Service API member.
-- This copy (with sample data) lets the Booking API run on its own
-- until the Service API's real table is ready. Agree the column names
-- with the Service API member and keep them identical.
CREATE TABLE IF NOT EXISTS services (
    id               SERIAL PRIMARY KEY,
    name             VARCHAR(100) NOT NULL,
    category         VARCHAR(50)  NOT NULL,
    level            VARCHAR(30)  NOT NULL,
    duration_minutes INTEGER      NOT NULL,
    price_lkr        INTEGER      NOT NULL,
    capacity         INTEGER      NOT NULL CHECK (capacity > 0),
    is_active        BOOLEAN      NOT NULL DEFAULT TRUE
);

-- The "bookings" table belongs to this API (Member 04).
CREATE TABLE IF NOT EXISTS bookings (
    id             SERIAL PRIMARY KEY,
    reference      VARCHAR(12)  NOT NULL UNIQUE,
    service_id     INTEGER      NOT NULL REFERENCES services(id),
    booking_date   DATE         NOT NULL,
    booking_time   CHAR(5)      NOT NULL,          -- "HH:MM", e.g. "07:00"
    customer_name  VARCHAR(100) NOT NULL,
    customer_email VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(20)  NOT NULL,
    notes          VARCHAR(300),
    status         VARCHAR(20)  NOT NULL DEFAULT 'confirmed',
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    -- the same person cannot book the same class twice in one slot
    CONSTRAINT bookings_unique_customer_slot
        UNIQUE (service_id, booking_date, booking_time, customer_email)
);

-- Makes "how many people are already in this slot?" fast
CREATE INDEX IF NOT EXISTS idx_bookings_slot
    ON bookings (service_id, booking_date, booking_time);

-- Sample services (only inserted if the table is empty)
INSERT INTO services (name, category, level, duration_minutes, price_lkr, capacity)
SELECT * FROM (VALUES
    ('Mat & Chair',              'Mat and Chair', 'Beginner',     50, 3500, 10),
    ('Mat & Chair',              'Mat and Chair', 'Intermediate', 50, 3500, 10),
    ('Mat Sculpt',               'Mat and Chair', 'All levels',   45, 3000, 12),
    ('Loaded Cardio',            'Cardio',        'All levels',   45, 3000, 12),
    ('Reformer',                 'Reformer',      'Beginner',     50, 5500,  6),
    ('Reformer',                 'Reformer',      'Intermediate', 50, 5500,  6),
    ('Reformer Private Session', 'Reformer',      '1-to-1',       55, 8500,  1)
) AS sample(name, category, level, duration_minutes, price_lkr, capacity)
WHERE NOT EXISTS (SELECT 1 FROM services);
