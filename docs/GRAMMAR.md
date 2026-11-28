# ሰዋስው (Grammar): Paradigms for Review

> **Status: draft for your review.** These tables are the *specification* the grammar engine is tested against.
> `app/src/engine/__tests__/grammar-md.test.ts` reads the tables below and checks every form, so a
> correction you make here becomes a failing test until the engine is fixed. Please mark anything wrong.
>
> **Sources:** A. Dillmann, *Ethiopic Grammar*, 2nd ed. by C. Bezold, English tr. J. A. Crichton (1907, public
> domain), the verb chapters. Stem labels (I,1 … IV,3) are Dillmann's, exactly as his *Lexicon* prints them in the data.
> Each generated form is also counted against the Psalter text (see "Attestation" at the end).
> Traditional church terms (የቤተ ክርስቲያን ሰዋስው) are given first. **Your church ሰዋስው book will be added
> as a second source** when you send it (PDF). Where it disagrees with Dillmann, both are shown.

## Terms

| ቤተ ክርስቲያን | Academic (Dillmann) | Meaning |
|---|---|---|
| ቀዳማይ አንቀጽ | Perfect | completed action ("he killed") |
| ካልዓይ አንቀጽ | Imperfect (indicative) | ongoing / future ("he kills, will kill") |
| ሣልሳይ አንቀጽ | Subjunctive / jussive | wish, purpose ("that he kill, let him kill") |
| ትእዛዝ | Imperative | command ("kill!") |
| ቦዝ አንቀጽ | Gerund | "having killed" (takes a subject suffix) |
| ሳቢ ዘር / ንኡስ አንቀጽ | Infinitive | "to kill / killing" |
| ቀተለ ቤት, ቀደሰ ቤት, ባረከ ቤት | Types A, B, C (Dillmann 1, 2, 3) | the three conjugation types |
| ገቢር · ተገብሮ · አስደራጊ | Stems I, III, II (basic, passive/reflexive ተ-, causative አ-) | IV = አስተ- |

Persons: 3ms ውእቱ · 3fs ይእቲ · 2ms አንተ · 2fs አንቲ · 1cs አነ · 3mp ውእቶሙ · 3fp ውእቶን · 2mp አንትሙ · 2fp አንትን · 1cp ንሕነ

## Scope of the engine (v1)

* **Strong triradical verbs only.** No radical is a laryngeal (ሀ ሐ ኀ አ ዐ), ወ, or የ, and the 2nd and 3rd radicals differ.
  Weak and quadriliteral verbs show "table not available yet" rather than a guessed form.
* The perfect 3ms is **taken from Dillmann's headword**; everything else is generated.
* The gerund and infinitive are generated for stem I only.

## I,1 type A, ቀተለ pattern (C1 C1 C1): ቀተለ "kill"

| Person | Perfect | Imperfect | Jussive | Imperative | Gerund |
|---|---|---|---|---|---|
| 3ms | ቀተለ | ይቀትል | ይቅትል | | ቀቲሎ |
| 3fs | ቀተለት | ትቀትል | ትቅትል | | ቀቲላ |
| 2ms | ቀተልከ | ትቀትል | ትቅትል | ቅትል | ቀቲለከ |
| 2fs | ቀተልኪ | ትቀትሊ | ትቅትሊ | ቅትሊ | ቀቲለኪ |
| 1cs | ቀተልኩ | እቀትል | እቅትል | | ቀቲልየ |
| 3mp | ቀተሉ | ይቀትሉ | ይቅትሉ | | ቀቲሎሙ |
| 3fp | ቀተላ | ይቀትላ | ይቅትላ | | ቀቲሎን |
| 2mp | ቀተልክሙ | ትቀትሉ | ትቅትሉ | ቅትሉ | ቀቲለክሙ |
| 2fp | ቀተልክን | ትቀትላ | ትቅትላ | ቅትላ | ቀቲለክን |
| 1cp | ቀተልነ | ንቀትል | ንቅትል | | ቀቲለነ |

Infinitive: ቀቲል, ቀቲሎት

## I,1 type A, ገብረ pattern (C1 C6 C1): ገብረ "do, make"

The 2nd radical is vowelless before a vowel ending (ገብሩ), takes ä before a consonant ending (ገበርከ),
and the jussive and imperative have a (ይግበር, ግበር).

