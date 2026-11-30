-- ============================================================================
-- CoU Bus Seat Allocation System - Group 2 (Bus, Route & Trip Management)
-- Module 02: Core Foundation (PostgreSQL Schema + Dummy Seed Data)
-- ============================================================================

-- Drop existing tables if re-running locally
DROP TABLE IF EXISTS trip_reassignments CASCADE;
DROP TABLE IF EXISTS trips CASCADE;
DROP TABLE IF EXISTS routes CASCADE;
DROP TABLE IF EXISTS buses CASCADE;

-- 1. BUSES TABLE (Fleet records + SeatMap reference for Group 3)
CREATE TABLE buses (
    bus_id SERIAL PRIMARY KEY,
    bus_number VARCHAR(20) UNIQUE NOT NULL,        -- e.g., 'CoU-B01'
    bus_name_bn VARCHAR(100) NOT NULL,             -- Bengali name (NFR-5-01)
    bus_name_en VARCHAR(100) NOT NULL,
    total_seats INT NOT NULL CHECK (total_seats > 0),
    has_active_seatmap BOOLEAN DEFAULT TRUE,       -- Group 3 SeatMap verification
    status VARCHAR(20) DEFAULT 'ACTIVE'            -- ACTIVE, MAINTENANCE
);

-- 2. ROUTES TABLE (Campus <-> City routes with route-level toggle FR-G2-02)
CREATE TABLE routes (
    route_id SERIAL PRIMARY KEY,
    route_code VARCHAR(20) UNIQUE NOT NULL,        -- e.g., 'R-KANDIRPAR'
    route_name_bn VARCHAR(120) NOT NULL,           -- e.g., 'ক্যাম্পাস ↔ কান্দিরপাড়'
    route_name_en VARCHAR(120) NOT NULL,
    is_booking_enabled BOOLEAN DEFAULT TRUE        -- FR-G2-02: Route-level toggle
);

-- 3. TRIPS TABLE (Core schedule + booking controls FR-G2-01 to FR-G2-09)
CREATE TABLE trips (
    trip_id SERIAL PRIMARY KEY,
    bus_id INT NOT NULL REFERENCES buses(bus_id) ON DELETE CASCADE,
    route_id INT NOT NULL REFERENCES routes(route_id) ON DELETE CASCADE,
    trip_date DATE NOT NULL DEFAULT CURRENT_DATE,
    day_of_week VARCHAR(15) NOT NULL,              -- FR-G2-09: Filter by day
    direction VARCHAR(20) NOT NULL CHECK (direction IN ('TO_CAMPUS', 'FROM_CAMPUS')),
    departure_time TIME NOT NULL,                  -- FR-G2-09: Filter by time
    
    -- FR-G2-01 & FR-G2-02: Booking controls
    is_booking_open BOOLEAN DEFAULT TRUE,
    trip_status VARCHAR(20) DEFAULT 'SCHEDULED' CHECK (trip_status IN ('SCHEDULED', 'CANCELLED', 'COMPLETED')),
    
    -- FR-G2-03 & FR-G2-04: Booking window cutoffs
    booking_open_at TIMESTAMP NOT NULL,
    booking_close_at TIMESTAMP NOT NULL,
    
    -- FR-G2-07: Live seat counters
    total_seats INT NOT NULL,
    booked_seats INT DEFAULT 0 CHECK (booked_seats >= 0),
    remaining_seats INT GENERATED ALWAYS AS (total_seats - booked_seats) STORED
);

-- 4. TRIP REASSIGNMENTS TABLE (FR-G2-05 & FR-G2-06: Cancel & Reassign log)
CREATE TABLE trip_reassignments (
    reassignment_id SERIAL PRIMARY KEY,
    cancelled_trip_id INT NOT NULL REFERENCES trips(trip_id),
    target_trip_id INT NOT NULL REFERENCES trips(trip_id),
    reassigned_riders_count INT NOT NULL,
    reason TEXT,
    reassigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- DUMMY SEED DATA (Ready for Tomorrow's Demo)
-- ============================================================================

INSERT INTO buses (bus_number, bus_name_bn, bus_name_en, total_seats, has_active_seatmap, status) VALUES
('CoU-B01', 'লালমাই এক্সপ্রেস', 'Lalmai Express', 40, TRUE, 'ACTIVE'),
('CoU-B02', 'ময়নামতি এক্সপ্রেস', 'Mainamati Express', 40, TRUE, 'ACTIVE'),
('CoU-B03', 'গোমতী এক্সপ্রেস', 'Gomti Express', 36, TRUE, 'ACTIVE'),
('CoU-B04', 'শালবন এক্সপ্রেস', 'Shalban Express', 40, FALSE, 'MAINTENANCE'); -- Shows SeatMap guard

INSERT INTO routes (route_code, route_name_bn, route_name_en, is_booking_enabled) VALUES
('R-01', 'ক্যাম্পাস ↔ কান্দিরপাড় (ভায়া টমছম ব্রিজ)', 'Campus <-> Kandirpar (via Tomtom Bridge)', TRUE),
('R-02', 'ক্যাম্পাস ↔ শাসনগাছা (ভায়া পদুয়ার বাজার)', 'Campus <-> Shashongacha (via Paduar Bazar)', TRUE),
('R-03', 'ক্যাম্পাস ↔ চকবাজার', 'Campus <-> Chawkbazar', FALSE); -- Route toggle OFF example

INSERT INTO trips (
    bus_id, route_id, trip_date, day_of_week, direction, departure_time,
    is_booking_open, trip_status, booking_open_at, booking_close_at,
    total_seats, booked_seats
) VALUES
-- 1. Open Trip (Ready for booking)
(1, 1, CURRENT_DATE, 'Sunday', 'TO_CAMPUS', '08:00:00',
 TRUE, 'SCHEDULED', CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP + INTERVAL '4 hours',
 40, 28),

-- 2. Open Trip (Return from campus)
(2, 2, CURRENT_DATE, 'Sunday', 'FROM_CAMPUS', '16:30:00',
 TRUE, 'SCHEDULED', CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP + INTERVAL '6 hours',
 40, 15),

-- 3. Closed Trip (Cutoff passed)
(3, 1, CURRENT_DATE, 'Sunday', 'TO_CAMPUS', '09:00:00',
 FALSE, 'SCHEDULED', CURRENT_TIMESTAMP - INTERVAL '5 hours', CURRENT_TIMESTAMP - INTERVAL '30 minutes',
 36, 36),

-- 4. Cancelled Trip (Demonstrates FR-G2-05/06)
(1, 2, CURRENT_DATE, 'Sunday', 'TO_CAMPUS', '10:00:00',
 FALSE, 'CANCELLED', CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour',
 40, 0);

-- Sample Reassignment Record (Moved 12 riders from Cancelled Trip #4 to Trip #1)
INSERT INTO trip_reassignments (cancelled_trip_id, target_trip_id, reassigned_riders_count, reason) VALUES
(4, 1, 12, 'Bus mechanical check; riders shifted to 08:00 AM Lalmai Express');