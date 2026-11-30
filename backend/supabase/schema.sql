-- GrievanceRoot AI — Supabase / PostgreSQL Schema
-- Run this script in the Supabase SQL Editor if provisioning tables manually
-- (SQLAlchemy Base.metadata.create_all also creates these automatically on startup).

CREATE TABLE IF NOT EXISTS complaints (
    id SERIAL PRIMARY KEY,
    complaint_code VARCHAR(32) UNIQUE NOT NULL,
    citizen_name VARCHAR(120) NOT NULL DEFAULT 'Anonymous Citizen',
    citizen_hash VARCHAR(64) NOT NULL,
    language VARCHAR(8) NOT NULL DEFAULT 'en',
    category VARCHAR(40) NOT NULL,
    ai_predicted_category VARCHAR(40) NOT NULL,
    ai_confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    ai_explanation TEXT NOT NULL DEFAULT '',
    title VARCHAR(220) NOT NULL,
    description TEXT NOT NULL,
    locality VARCHAR(120) NOT NULL,
    landmark VARCHAR(180) NOT NULL DEFAULT '',
    zone VARCHAR(80) NOT NULL DEFAULT 'Bhopal Municipal Area',
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(32) NOT NULL DEFAULT 'Pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_code ON complaints (complaint_code);
CREATE INDEX IF NOT EXISTS idx_complaints_citizen_hash ON complaints (citizen_hash);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints (category);
CREATE INDEX IF NOT EXISTS idx_complaints_locality ON complaints (locality);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints (status);

CREATE TABLE IF NOT EXISTS complaint_status_logs (
    id SERIAL PRIMARY KEY,
    complaint_id INTEGER NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    status VARCHAR(32) NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    updated_by VARCHAR(80) NOT NULL DEFAULT 'System',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_logs_complaint_id ON complaint_status_logs (complaint_id);