| Person | Perfect | Imperfect | Jussive | Imperative | Gerund |
|---|---|---|---|---|---|
| 3ms | ገብረ | ይገብር | ይግበር | | ገቢሮ |
| 3fs | ገብረት | ትገብር | ትግበር | | ገቢራ |
| 2ms | ገበርከ | ትገብር | ትግበር | ግበር | ገቢረከ |
| 2fs | ገበርኪ | ትገብሪ | ትግበሪ | ግበሪ | ገቢረኪ |
| 1cs | ገበርኩ | እገብር | እግበር | | ገቢርየ |
| 3mp | ገብሩ | ይገብሩ | ይግበሩ | | ገቢሮሙ |
| 3fp | ገብራ | ይገብራ | ይግበራ | | ገቢሮን |
| 2mp | ገበርክሙ | ትገብሩ | ትግበሩ | ግበሩ | ገቢረክሙ |
| 2fp | ገበርክን | ትገብራ | ትግበራ | ግበራ | ገቢረክን |
| 1cp | ገበርነ | ንገብር | ንግበር | | ገቢረነ |

Infinitive: ገቢር, ገቢሮት

## I,2 type B: ቀደሰ "sanctify"

| Person | Perfect | Imperfect | Jussive | Imperative | Gerund |
|---|---|---|---|---|---|
| 3ms | ቀደሰ | ይቄድስ | ይቀድስ | | ቀዲሶ |
| 3fs | ቀደሰት | ትቄድስ | ትቀድስ | | ቀዲሳ |
| 2ms | ቀደስከ | ትቄድስ | ትቀድስ | ቀድስ | ቀዲሰከ |
| 2fs | ቀደስኪ | ትቄድሲ | ትቀድሲ | ቀድሲ | ቀዲሰኪ |
| 1cs | ቀደስኩ | እቄድስ | እቀድስ | | ቀዲስየ |
| 3mp | ቀደሱ | ይቄድሱ | ይቀድሱ | | ቀዲሶሙ |
| 3fp | ቀደሳ | ይቄድሳ | ይቀድሳ | | ቀዲሶን |
| 2mp | ቀደስክሙ | ትቄድሱ | ትቀድሱ | ቀድሱ | ቀዲሰክሙ |
| 2fp | ቀደስክን | ትቄድሳ | ትቀድሳ | ቀድሳ | ቀዲሰክን |
| 1cp | ቀደስነ | ንቄድስ | ንቀድስ | | ቀዲሰነ |

Infinitive: ቀድሶ, ቀድሶት

## I,3 type C: ባረከ "bless"

| Person | Perfect | Imperfect | Jussive | Imperative | Gerund |
|---|---|---|---|---|---|
| 3ms | ባረከ | ይባርክ | ይባርክ | | ባሪኮ |
| 3fs | ባረከት | ትባርክ | ትባርክ | | ባሪካ |
| 2ms | ባረክከ | ትባርክ | ትባርክ | ባርክ | ባሪከከ |
| 2fs | ባረክኪ | ትባርኪ | ትባርኪ | ባርኪ | ባሪከኪ |
| 1cs | ባረክኩ | እባርክ | እባርክ | | ባሪክየ |
| 3mp | ባረኩ | ይባርኩ | ይባርኩ | | ባሪኮሙ |
| 3fp | ባረካ | ይባርካ | ይባርካ | | ባሪኮን |
| 2mp | ባረክክሙ | ትባርኩ | ትባርኩ | ባርኩ | ባሪከክሙ |
| 2fp | ባረክክን | ትባርካ | ትባርካ | ባርካ | ባሪከክን |
| 1cp | ባረክነ | ንባርክ | ንባርክ | | ባሪከነ |

Infinitive: ባርኮ, ባርኮት

(Type B and C imperfects are written the same as their jussives in some persons, because gemination is not written in fidel.)

## Derived stems: 3ms / 2ms imperative of ቀተለ, ቀደሰ, ባረከ

Person endings are the same as for stem I (perfect: ‑ት ‑ከ ‑ኪ ‑ኩ ‑ኡ ‑ኣ ‑ክሙ ‑ክን ‑ነ; prefixes below).

