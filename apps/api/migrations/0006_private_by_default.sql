-- Class galleries: nothing is shared with classmates until the student
-- publishes it. Also hides media that 0005 made visible retroactively
-- (uploads, Layer exports, assignment submissions).

ALTER TABLE users ALTER COLUMN gallery_public SET DEFAULT false;
ALTER TABLE media ALTER COLUMN is_public SET DEFAULT false;

UPDATE users SET gallery_public = false;
UPDATE media SET is_public = false;
