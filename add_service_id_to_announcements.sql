ALTER TABLE announcements ADD COLUMN IF NOT EXISTS service_id INTEGER REFERENCES auxiliary_services(id);
