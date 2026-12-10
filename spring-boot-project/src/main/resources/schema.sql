-- PostgreSQL Reference Schema for Airport Runway and Flight Scheduling System
-- Database: airport_scheduler_db

CREATE TABLE IF NOT EXISTS flights (
    id BIGSERIAL PRIMARY KEY,
    flight_number VARCHAR(20) NOT NULL UNIQUE,
    airline VARCHAR(100) NOT NULL,
    source VARCHAR(10) NOT NULL,
    destination VARCHAR(10) NOT NULL,
    flight_type VARCHAR(20) NOT NULL CHECK (flight_type IN ('ARRIVAL', 'DEPARTURE')),
    priority VARCHAR(20) NOT NULL CHECK (priority IN ('EMERGENCY', 'HIGH', 'NORMAL')),
    scheduled_time TIMESTAMP NOT NULL,
    estimated_duration INTEGER NOT NULL DEFAULT 20 CHECK (estimated_duration > 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('WAITING', 'SCHEDULED', 'COMPLETED', 'CANCELLED')),
    insertion_order BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS runways (
    id BIGSERIAL PRIMARY KEY,
    runway_name VARCHAR(50) NOT NULL UNIQUE,
    runway_type VARCHAR(20) NOT NULL CHECK (runway_type IN ('ARRIVAL', 'DEPARTURE', 'MIXED', 'EMERGENCY')),
    status VARCHAR(20) NOT NULL CHECK (status IN ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS flight_schedules (
    id BIGSERIAL PRIMARY KEY,
    flight_id BIGINT NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
    runway_id BIGINT NOT NULL REFERENCES runways(id) ON DELETE CASCADE,
    assigned_time TIMESTAMP NOT NULL,
    estimated_start_time TIMESTAMP NOT NULL,
    estimated_end_time TIMESTAMP NOT NULL,
    scheduling_status VARCHAR(20) NOT NULL CHECK (scheduling_status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT uq_flight_schedule_flight UNIQUE (flight_id)
);

CREATE TABLE IF NOT EXISTS scheduling_history (
    id BIGSERIAL PRIMARY KEY,
    flight_id BIGINT,
    flight_number VARCHAR(20),
    runway_id BIGINT,
    runway_name VARCHAR(50),
    action VARCHAR(50) NOT NULL,
    previous_status VARCHAR(30),
    new_status VARCHAR(30),
    scheduling_status VARCHAR(30) NOT NULL,
    description TEXT NOT NULL,
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_flights_status_priority ON flights(status, priority);
CREATE INDEX IF NOT EXISTS idx_schedules_runway_status ON flight_schedules(runway_id, scheduling_status);
CREATE INDEX IF NOT EXISTS idx_history_timestamp ON scheduling_history(timestamp DESC);
