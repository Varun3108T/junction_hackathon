-- PartMesh MIDC Database Schema
-- Requires PostgreSQL 16+ with PostGIS and pgvector extensions

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;

-- Registered Industrial Facilities (MIDC Hingna, Butibori, MIHAN, etc.)
CREATE TABLE IF NOT EXISTS factories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(150) NOT NULL,
    zone_name VARCHAR(100) NOT NULL,
    contact_email VARCHAR(100) NOT NULL,
    contact_phone VARCHAR(20) NOT NULL,
    -- GEOGRAPHY(Point, 4326) enables accurate meter/km distance queries with ST_DWithin / ST_Distance
    location GEOGRAPHY(Point, 4326) NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Master Inventory Items
CREATE TABLE IF NOT EXISTS inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    factory_id UUID NOT NULL REFERENCES factories(id) ON DELETE CASCADE,
    raw_part_name TEXT NOT NULL,
    normalized_name TEXT NOT NULL,
    normalized_category VARCHAR(100), -- Bearing, Sensor, Valve, Belt, Motor, Seal, etc.
    manufacturer VARCHAR(100),
    part_number VARCHAR(100),
    quantity_available INT NOT NULL DEFAULT 1 CHECK (quantity_available >= 0),
    unit_price_inr NUMERIC(12, 2),
    source_type VARCHAR(20) NOT NULL DEFAULT 'MANUAL'
        CHECK (source_type IN ('PAPER_OCR', 'EXCEL', 'DOCX', 'MANUAL')),
    embedding vector(384), -- all-MiniLM-L6-v2 dense vector
    last_updated TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Emergency Requisitions & P2P Escrow Voucher Transactions
CREATE TABLE IF NOT EXISTS emergency_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_factory_id UUID NOT NULL REFERENCES factories(id),
    supplier_factory_id UUID NOT NULL REFERENCES factories(id),
    item_id UUID NOT NULL REFERENCES inventory_items(id),
    quantity_requested INT NOT NULL DEFAULT 1 CHECK (quantity_requested > 0),
    priority VARCHAR(30) NOT NULL DEFAULT 'CRITICAL_LINE_STOP'
        CHECK (priority IN ('CRITICAL_LINE_STOP', 'URGENT', 'STANDARD')),
    status VARCHAR(30) NOT NULL DEFAULT 'REQUESTED'
        CHECK (status IN ('REQUESTED', 'APPROVED', 'DISPATCHED', 'FULFILLED', 'CANCELLED')),
    settlement_terms VARCHAR(50) NOT NULL DEFAULT 'ESCROW_PAYMENT'
        CHECK (settlement_terms IN ('ESCROW_PAYMENT', 'PART_FOR_PART_REPLACEMENT')),
    voucher_code VARCHAR(50) UNIQUE NOT NULL,
    courier_dispatch_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Spatial, Relational & Vector Indexes
CREATE INDEX IF NOT EXISTS idx_factories_location
    ON factories USING GIST (location);

CREATE INDEX IF NOT EXISTS idx_inventory_factory_id
    ON inventory_items (factory_id);

CREATE INDEX IF NOT EXISTS idx_inventory_category
    ON inventory_items (normalized_category);

CREATE INDEX IF NOT EXISTS idx_inventory_part_number
    ON inventory_items (part_number);

-- HNSW works accurately even on small/incrementally populated tables (no training step needed)
CREATE INDEX IF NOT EXISTS idx_inventory_embedding
    ON inventory_items USING hnsw (embedding vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_requisitions_requester
    ON emergency_requisitions (requester_factory_id);

CREATE INDEX IF NOT EXISTS idx_requisitions_supplier
    ON emergency_requisitions (supplier_factory_id);