| Label | Perfect 3ms | Imperfect 3ms | Jussive 3ms | Imperative 2ms |
|---|---|---|---|---|
| II,1 | አቅተለ | ያቀትል | ያቅትል | አቅትል |
| II,2 | አቀደሰ | ያቄድስ | ያቀድስ | አቀድስ |
| II,3 | አባረከ | ያባርክ | ያባርክ | አባርክ |
| III,1 | ተቀትለ | ይትቀተል | ይትቀተል | ተቀተል |
| III,2 | ተቀደሰ | ይትቀደስ | ይትቀደስ | ተቀደስ |
| III,3 | ተባረከ | ይትባረክ | ይትባረክ | ተባረክ |
| IV,1 | አስተቀተለ | ያስተቀትል | ያስተቅትል | አስተቅትል |
| IV,2 | አስተቀደሰ | ያስተቄድስ | ያስተቀድስ | አስተቀድስ |
| IV,3 | አስተባረከ | ያስተባርክ | ያስተባርክ | አስተባርክ |

Imperfect/jussive person prefixes: stem I ይ‑ ት‑ እ‑ ን‑ · stem II ያ‑ ታ‑ ኣ‑ ና‑ · stem III ይት‑ ትት‑ እት‑ ንት‑ · stem IV ያስተ‑ ታስተ‑ ኣስተ‑ ናስተ‑.
Perfect before a consonant ending: a vowelless 2nd radical takes ä (ተቀትለ → ተቀተልከ).

**Least certain, so please check first:** stem IV (all of it), the type B and C infinitives, and the gerund 1cs ending ‑ልየ.

## Nouns: pronoun suffixes, accusative / construct (ንጉሥ "king")

| | Form | Rule |
|---|---|---|
| my | ንጉሥየ | + የ |
| your (m) | ንጉሥከ | + ከ |
| your (f) | ንጉሥኪ | + ኪ |
| his | ንጉሡ | final 6th → 2nd order (‑u) |
| her | ንጉሣ | final 6th → 4th order (‑ā) |
| our | ንጉሥነ | + ነ |
| your (m pl) | ንጉሥክሙ | + ክሙ |
| your (f pl) | ንጉሥክን | + ክን |
| their (m) | ንጉሦሙ | final → 7th order + ሙ |
| their (f) | ንጉሦን | final → 7th order + ን |
| accusative / construct | ንጉሠ | final 6th → 1st order (‑ä) |
| vocative | ንጉሦ | final 6th → 7th order (‑o), as in እግዚእ → እግዚኦ "O Lord" |

Plurals are **not generated**: they are irregular ("broken"), so the app shows the plurals Dillmann gives (2,159 in the data).

## Proclitics and enclitics the analyzer removes

ወ‑ "and" · ለ‑ "to, for" · በ‑ "in, by" · ዘ‑ "who, which, of" · እም‑ "from" · ከመ‑ "like, that" · እስከ‑ "until" · ኢ‑ "not" ·
‑ሰ "but, as for" · ‑ሂ / ‑ኒ "also, even" · ‑ኑ (question)

## Attestation

`npm run engine:coverage` (in `/app`) analyzes every word of the Ge'ez Psalter and reports how many words the engine
explains, and which generated verb forms actually occur in the text. Results are kept in `docs/engine-coverage.md`.

## Course lessons (drafts for review)

The 10-unit course lives in `pipeline/lessons/uNN-*.md`; each lesson has a simple (ቀላል) and a detailed (ዝርዝር) version, in Amharic and English, plus its practice spec. The pronoun, demonstrative and prefix tables are in the lessons themselves (u03, u05) rather than copied here, so there is one place to correct them. Every lesson is marked **draft** in the app until a teacher sets `status: approved` in its header.

## Open questions

1. **Jussive of ገብረ-type verbs.** Dillmann gives ይግበር; Kidane Wold Kifle lists verbs of the same shape with a sixth-order second radical (ደክመ → ይድክም). The engine follows Dillmann. Lesson u07-l2 says so. `docs/engine-vs-kidane.md` compares the engine with Kidane's attested forms for 185 verbs (imperfect 87.0%, jussive 82.7% agree; most disagreements are verb-type classification). Which should the app teach, or should it show both?
