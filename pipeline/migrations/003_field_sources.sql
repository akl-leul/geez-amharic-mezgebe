-- 003: every piece of text names its own source (owner decision 2026-11-28: "Separate fields").
-- Dillmann (CC BY-NC-SA 4.0) and Kidane Wold Kifle (CC BY-SA 4.0) can't be relicensed together, so the DB is a
-- collection: each field stays under the licence of the source it names. lemmas.license now means the licence of the
-- entry itself (headword, POS, root, gender), i.e. of the source that created the entry.
ALTER TABLE lemmas ADD COLUMN meaning_am_source TEXT REFERENCES sources(id);
ALTER TABLE lemmas ADD COLUMN meaning_en_source TEXT REFERENCES sources(id);
ALTER TABLE forms ADD COLUMN source_id TEXT REFERENCES sources(id);   -- NULL for origin = 'engine'
