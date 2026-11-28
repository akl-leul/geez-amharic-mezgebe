-- Mezgebe SQLite content schema. LOCKED; schema_version 4 (v1 approved 2026-11-28; 002 the course; 003 a source per meaning field; 004 course units).
-- Changes from here on go in pipeline/migrations/NNN_*.sql and bump SCHEMA_VERSION in build_db.py; the app checks it.
-- Differences from the brief's draft are marked  -- [+] and explained in docs/SCHEMA.md.

PRAGMA foreign_keys = ON;

CREATE TABLE db_meta (key TEXT PRIMARY KEY, value TEXT);                       -- [+] version, build date

CREATE TABLE sources (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT, license TEXT NOT NULL, fetched_at TEXT,
  attribution TEXT                     -- [+] credit line the app must show (required by CC BY licences)
);

CREATE TABLE roots (
  id INTEGER PRIMARY KEY,
  root_key TEXT NOT NULL UNIQUE,       -- [+] source's id for the root heading (e.g. Dillmann entry id); homograph roots differ
  headword_gez TEXT,                   -- [+] root heading as printed (ቀደሰ)
  lemma_id INTEGER,                    -- [+] the lemma that IS the root heading
  root_letters TEXT,                   -- radicals (ቅ-ድ-ስ): NULL until the Phase 2 engine fills them
  meaning_am TEXT, meaning_en TEXT
);

CREATE TABLE lemmas (
  id INTEGER PRIMARY KEY,
  root_id INTEGER REFERENCES roots(id),
  headword_gez TEXT NOT NULL,          -- original spelling, NFC
  translit TEXT,
  pos TEXT, verb_type TEXT, gender TEXT, number TEXT,
  meaning_am TEXT, meaning_en TEXT, kid_meaning_am TEXT,
  image_key TEXT, frequency INTEGER DEFAULT 0,
  source_ids TEXT,                     -- JSON array, denormalised copy of lemma_sources
  license TEXT,                        -- licence of the entry itself (the source that created it); meanings: see *_source
  search_gez TEXT,                     -- [+] homophone-folded key
  confidence REAL,                     -- [+] min confidence across merged records
  pos_detail TEXT,                     -- [+] proper / agent / action / infinitive / suffix / ...
  homograph TEXT,                      -- [+] homograph number as printed (I, II, ...)
  xref_gez TEXT,                       -- [+] "i.q. X" / "var. pro X": the form this entry points to
  meaning_am_source TEXT REFERENCES sources(id),   -- [+] 003: whose text meaning_am is (its licence applies)
  meaning_en_source TEXT REFERENCES sources(id),   -- [+] 003
  kid_meaning_source TEXT REFERENCES sources(id)   -- [+] 004: source of kid_meaning_am (course glosses)
);
CREATE INDEX idx_lemmas_headword ON lemmas(headword_gez);
CREATE INDEX idx_lemmas_root ON lemmas(root_id);
CREATE INDEX idx_lemmas_search ON lemmas(search_gez);

CREATE TABLE lemma_sources (                                                    -- [+] provenance per entry
  lemma_id INTEGER NOT NULL REFERENCES lemmas(id), source_id TEXT NOT NULL REFERENCES sources(id),
  ref TEXT, PRIMARY KEY (lemma_id, source_id, ref)
);

CREATE TABLE forms (
  id INTEGER PRIMARY KEY, lemma_id INTEGER NOT NULL REFERENCES lemmas(id),
  form_gez TEXT NOT NULL, translit TEXT, tense TEXT, person TEXT, number TEXT, gender TEXT,
  suffix TEXT, description_am TEXT,
  search_gez TEXT,                                                              -- [+]
  origin TEXT DEFAULT 'source',                                                 -- [+] 'source' | 'engine'
  source_id TEXT REFERENCES sources(id)                                         -- [+] 003: NULL for engine forms
);
CREATE INDEX idx_forms_lemma ON forms(lemma_id);
CREATE INDEX idx_forms_search ON forms(search_gez);

CREATE TABLE senses (
  id INTEGER PRIMARY KEY, lemma_id INTEGER NOT NULL REFERENCES lemmas(id),
  "order" INTEGER NOT NULL, definition_am TEXT, definition_en TEXT, register TEXT,
  source_id TEXT REFERENCES sources(id),                                        -- [+]
  sense_n TEXT,                                                                 -- [+] source's numbering, e.g. "2" or "1.a"
  definition_la TEXT,                                                           -- [+] Dillmann's Latin glosses
  note_la TEXT,                                                                 -- [+] full Latin text of the sense
  citations_json TEXT,                                                          -- [+] ["Ps. 68,27", ...]
  phrases_gez_json TEXT                                                         -- [+] Ge'ez phrases quoted in the sense
);
CREATE INDEX idx_senses_lemma ON senses(lemma_id);

