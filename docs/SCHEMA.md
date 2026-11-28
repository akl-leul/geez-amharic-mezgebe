# Schema & Conventions

> **Status: LOCKED, schema_version 1** (approved 2026-11-28). The SQL lives in [`pipeline/schema.sql`](../pipeline/schema.sql). Changes go through [`pipeline/migrations/`](../pipeline/migrations/README.md). The app reads `db_meta.schema_version`.

## Changes from the brief's draft (marked `-- [+]` in schema.sql)

| Change | Why |
|---|---|
| `db_meta(key, value)` | DB version and build date, needed for content updates in Phase 7 |
| `lemma_sources(lemma_id, source_id, ref)` | Per-entry provenance (page / URL / lemma id) for the "sources" section on the word page. `lemmas.source_ids` is kept as a JSON copy |
| `search_gez` on lemmas, forms, sentences | Homophone-folded key; the original spelling is stored untouched in `headword_gez` |
| `lemmas.confidence` | Minimum OCR/parse confidence across merged records |
| `senses.source_id` | Which source each meaning came from |
| `senses.sense_n`, `definition_la`, `note_la`, `citations_json`, `phrases_gez_json` | Dillmann's sense numbering, Latin glosses, full Latin sense text, cited references (e.g. `Ps. 68,27`, which later links to `sentences`), and the Ge'ez phrases quoted in each sense. Latin is kept rather than squeezed into `definition_en` |
| `forms.origin` (`source` or `engine`) | Separates attested forms from forms the Phase 2 generator produces |
| `sentence_tokens.align_confidence` | Word-alignment suggestions carry a score (brief §2.4) |
| Merge key `(headword, pos, root, homograph)`; no UNIQUE constraint | Entries from the same source are never merged. Dillmann has 806 spellings shared by different words |
| `roots.root_key`, `roots.headword_gez`, `roots.lemma_id`; `root_letters` now nullable | Roots are keyed by the source's root-heading id (homograph roots exist). Radicals (ቅ-ድ-ስ) wait for the Phase 2 engine |
| `lemmas.pos_detail`, `homograph`, `xref_gez` | proper/agent/action/infinitive…, homograph numbering, and "i.q. / var. pro" cross-references |
| POS value `participle` | Dillmann's *part.* = participium (1,002 entries). Kept distinct rather than folded into adj |
| `sources.attribution` | Credit line required by the CC BY licences |
| `sentences.versification`, `sentences.kind` | Numbering scheme of the stored verse (`LXX-Rahlfs` for the Ethiopic Psalter; Amharic Bibles use Hebrew numbering, so Ps 22 Ge'ez = Ps 23 Amharic) and verse vs. superscription |
| `sentence_refs(sentence_id, scheme, book, chapter, verse)` | One verse under several numberings (Rahlfs 3:2 = Ludolf 3:1). Dictionary citations resolve through the dictionary's own scheme (Dillmann → Ludolf) |
| `examples.basis`, `verified`, `sense_id` | How a word–verse link was made (`citation` from the dictionary, or `token-match`), whether a phrase the dictionary quotes was found in the verse, and which sense cites it |
| FTS: `lemma_fts(gez, am, en, lat)` and `sentence_fts(gez, am, en)` | `gez` covers headword and all forms; `lat` is the ASCII translit key |

### Open schema questions
1. ~~Homographs with the same POS but different roots~~ **Resolved:** the merge key now includes root and homograph number.
2. **`level`** on sentences and quiz items. Proposed values: `kids` / `school` / `advanced`.
3. **`register`** on senses. Proposed values: `church` / `literary` / `everyday`.

## Normalization (search only; display keeps the original spelling)

| Rule | Example |
|---|---|
| Unicode NFC | — |
| Homophone rows | ሐ ኀ → ሀ · ሠ → ሰ · ዐ → አ · ፀ → ጸ (vowel order kept: ሑ → ሁ) |
| Laryngeal 1st = 4th order | ሀ → ሃ, አ → ኣ (so ብርሀን = ብርሃን = ብርሓን = ብርሐን) |
| Combining marks dropped | U+135D–U+135F |
| Typed punctuation | `::` → ።, `:` → ፡ (between Ethiopic letters), ፡፡ → ። |
| Tokens | Split on ፡ ። ፣ ፤ ፥ ፦ ፧ ፨ ፠ and whitespace |
| Labiovelar ኈ | Not folded, because ሀ has no labiovelar row |

## Transliteration (Beta maṣāḥǝft / EAE style)

Vowel orders: ä u i a e ǝ o, with the 8th order as ʷa. A word-final 6th order is vowelless (ቃል → *qal*). Gemination is not written in fidel, so it cannot appear in automatic transliteration (ቅዱስ → *qǝdus*). The **search key** folds this further to plain ASCII (ä/e/ǝ → a, ḥ/ḫ → h, š → sh, …), so *qadasa*, *qädäsä* and *qedese* all find ቀደሰ.

Rows marked ⁽ᵃᵐ⁾ are Amharic additions, not classical Ge'ez letters. Regenerate the table with `python pipeline/tools/translit_table.py`.

| | ግዕዝ (1) | ካዕብ (2) | ሣልስ (3) | ራብዕ (4) | ኃምስ (5) | ሳድስ (6) | ሳብዕ (7) | ዲቃላ (8) |
|---|---|---|---|---|---|---|---|---|
| **h** | ሀ hä | ሁ hu | ሂ hi | ሃ ha | ሄ he | ህ hǝ | ሆ ho | ሇ hʷa |
| **l** | ለ lä | ሉ lu | ሊ li | ላ la | ሌ le | ል lǝ | ሎ lo | ሏ lʷa |
| **ḥ** | ሐ ḥä | ሑ ḥu | ሒ ḥi | ሓ ḥa | ሔ ḥe | ሕ ḥǝ | ሖ ḥo | ሗ ḥʷa |
| **m** | መ mä | ሙ mu | ሚ mi | ማ ma | ሜ me | ም mǝ | ሞ mo | ሟ mʷa |
| **ś** | ሠ śä | ሡ śu | ሢ śi | ሣ śa | ሤ śe | ሥ śǝ | ሦ śo | ሧ śʷa |
| **r** | ረ rä | ሩ ru | ሪ ri | ራ ra | ሬ re | ር rǝ | ሮ ro | ሯ rʷa |
| **s** | ሰ sä | ሱ su | ሲ si | ሳ sa | ሴ se | ስ sǝ | ሶ so | ሷ sʷa |
| **š** ⁽ᵃᵐ⁾ | ሸ šä | ሹ šu | ሺ ši | ሻ ša | ሼ še | ሽ šǝ | ሾ šo | ሿ šʷa |
| **q** | ቀ qä | ቁ qu | ቂ qi | ቃ qa | ቄ qe | ቅ qǝ | ቆ qo | ቇ qʷa |
| **qʷ** | ቈ qʷä |  | ቊ qʷi | ቋ qʷa | ቌ qʷe | ቍ qʷǝ |  |  |
| **q̱** ⁽ᵃᵐ⁾ | ቐ q̱ä | ቑ q̱u | ቒ q̱i | ቓ q̱a | ቔ q̱e | ቕ q̱ǝ | ቖ q̱o |  |
| **q̱ʷ** ⁽ᵃᵐ⁾ | ቘ q̱ʷä |  | ቚ q̱ʷi | ቛ q̱ʷa | ቜ q̱ʷe | ቝ q̱ʷǝ |  |  |
| **b** | በ bä | ቡ bu | ቢ bi | ባ ba | ቤ be | ብ bǝ | ቦ bo | ቧ bʷa |
| **v** ⁽ᵃᵐ⁾ | ቨ vä | ቩ vu | ቪ vi | ቫ va | ቬ ve | ቭ vǝ | ቮ vo | ቯ vʷa |
| **t** | ተ tä | ቱ tu | ቲ ti | ታ ta | ቴ te | ት tǝ | ቶ to | ቷ tʷa |
| **č** ⁽ᵃᵐ⁾ | ቸ čä | ቹ ču | ቺ či | ቻ ča | ቼ če | ች čǝ | ቾ čo | ቿ čʷa |
| **ḫ** | ኀ ḫä | ኁ ḫu | ኂ ḫi | ኃ ḫa | ኄ ḫe | ኅ ḫǝ | ኆ ḫo | ኇ ḫʷa |
| **ḫʷ** | ኈ ḫʷä |  | ኊ ḫʷi | ኋ ḫʷa | ኌ ḫʷe | ኍ ḫʷǝ |  |  |
| **n** | ነ nä | ኑ nu | ኒ ni | ና na | ኔ ne | ን nǝ | ኖ no | ኗ nʷa |
| **ñ** ⁽ᵃᵐ⁾ | ኘ ñä | ኙ ñu | ኚ ñi | ኛ ña | ኜ ñe | ኝ ñǝ | ኞ ño | ኟ ñʷa |
| **ʾ** | አ ʾä | ኡ ʾu | ኢ ʾi | ኣ ʾa | ኤ ʾe | እ ʾǝ | ኦ ʾo | ኧ ʾʷa |
| **k** | ከ kä | ኩ ku | ኪ ki | ካ ka | ኬ ke | ክ kǝ | ኮ ko | ኯ kʷa |
| **kʷ** | ኰ kʷä |  | ኲ kʷi | ኳ kʷa | ኴ kʷe | ኵ kʷǝ |  |  |
| **x** ⁽ᵃᵐ⁾ | ኸ xä | ኹ xu | ኺ xi | ኻ xa | ኼ xe | ኽ xǝ | ኾ xo |  |
| **xʷ** ⁽ᵃᵐ⁾ | ዀ xʷä |  | ዂ xʷi | ዃ xʷa | ዄ xʷe | ዅ xʷǝ |  |  |
| **w** | ወ wä | ዉ wu | ዊ wi | ዋ wa | ዌ we | ው wǝ | ዎ wo | ዏ wʷa |
| **ʿ** | ዐ ʿä | ዑ ʿu | ዒ ʿi | ዓ ʿa | ዔ ʿe | ዕ ʿǝ | ዖ ʿo |  |
| **z** | ዘ zä | ዙ zu | ዚ zi | ዛ za | ዜ ze | ዝ zǝ | ዞ zo | ዟ zʷa |
| **ž** ⁽ᵃᵐ⁾ | ዠ žä | ዡ žu | ዢ ži | ዣ ža | ዤ že | ዥ žǝ | ዦ žo | ዧ žʷa |
| **y** | የ yä | ዩ yu | ዪ yi | ያ ya | ዬ ye | ይ yǝ | ዮ yo | ዯ yʷa |
| **d** | ደ dä | ዱ du | ዲ di | ዳ da | ዴ de | ድ dǝ | ዶ do | ዷ dʷa |
| **ḏ** ⁽ᵃᵐ⁾ | ዸ ḏä | ዹ ḏu | ዺ ḏi | ዻ ḏa | ዼ ḏe | ዽ ḏǝ | ዾ ḏo | ዿ ḏʷa |
| **ǧ** ⁽ᵃᵐ⁾ | ጀ ǧä | ጁ ǧu | ጂ ǧi | ጃ ǧa | ጄ ǧe | ጅ ǧǝ | ጆ ǧo | ጇ ǧʷa |
| **g** | ገ gä | ጉ gu | ጊ gi | ጋ ga | ጌ ge | ግ gǝ | ጎ go | ጏ gʷa |
| **gʷ** | ጐ gʷä |  | ጒ gʷi | ጓ gʷa | ጔ gʷe | ጕ gʷǝ |  |  |
| **ŋ** ⁽ᵃᵐ⁾ | ጘ ŋä | ጙ ŋu | ጚ ŋi | ጛ ŋa | ጜ ŋe | ጝ ŋǝ | ጞ ŋo | ጟ ŋʷa |
| **ṭ** | ጠ ṭä | ጡ ṭu | ጢ ṭi | ጣ ṭa | ጤ ṭe | ጥ ṭǝ | ጦ ṭo | ጧ ṭʷa |
| **č̣** ⁽ᵃᵐ⁾ | ጨ č̣ä | ጩ č̣u | ጪ č̣i | ጫ č̣a | ጬ č̣e | ጭ č̣ǝ | ጮ č̣o | ጯ č̣ʷa |
| **p̣** | ጰ p̣ä | ጱ p̣u | ጲ p̣i | ጳ p̣a | ጴ p̣e | ጵ p̣ǝ | ጶ p̣o | ጷ p̣ʷa |
| **ṣ** | ጸ ṣä | ጹ ṣu | ጺ ṣi | ጻ ṣa | ጼ ṣe | ጽ ṣǝ | ጾ ṣo | ጿ ṣʷa |
| **ṣ́** | ፀ ṣ́ä | ፁ ṣ́u | ፂ ṣ́i | ፃ ṣ́a | ፄ ṣ́e | ፅ ṣ́ǝ | ፆ ṣ́o | ፇ ṣ́ʷa |
| **f** | ፈ fä | ፉ fu | ፊ fi | ፋ fa | ፌ fe | ፍ fǝ | ፎ fo | ፏ fʷa |
| **p** | ፐ pä | ፑ pu | ፒ pi | ፓ pa | ፔ pe | ፕ pǝ | ፖ po | ፗ pʷa |

Punctuation: ፡ → space · ። → . · ፣ → , · ፤ → ; · ፥ ፦ → : · ፧ → ? · ፨ → ¶ · ፠ → §

Numerals ፩–፼ are kept as-is in transliteration; `mezgebe/numerals.py` converts them to integers.

## Migration 003: a source for every meaning field (2026-11-28)

| Column | Meaning |
|---|---|
| `lemmas.meaning_am_source`, `lemmas.meaning_en_source` | The source whose text the field holds; that source's licence applies to the field |
| `forms.source_id` | Source of an attested form; NULL for engine-generated forms |
| `lemmas.license` | Now: the licence of the entry itself (the source that created it), not "most restrictive" |
| `db_meta.license_notice` | The collection notice: each field is under its own source's licence |

## Migration 004: course outline (2026-11-28)

| Table / column | Meaning |
|---|---|
| `course_parts(part, title_am, title_en)` | The 9 parts |
| `course_units(unit, part, title_am, title_en)` | The 137 units (from `pipeline/lessons/units.json`) |
| `lemmas.kid_meaning_source` | Source of `kid_meaning_am` (the teaching glosses) |
