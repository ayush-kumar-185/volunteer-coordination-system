-- Migration 001: PostGIS Triggers, Backfill, and Performance Indexes
-- Run once against PostgreSQL + PostGIS database.

-- 1. Spatial geom triggers
CREATE OR REPLACE FUNCTION update_needs_geom()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.geom = ST_MakePoint(NEW.longitude, NEW.latitude)::geography;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS needs_geom_trigger ON needs;
CREATE TRIGGER needs_geom_trigger
BEFORE INSERT OR UPDATE OF latitude, longitude
ON needs
FOR EACH ROW
EXECUTE FUNCTION update_needs_geom();

UPDATE needs
SET geom = ST_MakePoint(longitude, latitude)::geography
WHERE geom IS NULL AND latitude IS NOT NULL AND longitude IS NOT NULL;

CREATE OR REPLACE FUNCTION update_volunteers_geom()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.geom = ST_MakePoint(NEW.longitude, NEW.latitude)::geography;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS volunteers_geom_trigger ON volunteers;
CREATE TRIGGER volunteers_geom_trigger
BEFORE INSERT OR UPDATE OF latitude, longitude
ON volunteers
FOR EACH ROW
EXECUTE FUNCTION update_volunteers_geom();

UPDATE volunteers
SET geom = ST_MakePoint(longitude, latitude)::geography
WHERE geom IS NULL AND latitude IS NOT NULL AND longitude IS NOT NULL;

-- 2. Spatial GiST indexes
CREATE INDEX IF NOT EXISTS idx_needs_geom ON needs USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_volunteers_geom ON volunteers USING GIST (geom);

-- 3. Query performance indexes
CREATE INDEX IF NOT EXISTS idx_needs_status_urgency_created
    ON needs (status, urgency_score DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_needs_category_status_created
    ON needs (category, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_needs_assigned_volunteer
    ON needs (assigned_volunteer_id);
CREATE INDEX IF NOT EXISTS idx_volunteers_user_id
    ON volunteers (user_id);
CREATE INDEX IF NOT EXISTS idx_volunteers_available
    ON volunteers (is_available);