CREATE TABLE sentences (
  id INTEGER PRIMARY KEY, text_gez TEXT NOT NULL, text_am TEXT, text_en TEXT,
  book TEXT, chapter INTEGER, verse INTEGER,
  source_id TEXT REFERENCES sources(id), license TEXT, level TEXT,
  search_gez TEXT,                                                              -- [+]
  versification TEXT,                  -- [+] e.g. 'LXX-Rahlfs' (Ethiopic Psalter) vs 'Hebrew' (1886/1962 Amharic)
  kind TEXT                            -- [+] 'verse' | 'superscription' (psalm title, stored as verse 0)
);
CREATE INDEX idx_sentences_ref ON sentences(book, chapter, verse);

-- [+] One verse under several numbering schemes (e.g. Rahlfs 3:2 = Ludolf 3:1). Dictionary citations are resolved
-- through the scheme the dictionary used. A verse can carry several refs in one scheme when divisions differ.
CREATE TABLE sentence_refs (
  sentence_id INTEGER NOT NULL REFERENCES sentences(id),
  scheme TEXT NOT NULL, book TEXT NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL,
  PRIMARY KEY (scheme, book, chapter, verse, sentence_id)
);

-- [+] A translation from a different source than the verse text (e.g. Flad's Amharic for HaCohen's Ge'ez).
-- One translation can cover several verses when the two traditions divide verses differently.
-- sentences.text_am is filled only where one translation covers exactly one verse.
CREATE TABLE translations (
  id INTEGER PRIMARY KEY, lang TEXT NOT NULL, text TEXT NOT NULL,
  source_id TEXT REFERENCES sources(id), license TEXT, ref TEXT,
  scheme TEXT, book TEXT, chapter INTEGER, verse INTEGER,      -- the translation's own numbering
  confidence REAL, search_key TEXT,
  reviewed INTEGER DEFAULT 0           -- 1 = a person checked it (corrections.csv); OCR text is 0 until then
);
CREATE TABLE translation_targets (
  translation_id INTEGER NOT NULL REFERENCES translations(id),
  sentence_id INTEGER NOT NULL REFERENCES sentences(id),
  PRIMARY KEY (translation_id, sentence_id)
);
CREATE INDEX idx_tt_sentence ON translation_targets(sentence_id);

CREATE TABLE sentence_tokens (
  sentence_id INTEGER NOT NULL REFERENCES sentences(id), position INTEGER NOT NULL,
  token_gez TEXT NOT NULL, lemma_id INTEGER REFERENCES lemmas(id), form_id INTEGER REFERENCES forms(id),
  aligned_am TEXT, align_confidence REAL,                                       -- [+] confidence
  PRIMARY KEY (sentence_id, position)
);
CREATE INDEX idx_tokens_lemma ON sentence_tokens(lemma_id);

CREATE TABLE examples (
  lemma_id INTEGER NOT NULL REFERENCES lemmas(id), sentence_id INTEGER NOT NULL REFERENCES sentences(id),
  basis TEXT,                          -- [+] 'token-match' | 'citation' (the dictionary cites this verse)
  verified INTEGER DEFAULT 0,          -- [+] 1 = a phrase the dictionary quotes was found in the verse text
  sense_id INTEGER REFERENCES senses(id),                                       -- [+] which sense cites it
  PRIMARY KEY (lemma_id, sentence_id)
);

CREATE TABLE grammar_lessons (
  id INTEGER PRIMARY KEY, "order" INTEGER, title_am TEXT, title_en TEXT,
  body_md_am TEXT, body_md_en TEXT, level TEXT,          -- level: 'simple' (ቀላል) | 'detailed' (ዝርዝር)
  unit INTEGER, slug TEXT, status TEXT DEFAULT 'draft',  -- [migration 002] course unit, stable id, draft/approved
  exercises_json TEXT                                    -- [migration 002] practice spec
);

-- [+] 004: course outline (pipeline/lessons/units.json)
CREATE TABLE course_parts (part INTEGER PRIMARY KEY, title_am TEXT NOT NULL, title_en TEXT NOT NULL);
CREATE TABLE course_units (
  unit INTEGER PRIMARY KEY, part INTEGER NOT NULL REFERENCES course_parts(part),
  title_am TEXT NOT NULL, title_en TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_lessons_slug_level ON grammar_lessons(slug, level);
CREATE TABLE grammar_tables (
  id INTEGER PRIMARY KEY, lesson_id INTEGER REFERENCES grammar_lessons(id), table_json TEXT
);
CREATE TABLE quiz_items (
  id INTEGER PRIMARY KEY, type TEXT, prompt TEXT, answer TEXT, distractors_json TEXT,
  lemma_id INTEGER REFERENCES lemmas(id), lesson_id INTEGER REFERENCES grammar_lessons(id), level TEXT
);

-- Full-text search. Ethiopic columns hold homophone-folded keys; lat holds the ASCII translit key.
-- rowid = lemmas.id / sentences.id
CREATE VIRTUAL TABLE lemma_fts USING fts5(gez, am, en, lat, tokenize = "unicode61 remove_diacritics 2", prefix = '1 2 3');
CREATE VIRTUAL TABLE sentence_fts USING fts5(gez, am, en, tokenize = "unicode61 remove_diacritics 2", prefix = '2 3');
