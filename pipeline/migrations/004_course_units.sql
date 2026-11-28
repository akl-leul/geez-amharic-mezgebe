-- 004: the course grows past 100 units (owner request 2026-11-28), so unit and part names live in the DB
-- (from pipeline/lessons/units.json) instead of the app's UI strings.
CREATE TABLE course_parts (part INTEGER PRIMARY KEY, title_am TEXT NOT NULL, title_en TEXT NOT NULL);
CREATE TABLE course_units (
  unit INTEGER PRIMARY KEY, part INTEGER NOT NULL REFERENCES course_parts(part),
  title_am TEXT NOT NULL, title_en TEXT NOT NULL
);
-- Short teaching meanings (pipeline/curated/glosses.tsv) name their source like the other meaning fields (003).
ALTER TABLE lemmas ADD COLUMN kid_meaning_source TEXT REFERENCES sources(id);
