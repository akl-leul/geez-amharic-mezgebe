-- 002: the Ge'ez course (owner decision 2026-11-28: teach the language step by step).
-- Lessons are authored in pipeline/lessons/*.md and loaded by build_db.py.
ALTER TABLE grammar_lessons ADD COLUMN unit INTEGER;          -- 1..10
ALTER TABLE grammar_lessons ADD COLUMN slug TEXT;             -- stable id, e.g. "u01-l1-orders"
ALTER TABLE grammar_lessons ADD COLUMN status TEXT DEFAULT 'draft';   -- 'draft' until a teacher approves
ALTER TABLE grammar_lessons ADD COLUMN exercises_json TEXT;   -- practice spec, generated from real data in the app
CREATE UNIQUE INDEX idx_lessons_slug_level ON grammar_lessons(slug, level);
