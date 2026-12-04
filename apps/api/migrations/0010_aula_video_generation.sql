ALTER TABLE organizations ADD COLUMN video_generation_blocked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE classes ADD COLUMN video_generation_blocked BOOLEAN NOT NULL DEFAULT FALSE;
