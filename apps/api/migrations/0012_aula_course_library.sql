ALTER TABLE aula_courses
    ALTER COLUMN class_id DROP NOT NULL,
    ADD COLUMN library_owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
    ADD COLUMN library_organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    ADD COLUMN source_course_id UUID,
    ADD CONSTRAINT aula_courses_one_location CHECK (
        num_nonnulls(class_id, library_owner_id, library_organization_id) = 1
    ),
    ADD CONSTRAINT aula_courses_publish_in_class CHECK (class_id IS NOT NULL OR NOT published);

CREATE INDEX aula_courses_library_owner_idx ON aula_courses (library_owner_id)
    WHERE library_owner_id IS NOT NULL;
CREATE INDEX aula_courses_library_organization_idx ON aula_courses (library_organization_id)
    WHERE library_organization_id IS NOT NULL;
-- Keep the source identity even after deletion so an independent copy needs no source.
CREATE UNIQUE INDEX aula_courses_copy_destination_idx
    ON aula_courses (source_course_id, class_id, library_owner_id, library_organization_id)
    NULLS NOT DISTINCT WHERE source_course_id IS NOT NULL;
