<p align="center">
  <img src="docs/screenshots/hero.png" alt="መዝገበ Mezgebe Showcase" width="100%"/>
</p>

# መዝገበ • Mezgebe

> **Learn and understand Ge'ez books / ግዕዝን በቀላሉ ተማር**

```text
       /\_/\  
      ( o.o )  [ አንበሴ • Anbessie ]
       > ^ <   "ግዕዝ ቅዱስ ልሳን ውእቱ — Ge'ez is a sacred tongue!"
```

[![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20iOS%20%7C%20Web-blue.svg)](https://reactnative.dev)
[![Expo SDK](https://img.shields.io/badge/Expo%20SDK-58.1.0-000020.svg?logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.88.1-61DAFB.svg?logo=react)](https://reactnative.dev)
[![License](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0%20%2F%20MIT-green.svg)](docs/SOURCES.md)
[![Offline-First](https://img.shields.io/badge/Storage-100%25%20Offline%20SQLite-success.svg)](#architecture-overview)
[![Engine](https://img.shields.io/badge/Engine-Pure%20TypeScript%20%2B%20Kotlin%20OCR-orange.svg)](#tech-stack)

---

## ማውጫ • Table of Contents

1. [ስለ መተግበሪያው • About](#ስለ-መተግበሪያው--about)
2. [ባህሪያት • Features](#ባህሪያት--features)
3. [ቅጽበተ-ገጽታዎች • Screenshots](#ቅጽበተ-ገጽታዎች--screenshots)
4. [የቴክኖሎጂ መዋቅር • Tech Stack](#የቴክኖሎጂ-መዋቅር--tech-stack)
5. [የስርዓት አርክቴክቸር • Architecture Overview](#የስርዓት-አርክቴክቸር--architecture-overview)
6. [የፋይል ማውጫ • Project File Tree](#የፋይል-ማውጫ--project-file-tree)
7. [የት አገኛለሁ? • Where Do I Find...?](#የት-አገኛለሁ--where-do-i-find)
8. [ለመጀመር • Getting Started](#ለመጀመር--getting-started)
9. [የአካባቢ ተለዋዋጮች • Environment Variables](#የአካባቢ-ተለዋዋጮች--environment-variables)
10. [የመረጃ ቧንቧ መስመር • Data Pipeline](#የመረጃ-ቧንቧ-መስመር--data-pipeline)
11. [የውሂብ ጎታ መዋቅር • Database Schema](#የውሂብ-ጎታ-መዋቅር--database-schema)
12. [የሰዋስው ሞተር • Grammar Engine](#የሰዋስው-ሞተር--grammar-engine)
13. [የፊደል ንባብ ሞጁል • Offline OCR Module](#የፊደል-ንባብ-ሞጁል--offline-ocr-module)
14. [ፍጥነትና አፈጻጸም • Performance Benchmarks](#ፍጥነትና-አፈጻጸም--performance-benchmarks)
15. [የቋንቋ አጠቃቀም • Localization & Ethiopic Fonts](#የቋንቋ-አጠቃቀም--localization--ethiopic-fonts)
16. [የትእዛዝ ማውጫ • Scripts Reference](#የትእዛዝ-ማውጫ--scripts-reference)
17. [ሙከራና ምርመራ • Testing Guide](#ሙከራና-ምርመራ--testing-guide)
18. [ማሸግና መልቀቅ • Building and Releasing](#ማሸግና-መልቀቅ--building-and-releasing)
19. [የመረጃ ምንጮችና ፈቃዶች • Data Sources & Licensing](#የመረጃ-ምንጮችና-ፈቃዶች--data-sources--licensing)
20. [የወደፊት እቅዶች • Roadmap](#የወደፊት-እቅዶች--roadmap)
21. [አስተዋጽዖ ማበርከት • Contributing](#አስተዋጽዖ-ማበርከት--contributing)
22. [የተለመዱ ችግሮች • Troubleshooting & FAQ](#የተለመዱ-ችግሮች--troubleshooting--faq)
23. [ምስጋናና ክብር • License, Credits & Acknowledgements](#ምስጋናና-ክብር--license-credits--acknowledgements)
24. [ደራሲና አድራሻ • Author & Contact](#ደራሲና-አድራሻ--author--contact)

---

## ስለ መተግበሪያው • About

**መዝገበ (Mezgebe / ሐብል Habil)** is a 100% offline educational mobile app designed to help children (aged 7–14), church school students (የአብነት ተማሪዎች), high schoolers, and scholars understand classical Ge'ez (*ግዕዝ*) texts, manuscripts, and liturgy.

### The Problem
Ge'ez is the liturgical and classical literary language of Ethiopia and Eritrea, holding centuries of history, poetry (*ቅኔ*), theology, and philosophy. However:
- Modern readers struggle with ancient vocabulary and archaic grammatical conjugations.
- Existing lexicons (e.g. August Dillmann's 1865 *Lexicon Linguae Aethiopicae*) are in Latin and German, while Ethiopian church lexicons (e.g. Aleqa Kidane Wold Kifle's *መጽሐፈ ሰዋስው ወግስ*) are massive printed volumes inaccessible to young students on their phones.
- Internet access across rural schools and monastery libraries is spotty or nonexistent.
- No modern interactive platform existed to gamify Ge'ez learning like Duolingo, provide instant camera OCR for printed church books, or parse inflected and construct nouns (*አስማተ ውላጥ* / *ዘርፍ*).

### The Solution
Mezgebe packages **119,800+ dictionary lemmas**, **104,700+ attested and derived inflected forms**, **114,200+ parallel biblical and liturgical verses**, an offline rule-based morphological analyzer, an on-device camera OCR engine, and a 137-unit interactive course into a standalone app that operates **entirely offline** without ads, tracking, or mandatory internet connections.

---

## ባህሪያት • Features

### 1. Dictionary & Lexicon (መዝገበ ቃላት)
- ✅ **Trilingual Dictionary:** Ge'ez ↔ Amharic and English definitions with full source attribution.
- ✅ **Morphological Inflections & Born Words (አስማተ ውላጥ):** Searches resolve base roots (`ወለደ`), verbal conjugations (`ይወልድ`), construct states (`ወሉደ`, `ወልደ`, `ቃለ`), and derived nouns (`ውሉድ`, `ልደት`, `ወላጅ`, `ትውልድ`, `ሙላድ`).
- ✅ **Homophone-Folded Search:** Search effortlessly across historic spelling variations (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) via SQLite FTS5.
- ✅ **Phonetic Latin Transliteration:** Query in fidel or Latin phonetics (*qadasa*, *qǝdus*, *qal*).
- ✅ **Biblical Citations & Attestation:** Direct cross-references to the Psalms (*መዝሙረ ዳዊት*) and classical manuscripts.

### 2. Sentence Translator & Interlinear Reader (ተርጓሚ)
- ✅ **Offline Morphological Segmenter:** Breaks compound phrases and clauses into constituent prefixes, roots, and suffixes.
- ✅ **Construct State Inversion:** Accurately converts Ge'ez construct phrases (*ዘርፍ*) to Amharic (e.g. `ወሉደ ሰብእ` → "የሰው ልጆች", `ቃለ እግዚአብሔር` → "የእግዚአብሔር ቃል", `ንጉሠ ነገሥት` → "የነገሥታት ንጉሥ").
- ✅ **Interactive Interlinear Breakdown:** Tap any token in a translated sentence to inspect its grammatical category, root family, and lexical meaning.
- 🚧 **Full Deep-Learning Neural Translation:** Planned for future cloud-optional companion updates.

### 3. Duolingo-Style Learning Path (የግዕዝ ትምህርት)
- ✅ **137 Structured Units across 9 Parts:** Starting from the fidel alphabet (*ፊደልና ንባብ*) through nouns, verbs, prepositions, to advanced reading of the Psalter.
- ✅ **Interactive Questions:** Multiple-choice, fill-in-the-blanks, letter-tracing, and sentence assembly.
- ✅ **Mascot Companion:** **አንበሴ (Anbessie)** the Lion encourages learners with adaptive mood reactions, animations, and sound effects.
- ✅ **Gamification:** Streaks, XP points, star ratings, and unlockable milestones.

### 4. Kids Games (የልጆች ጨዋታዎች)
Built inside `app/src/games/`:
- ✅ **ፊደል (fidel):** Learn the 7 vowel orders (*ግዕዝ፣ ካዕብ፣ ሣልስ፣ ራብዕ፣ ኃምስ፣ ሳድስ፣ ሳብዕ*) with interactive matching.
- ✅ **አዛምድ (match):** Match Ge'ez vocabulary words to their Amharic and English translations.
- ✅ **ፈተና (quiz):** Fast-paced multiple choice vocabulary challenges.
- ✅ **ካርዶች (cards):** Flashcard review system driven by the **SM-2 spaced repetition algorithm**.
- ✅ **ገንባ (build):** Word-scramble puzzle; assemble scattered fidel characters into target vocabulary.
- ✅ **ቅደም ተከተል (order):** Reorder scrambled fidel orders from 1st to 7th order.
- ✅ **ምረጥ (fill):** Fill-in-the-blank contextual sentence mastery.

### 5. Camera Scan & Offline OCR (የካሜራ ንባብ)
- ✅ **Zero Cloud Dependency:** Native on-device Tesseract OCR engine (`modules/mezgebe-ocr`).
- ✅ **Dual Scan Modes:**
  - *Line/Word Mode:* Crops a targeted phrase or line for instant recognition in **< 1.0 second**.
  - *Full Page Mode:* Scans entire book pages and manuscripts in **< 4.5 seconds**.
- ✅ **Hardware Preprocessing:** Native Otsu adaptive binarization, grayscale normalization, and EXIF orientation handling in Kotlin.
- ✅ **Dictionary-Assisted Post-Correction:** Automatically matches OCR candidates against SQLite lemmas to eliminate optical noise.

### 6. Book Reader, Favorites & Parent Dashboard
- ✅ **Psalter Reader (መዝሙረ ዳዊት):** Complete 151 Psalms with side-by-side or verse-by-verse Amharic translation.
- ✅ **Custom Word Lists & Favorites:** Bookmark vocabulary for customized SM-2 review cycles.
- ✅ **Parent & Teacher Portal:** Monitor lesson progress, study streaks, quiz accuracy, and weekly active time without student tracking.
- ✅ **Bilingual UI:** Instant switching between አማርኛ and English.

---

## ቅጽበተ-ገጽታዎች • Screenshots

| 1. የትምህርት መስመር (Learn Path) | 2. መዝገበ ቃላት (Dictionary) | 3. ተርጓሚ (Translator) |
|:---:|:---:|:---:|
| ![Learn Path](docs/screenshots/learn.png) | ![Dictionary Search](docs/screenshots/dictionary.png) | ![Translator](docs/screenshots/translate.png) |
| *Duolingo-style unit roadmap with Anbessie* | *Instant FTS5 search with root derivations* | *Interlinear parser and construct translation* |

| 4. የልጆች ጨዋታዎች (Games) | 5. ፊደላት · አቀባበል (Welcome) | 6. መለያ ምስል (Feature Graphic) |
|:---:|:---:|:---:|
| ![Games](docs/screenshots/games.png) | ![Welcome](docs/screenshots/welcome.png) | ![Feature Graphic](docs/screenshots/feature-graphic.png) |
| *7 interactive games with SM-2 spaced cards* | *Bilingual onboarding in Amharic & English* | *Play Store & Showcase banner* |

---

## የቴክኖሎጂ መዋቅር • Tech Stack

| Layer | Technology | Real Version | Why We Use It |
|---|---|---|---|
| **App Framework** | **Expo** | `~58.1.0` | Modern React Native toolchain with managed native module configuration and dev-client builds. |
| **Runtime Core** | **React Native** | `0.88.1` | Native performance with Fabric New Architecture and Hermes JavaScript engine. |
| **Language** | **TypeScript** | `~6.0.3` | Strict type safety across all grammar rules, routes, and database models. |
| **Navigation** | **Expo Router** | `~58.0.33` | File-system-based routing with typed nested stacks and tab navigation. |
| **Local Database** | **expo-sqlite** | `~58.0.18` | High-speed on-device SQLite with pre-compiled FTS5 full-text search extensions enabled. |
| **State Management**| **Zustand** | `^5.1.0` | Lightweight, unopinionated reactive store for user streaks, settings, and favorites. |
| **List Virtualization** | **@shopify/flash-list** | `^2.3.3` | Recycled virtualized lists maintaining 60 FPS across massive course trees and dictionaries. |
| **Animations** | **react-native-reanimated** | `4.7.1` | Native UI thread animations for Anbessie the lion and interactive game elements. |
| **Native OCR Module** | **mezgebe-ocr** | Native Kotlin / C++ | Custom local Expo Module wrapping `cz.adaptech.tesseract4android:4.7.0` (Tesseract 5.3 + Leptonica 1.83). |
| **OCR Model** | **tessdata_fast amh** | 5.47 MB | Integer-quantized Ethiopic LSTM model bundled as an Android raw resource (`assets_ocr_amh`). |
| **Data Pipeline** | **Python** | `3.11+` | Automated scraping, XML TEI parsing, text normalization, and SQLite compilation. |
| **Typography** | **Abyssinica SIL & Noto** | SIL OFL | Pixel-perfect classical Ethiopic rendering with diacritics and traditional numerals. |

---

## የስርዓት አርክቴክቸር • Architecture Overview

Mezgebe is engineered on an **offline-first philosophy**. Once downloaded, the application requires **zero bytes of network bandwidth** to search definitions, conjugate verbs, complete lessons, play games, or OCR scan physical books.

```mermaid
flowchart TD
    subgraph Data Sources ["📚 Verified Data Sources (docs/SOURCES.md)"]
        S1["Kidane Wold Kifle (GFF Archive)"]
        S2["Beta maṣāḥǝft Dillmann Lexicon (TEI XML)"]
        S3["Ran HaCohen Ethiopic Psalter & Bible"]
        S4["AGE Parallel Dataset (Gez-Amh-En)"]
        S5["Flad 1872 Facing Amharic Psalter"]
        S6["Hiyaw-Lisan Wordlist"]
    end

    subgraph Pipeline ["⚙️ Python Pipeline (pipeline/)"]
        P1["fetch.py & extractors"]
        P2["normalize.py & fidel.py"]
        P3["Review Server & corrections.csv"]
        P4["build_db.py"]
    end

    subgraph Artifact ["📦 Bundled Offline Asset"]
        DB[("mezgebe.db (~80MB SQLite + FTS5)")]
    end

    subgraph App ["📱 Mobile App Runtime (app/)"]
        direction TB
        SQLite["expo-sqlite (Content & User DB)"]
        Engine["Grammar Engine (commonGez, approximate, verbs)"]
        OCR["mezgebe-ocr (Tesseract 5.3 Native Kotlin)"]
        UI["UI & Screens (Expo Router, FlashList, Reanimated)"]
        Zustand["Zustand User Store (XP, Streaks, SM-2 Cards)"]
    end

    subgraph Optional ["☁️ Optional Cloud Services (Planned)"]
        Sync["Supabase Community Sync (🚧 Planned)"]
        AI["AI Translation Fallback (🚧 Planned)"]
    end

    Data Sources --> P1
    P1 --> P2
    P2 --> P3
    P3 --> P4
    P4 --> DB
    DB --> SQLite
    SQLite --> UI
    Engine --> UI
    OCR --> Engine
    UI --> Zustand
    Zustand -.-> Sync
    UI -.-> AI
```

### Why Offline-First?
Church schools and historical monasteries in Lalibela, Gondar, and Axum often have zero cellular connectivity. By embedding the compiled SQLite database and the quantized Tesseract LSTM weights inside the APK bundle, students possess an entire monastery library in their pocket.

---

## የፋይል ማውጫ • Project File Tree

```text
mezgebe/
├── .claude/                             # Claude Code developer configuration
├── .expo/                               # Expo local build metadata
├── app/                                 # Expo React Native mobile application
│   ├── android/                         # Autolinked Android native Gradle project
│   │   ├── app/                         # Main Android application module
│   │   │   ├── src/main/java/           # MainActivity and MainApplication
│   │   │   └── build.gradle             # Android build configs & 64-bit ndk filters
│   │   └── build.gradle                 # Root Gradle build script
│   ├── app/                             # Expo Router file-based route tree
│   │   ├── (tabs)/                      # Main application tab navigator
│   │   │   ├── _layout.tsx              # Tab layout & navigation styling
│   │   │   ├── dictionary.tsx           # Lexicon search screen with FTS5
│   │   │   ├── games.tsx                # Kids games list & launcher
│   │   │   ├── index.tsx                # Duolingo-style unit learning path
│   │   │   ├── settings.tsx             # Audio, theme, and language preferences
│   │   │   └── translate.tsx            # Sentence translator & interlinear parser
│   │   ├── kids/                        # Kids game runtimes
│   │   │   └── [game].tsx               # Dynamic game router (fidel, match, quiz, cards...)
│   │   ├── learn/                       # Course lesson view
│   │   │   └── [slug].tsx               # Individual unit lesson reader & quiz
│   │   ├── psalms/                      # Psalter reader
│   │   │   └── [n].tsx                  # Psalm chapter view with Amharic parallel
│   │   ├── word/                        # Word inspection
│   │   │   └── [id].tsx                 # Deep word card (roots, forms, verses)
│   │   ├── +not-found.tsx               # 404 fallback screen
│   │   ├── about.tsx                    # Credits, bibliography, and licenses
│   │   ├── grammar.tsx                  # Traditional ሰዋስው tables & paradigm viewer
│   │   ├── lists.tsx                    # Custom saved word lists & bookmarks
│   │   ├── mascot.tsx                   # Anbessie the Lion showcase & animations
│   │   ├── parent.tsx                   # Parent / Teacher progress tracking portal
│   │   ├── scan.tsx                     # Real-time camera & image OCR screen
│   │   ├── settings.tsx                 # Root settings alias
│   │   ├── welcome.tsx                  # First-launch onboarding carousel
│   │   └── _layout.tsx                  # Root stack, DB initializer, font loader
│   ├── assets/                          # Static packaged application assets
│   │   ├── db/                          # Offline databases
│   │   │   └── mezgebe.db               # Bundled SQLite database (119k+ lemmas)
│   │   ├── fonts/                       # Bundled Ethiopic fonts (Abyssinica, Noto)
│   │   ├── images/                      # App icons, splash screens, and badges
│   │   ├── ocr/                         # Bundled OCR neural network models
│   │   │   └── amh.bin                  # Fast quantized Ethiopic LSTM weights (5.47 MB)
│   │   └── sounds/                      # Mascot audio effects (roar.wav, laugh.wav)
│   ├── i18n/                            # Localization dictionaries
│   │   ├── am.json                      # አማርኛ strings
│   │   └── en.json                      # English strings
│   ├── modules/                         # Local native Expo modules
│   │   └── mezgebe-ocr/                 # Custom native Tesseract Android module
│   │       ├── android/                 # Kotlin implementation (tesseract4android)
│   │       │   └── src/main/java/com/habil/mezgebeocr/
│   │       │       ├── ImagePreprocessor.kt # Native Otsu binarization & EXIF rotation
│   │       │       └── MezgebeOcrModule.kt  # Thread-safe async OCR bridge
│   │       ├── src/                     # TypeScript module interface & Web fallback
│   │       ├── index.ts                 # Exported TypeScript API
│   │       └── package.json             # Module definition
│   ├── src/                             # Core TypeScript application architecture
│   │   ├── components/                  # Reusable UI components (24+ files)
│   │   │   ├── learn/                   # Learn path virtualized components (FlashList)
│   │   │   │   ├── LearnPath.tsx        # Virtualized FlashList course roadmap
│   │   │   │   ├── PathNode.tsx         # Memoized lesson node button
│   │   │   │   ├── UnitBanner.tsx       # Chapter banner and milestone marker
│   │   │   │   └── NodePopover.tsx      # Lesson preview modal & start trigger
│   │   │   ├── Anbessie.tsx             # Interactive animated mascot
│   │   │   ├── LessonBody.tsx           # Rich Markdown reader with [[word]] popups
│   │   │   └── ui.tsx                   # Buttons, Cards, Inputs, and Badges
│   │   ├── db/                          # Database connection and query clients
│   │   │   ├── content.ts               # Read-only queries against mezgebe.db
│   │   │   └── user.ts                  # Read/write queries for user.db (SM-2, streaks)
│   │   ├── engine/                      # Pure TypeScript Ge'ez grammatical engine
│   │   │   ├── __tests__/               # Test suite verifying against docs/GRAMMAR.md
│   │   │   ├── analyzer.ts              # Morphological prefix/suffix tokenizer
│   │   │   ├── approximate.ts           # Construct noun & clause translator
│   │   │   ├── commonGez.ts             # Classical root families & construct tables
│   │   │   ├── fidel.ts                 # Ethiopic syllable matrices & orders
│   │   │   ├── normalize.ts             # Homophone unification & token cleaning
│   │   │   ├── nouns.ts                 # Noun pluralizer & accusative rules
│   │   │   ├── translit.ts              # Beta maṣāḥǝft Latin transliterator
│   │   │   └── verbs.ts                 # Triradical verb conjugator (Types A, B, C)
│   │   ├── feedback/                    # Haptic feedback and sound triggers
│   │   ├── games/                       # Interactive minigame engines
│   │   │   ├── data.ts                  # Dynamic question generator from SQLite
│   │   │   ├── Games.tsx                # Game views (fidel, match, quiz, cards, build)
│   │   │   └── GameShell.tsx            # Game HUD (lives, score, progress bar)
│   │   ├── ocr/                         # OCR client and post-processing
│   │   │   ├── OcrEngine.tsx            # Camera view & scan processor
│   │   │   └── postCorrection.ts        # SQLite-backed spell correction
│   │   ├── store/                       # Zustand state management
│   │   │   └── settings.ts              # Theme, audio, and language settings store
│   │   └── theme/                       # Design tokens & color palettes
│   │       └── tokens.ts                # Sacred parchment, ink, and gold color constants
│   ├── app.json                         # Expo application configuration & permissions
│   ├── eas.json                         # EAS Build profiles (preview, release)
│   ├── package.json                     # NPM dependencies & scripts
│   └── README.md                        # App-specific developer guide
├── dist/                                # Built binaries & release packages
│   └── app-release-64bit.apk            # Compiled standalone 64-bit Android APK (126 MB)
├── docs/                                # Technical specifications & documentation
│   ├── screenshots/                     # UI screenshots & marketing assets
│   ├── COURSE.md                        # Complete 137-unit pedagogical outline
│   ├── GRAMMAR.md                       # Canonical grammatical paradigm specification
│   ├── OCR_PERFORMANCE.md               # OCR benchmark reports & optimization logs
│   ├── PERFORMANCE.md                   # App profiling metrics (Hermes, FlashList, FPS)
│   ├── PLAN.md                          # Architecture and project delivery roadmap
│   ├── PRIVACY.md                       # Zero-data-collection privacy policy
│   ├── SCHEMA.md                        # Database schema definition (Version 1)
│   ├── SOURCES.md                       # Complete bibliography & license registry
│   └── STORE.md                         # Google Play & App Store listing copy
├── pipeline/                            # Python data acquisition, OCR, and DB build
│   ├── curated/                         # Manually checked linguistic tables
│   │   └── glosses.tsv                  # Verified teaching definitions
│   ├── lessons/                         # 137 unit markdown course files
│   ├── mezgebe/                         # Core Python linguistic processing modules
│   │   ├── fetch.py                     # Rate-limited polite web crawler
│   │   ├── fidel.py                     # Syllabary representation
│   │   ├── lessons.py                   # Lesson parser & validator
│   │   ├── normalize.py                 # Homophone fold & punctuation cleaner
│   │   ├── numerals.py                  # Ge'ez numeral converter (፩–፼)
│   │   ├── records.py                   # Canonical data validation dataclasses
│   │   ├── search.py                    # Reference search implementation
│   │   └── translit.py                  # Latin phonetic generator
│   ├── migrations/                      # SQLite schema migrations
│   ├── ocr/                             # Tesseract pipeline for scanned books
│   │   ├── church.py                    # Liturgical two-column book processor
│   │   ├── flad_gt.py                   # Ground truth generator for 1872 Psalter
│   │   ├── flad_train.py                # Tesseract LSTM fine-tuning pipeline
│   │   ├── layout.py                    # Column segmentation & verse separator
│   │   └── myob.py                      # Orthodox NT PDF OCR processor
│   ├── review/                          # Local web inspection server (port 8765)
│   │   ├── corrections.csv              # Human-verified corrections
│   │   ├── index.html                   # Inspection web interface
│   │   └── server.py                    # Lightweight Python HTTP server
│   ├── sources/                         # Source-specific crawlers and parsers
│   │   ├── age_dataset.py               # AGE Parallel Dataset extractor
│   │   ├── betamasaheft_dillmann.py     # TraCES Dillmann TEI-XML parser
│   │   ├── flad_amharic.py              # 1872 Amharic Psalter extractor
│   │   ├── geezswitch.py                # GeezSwitch TSV processor
│   │   ├── hacohen_bible.py             # HaCohen Bible chapters crawler
│   │   ├── hacohen_psalter.py           # HaCohen 151 Psalms crawler
│   │   ├── hiyaw_lisan.py               # Hiyaw-Lisan 9,856 wordlist parser
│   │   ├── kidane_wold.py               # Kidane Wold Kifle typed glosses parser
│   │   ├── myob.py                      # Orthodox NT text extractor
│   │   └── wiktionary.py                # Kaikki Ge'ez Wiktextract parser
│   ├── tests/                           # Python unit & validation test suite
│   ├── tools/                           # Maintenance scripts & data expanders
│   │   ├── add_derived_nominal_forms.py # Nominal paradigms & root family generator
│   │   ├── benchmark_search.py          # SQLite FTS5 benchmark tool
│   │   ├── check_quotes.py              # Validate lesson quotes against the Bible
│   │   ├── course_outline.py            # Regenerates docs/COURSE.md
│   │   ├── extract_100k_words.py        # Pipeline expanding DB past 100k words
│   │   ├── fill_missing_meanings.py     # Fills missing meanings from related roots
│   │   ├── gen_reading_units.py         # Psalm reading lesson generator
│   │   └── translit_table.py            # Transliteration markdown generator
│   ├── build_db.py                      # Master SQLite compiler script
│   ├── requirements.txt                 # Python dependencies
│   ├── schema.sql                       # Master SQLite DDL schema
│   ├── sources.json                     # Registry of approved data sources
│   └── README.md                        # Pipeline developer guide
└── README.md                            # Main project README (this document)
```

---

## የት አገኛለሁ? • Where Do I Find...?

| Feature / System | Primary Implementation Files |
|---|---|
| **Learn Path & Course Roadmap** | [`app/app/(tabs)/index.tsx`](app/app/(tabs)/index.tsx), [`app/src/components/learn/`](app/src/components/learn/) |
| **Dictionary & FTS5 Search** | [`app/app/(tabs)/dictionary.tsx`](app/app/(tabs)/dictionary.tsx), [`app/src/db/content.ts`](app/src/db/content.ts) |
| **Translator & Interlinear Engine**| [`app/app/(tabs)/translate.tsx`](app/app/(tabs)/translate.tsx), [`app/src/engine/approximate.ts`](app/src/engine/approximate.ts) |
| **Grammar Engine & Conjugations** | [`app/src/engine/verbs.ts`](app/src/engine/verbs.ts), [`app/src/engine/commonGez.ts`](app/src/engine/commonGez.ts) |
| **Kids Minigames (7 Games)** | [`app/src/games/Games.tsx`](app/src/games/Games.tsx), [`app/src/games/data.ts`](app/src/games/data.ts) |
| **Camera OCR (Native Kotlin)** | [`app/modules/mezgebe-ocr/`](app/modules/mezgebe-ocr/), [`app/app/scan.tsx`](app/app/scan.tsx) |
| **Psalter Book Reader** | [`app/app/psalms/[n].tsx`](app/app/psalms/[n].tsx) |
| **Anbessie Mascot Component** | [`app/src/components/Anbessie.tsx`](app/src/components/Anbessie.tsx) |
| **Bundled Offline Database** | [`app/assets/db/mezgebe.db`](app/assets/db/mezgebe.db) |
| **Database Compiler Script** | [`pipeline/build_db.py`](pipeline/build_db.py), [`pipeline/schema.sql`](pipeline/schema.sql) |
| **Source Provenance & Licenses** | [`pipeline/sources.json`](pipeline/sources.json), [`docs/SOURCES.md`](docs/SOURCES.md) |
| **Human Review Tool (Port 8765)** | [`pipeline/review/server.py`](pipeline/review/server.py) |
| **Spaced Repetition (SM-2) Logic**| [`app/src/db/user.ts`](app/src/db/user.ts) |

---

## ለመጀመር • Getting Started

### ቅድመ-ሁኔታዎች • Prerequisites
- **Node.js**: `v20.x` or `v22.x+` (tested on Node `24.x`).
- **Package Manager**: `npm` (v10+) or `pnpm`.
- **Expo CLI & EAS CLI**: `npm install -g eas-cli`.
- **Java Development Kit (JDK)**: JDK 17 (required for Android Gradle builds).
- **Android Studio & SDK**: Android SDK Platform 34/35/36, Build-Tools 35.0.0+, CMake 3.22.1+, NDK 27+.
- **Python**: Python 3.11+ (required only if running the dataset pipeline).
- **Tesseract OCR 5**: (Optional, for running pipeline book OCR).

> [!IMPORTANT]
> **Why Expo Go cannot run Mezgebe:**
> Mezgebe incorporates a custom native C++/Kotlin module (`modules/mezgebe-ocr`) for on-device Tesseract processing, as well as native compiled SQLite with FTS5 flags. Therefore, **Expo Go cannot be used**. You must create a **Development Build** (`npx expo run:android` or `npx expo run:ios`).

---

### ደረጃ በደረጃ • Step-by-Step Setup

#### 1. Clone the repository
```bash
git clone https://github.com/akl-leul/geez-amharic-mezgebe.git
cd geez-amharic-mezgebe
```

#### 2. Install App Dependencies
```bash
cd app
npm install
```

#### 3. Run Development Build (Android)
Ensure an Android emulator is running or a physical device is connected with USB Debugging enabled:
```bash
npx expo run:android
```
*Note on Windows Builds:* Due to Windows `MAX_PATH` limitations with deeply nested React Native 0.88 C++ autolinked Fabric codegen directories, Android release compilation is ideally executed in **WSL2** or Linux.

#### 4. Run Development Build (iOS - macOS only)
```bash
npx expo run:ios
```

#### 5. Run Web Preview (Limited functionality)
```bash
npm run web
```
*(Note: Web uses in-browser SQLite with limited single-tab storage; OCR is stubbed on web).*

#### 6. Building a Standalone Release APK (64-Bit Only)
To produce an optimized 64-bit production release APK without EAS cloud servers:
```bash
cd android
./gradlew assembleRelease --console=plain
```
The compiled APK will be output to:
`app/android/app/build/outputs/apk/release/app-release.apk`
(or find our pre-built binary in [`dist/app-release-64bit.apk`](dist/app-release-64bit.apk)).

---

## የአካባቢ ተለዋዋጮች • Environment Variables

The core mobile app is completely self-contained and **does not require any environment variables** to function offline. 

If connecting optional cloud sync or testing development endpoints in future updates:

| Variable Name | Required? | Description | Example Value |
|---|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | ❌ No | Supabase backend URL for optional cloud progress sync | `https://xyzcompany.supabase.co` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | ❌ No | Supabase public anonymous API key | `eyJhbGciOi...` |
| `PYTHONUTF8` | ⚠️ Pipeline only | Enforces UTF-8 character handling on Windows cmd | `1` |
| `TESSDATA_PREFIX` | ⚠️ Pipeline only | Path to Tesseract training data directory | `C:\Program Files\Tesseract-OCR\tessdata` |

*(Never commit actual keys or production secrets to Git).*

---

## የመረጃ ቧንቧ መስመር • Data Pipeline

The pipeline transforms historic raw books, XML databases, and lexicons into the unified, indexed `mezgebe.db`.

```mermaid
flowchart LR
    A["Raw Sources<br/>(TEI XML / Scans / TSV)"] --> B["Python Extractors<br/>(pipeline/sources/*.py)"]
    B --> C["Standardized JSON<br/>(pipeline/out/*.json)"]
    C --> D["Review Queue<br/>(pipeline/review/server.py)"]
    D --> E["corrections.csv<br/>(Human verified)"]
    E --> F["pipeline/build_db.py"]
    F --> G["mezgebe.db<br/>(SQLite + FTS5)"]
    G --> H["app/assets/db/mezgebe.db"]
```

### Building the Database from Scratch

1. **Activate Python Environment:**
   ```bash
   cd pipeline
   python -m pip install -r requirements.txt
   ```
2. **Execute Source Extractions:**
   ```bash
   python -m sources.betamasaheft_dillmann --all
   python -m sources.kidane_wold
   python -m sources.hacohen_psalter
   python -m sources.age_dataset
   python -m sources.hiyaw_lisan
   python -m sources.wiktionary
   ```
3. **Run Master Database Compiler:**
   ```bash
   python build_db.py
   ```
   *Only approved sources passing the strict licensing allowlist in `pipeline/sources.json` will be bundled.*
4. **Deploy Database to App:**
   ```bash
   cp out/mezgebe.db ../app/assets/db/mezgebe.db
   ```
   *Note:* Whenever shipping a rebuilt database, remember to increment `CONTENT_DB` in [`app/app/_layout.tsx`](app/app/_layout.tsx) so user devices replace their cached copies.

### The Local Review Server (የግምገማ መድረክ)
For inspecting uncertain OCR verses and dictionary pairings:
```bash
python review/server.py
```
Open **`http://127.0.0.1:8765`** in your browser. Review decisions are recorded in `pipeline/review/corrections.csv` and automatically applied on subsequent database builds.

---

## የውሂብ ጎታ መዋቅር • Database Schema

The database architecture is defined in [`pipeline/schema.sql`](pipeline/schema.sql) and locked at **Schema Version 1** (documented in [`docs/SCHEMA.md`](docs/SCHEMA.md)).

```mermaid
erDiagram
    LEMMAS ||--o{ SENSES : "contains meanings"
    LEMMAS ||--o{ FORMS : "inflected variations"
    LEMMAS ||--o{ LEMMA_SOURCES : "provenance"
    ROOTS ||--o{ LEMMAS : "groups root family"
    SENTENCES ||--o{ TRANSLATIONS : "translated into"
    SENTENCES ||--o{ SENTENCE_TOKENS : "segmented into"
    SENTENCES ||--o{ EXAMPLES : "cites vocabulary"
    LEMMAS ||--o{ EXAMPLES : "exemplified in"
    COURSE_PARTS ||--o{ COURSE_UNITS : "contains"
    COURSE_UNITS ||--o{ GRAMMAR_LESSONS : "structures"

    LEMMAS {
        int id PK
        string headword_gez
        string search_gez
        string translit_lat
        string pos
        int root_id FK
        string meaning_am
        string meaning_en
    }
    FORMS {
        int id PK
        int lemma_id FK
        string form_gez
        string search_gez
        string grammar_tag
        string origin
    }
    SENSES {
        int id PK
        int lemma_id FK
        string definition_am
        string definition_en
        string definition_la
    }
    SENTENCES {
        int id PK
        string text_gez
        string search_gez
        string source_id
    }
    TRANSLATIONS {
        int id PK
        int sentence_id FK
        string lang
        string text
        int reviewed
    }
```

### Table Summary
1. **`db_meta`**: Key-value pairs tracking `schema_version`, build timestamp, and license notices.
2. **`sources`**: Registry of contributing source texts, citation references, and license attributions.
3. **`roots`**: Semitic triradical/quadriliteral root anchors (e.g. `ቅ-ድ-ስ`, `ወ-ለ-ደ`).
4. **`lemmas`**: Headwords, POS classifications, primary Amharic/English glosses, and transliterations.
5. **`lemma_sources`**: Granular provenance tracing every dictionary entry back to its physical page or TEI XML file.
6. **`forms`**: Complete catalog of attested and rule-generated inflected words (*ቀዳማይ፣ ካልዓይ፣ ቦዝ፣ ዘርፍ*).
7. **`senses`**: Numbered lexicographical meanings, Latin glosses, and cited literary phrases.
8. **`sentences`**: Parallel Ge'ez verses and sentences extracted from the Bible and liturgy.
9. **`sentence_refs`**: Dual-versification mapping engine (LXX-Rahlfs vs. Ludolf numbering).
10. **`translations`**: Verse-level translations in Amharic and English, with OCR review verification flags (`reviewed = 0/1`).
11. **`sentence_tokens`**: Word-level segmentations and token alignment scoring.
12. **`examples`**: Verified linkages connecting dictionary lemmas directly to real-world verse citations.
13. **`course_parts` & `course_units`**: 9 major pedagogical sections containing 137 course units.
14. **`grammar_lessons`**: Markdown content for lesson theory, simple summaries, and exercises.
15. **`quiz_items`**: Multiple-choice, matching, and sentence-ordering challenge definitions.
16. **`lemma_fts` & `sentence_fts`**: High-performance SQLite FTS5 virtual tables with homophone folding.

---

## የሰዋስው ሞተር • Grammar Engine

The grammar engine located in [`app/src/engine/`](app/src/engine/) is written in pure TypeScript with **zero external dependencies**. It powers the translator, lesson exercises, and dictionary form expander.

### Core Capabilities
- **Triradical Verb Conjugation ([`verbs.ts`](app/src/engine/verbs.ts)):** Generates complete verbal paradigms for:
  - **Type A (ቀተለ / ገብረ):** Basic transitive and intransitive forms.
  - **Type B (ቀደሰ):** Geminated/derived forms.
  - **Type C (ባረከ):** 1st-radical long-vowel forms.
  Across all 10 grammatical persons (*ውእቱ፣ ይእቲ፣ አንተ፣ አንቲ፣ አነ፣ ውእቶሙ፣ ውእቶን፣ አንትሙ፣ አንትን፣ ንሕነ*) and 5 core verb tenses:
  - *ቀዳማይ አንቀጽ* (Perfect)
  - *ካልዓይ አንቀጽ* (Imperfect)
  - *ሣልሳይ አንቀጽ* (Subjunctive/Jussive)
  - *ትእዛዝ* (Imperative)
  - *ቦዝ አንቀጽ* (Gerund)
- **Construct State & Phrase Parser ([`approximate.ts`](app/src/engine/approximate.ts)):**
  Translates Ge'ez construct state genitive phrases into natural Amharic word orders.
  - Pattern: `[Noun1_Construct] [Noun2]` ➔ `የ[Noun2] [Noun1]`
  - Example: `ወሉደ ሰብእ` (*wäludä säbʾ*) ➔ `የሰው ልጆች` ("Children of Humankind")
  - Example: `ቃለ እግዚአብሔር` (*qalä ʾǝgziʾabḥer*) ➔ `የእግዚአብሔር ቃል` ("Word of God")
- **Morphological Token Segmenter ([`analyzer.ts`](app/src/engine/analyzer.ts)):**
  Strips separable proclitics (በ-, ለ-, ከ-, ዘ-, እመ-, ወ-) and enclitics (-ኒ, -ሰ, -ሂ), mapping the internal residue to known lemma roots.

### Running Engine Verification Tests
The grammar engine is verified by a strict test suite that parses the canonical tables in [`docs/GRAMMAR.md`](docs/GRAMMAR.md):
```bash
cd app
npm test
```
All 26 engine tests must pass without regressions.

---

## የፊደል ንባብ ሞጁል • Offline OCR Module

The camera scan engine operates via the custom native module [`modules/mezgebe-ocr`](app/modules/mezgebe-ocr/).

### Technical Specifications
- **Engine Runtime:** Native Kotlin wrapping `cz.adaptech.tesseract4android:4.7.0` (compiled with Tesseract 5.3 & Leptonica 1.83).
- **Bundled Model:** Integer-quantized `tessdata_fast` Ethiopic model (`amh.bin`, 5.47 MB).
- **Memory Safe:** Bitmaps are dynamically downsampled in native memory based on device RAM constraints to eliminate `OutOfMemory` errors on 48–108 megapixel phone cameras.
- **Hardware Preprocessing:** Built-in Otsu adaptive binarization, contrast stretching, and EXIF orientation normalization (`ImagePreprocessor.kt`).
- **Dual Scan Modes:**
  1. **Line / Word Mode (`PSM_SINGLE_LINE`):** For reading single words or lines with a targeted bounding box (**Execution time: ≤ 1.0 second**).
  2. **Full Page Mode (`PSM_AUTO`):** For capturing entire book pages (**Execution time: ≤ 4.5 seconds**).
- **Offline Spell Correction:** Low-confidence OCR words are automatically passed through [`postCorrection.ts`](app/src/ocr/postCorrection.ts), querying SQLite's homophone-folded search keys to suggest immediate 1-tap correction chips.

---

## ፍጥነትና አፈጻጸም • Performance Benchmarks

Performance is rigorously profiled on low-end target hardware (Android 2–3 GB RAM devices running Hermes New Architecture).

| Metric | Target Budget | Measured Performance | Verification Status |
|---|---|---|---|
| **Course Path Scroll Rate** | 60 FPS | **58–60 FPS** | ✅ Met (FlashList virtual rows) |
| **Dictionary Keystroke Search** | < 100 ms | **< 45 ms** | ✅ Met (FTS5 + 150ms debounce) |
| **App Cold Startup** | < 2.5 s | **< 1.7 s** | ✅ Met (Hermes bytecode) |
| **Line OCR Scan** | < 1.0 s | **~ 0.82 s** | ✅ Met (Quantized fast model) |
| **Full Page OCR Scan** | < 5.0 s | **~ 3.4 s** | ✅ Met (Background IO Dispatcher) |
| **Memory Footprint** | < 150 MB | **~ 88 MB** | ✅ Met (Zero base64 image bridge) |

For detailed performance audit logs and Profiler screenshots, see [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) and [`docs/OCR_PERFORMANCE.md`](docs/OCR_PERFORMANCE.md).

---

## የቋንቋ አጠቃቀም • Localization & Ethiopic Fonts

### Localization Architecture
All visible user interface text is externalized into JSON dictionaries:
- Amharic (Default): [`app/i18n/am.json`](app/i18n/am.json)
- English: [`app/i18n/en.json`](app/i18n/en.json)

Strings are invoked via type-safe helpers. Adding a new UI string requires inserting the identical key in both `am.json` and `en.json`.

### Ethiopic Typography
- **Primary Font:** **Abyssinica SIL** (Open Font License) provides authentic manuscript-grade typography for classical Ge'ez fidel, vowel marks, and punctuation (፡ ፣ ፤ ፥ ፦ ። ፧ ፨).
- **Secondary Font:** **Noto Sans Ethiopic** ensures crisp modern legibility for UI labels and Amharic glosses.

---

## የትእዛዝ ማውጫ • Scripts Reference

### App Scripts (`app/package.json`)
```bash
npm start                # Start Expo development bundler
npm run android          # Run Android development build on connected device/emulator
npm run ios              # Run iOS development build in Xcode simulator
npm run web              # Start local web preview
npm test                 # Run engine unit tests (node --test)
npm run typecheck        # Check TypeScript strict typing (app + scripts)
npm run lint             # Run ESLint validation (expo lint)
npm run engine:coverage  # Measure grammar engine coverage against Psalter text
```

### Pipeline Commands (`pipeline/`)
```bash
python build_db.py                  # Compile production SQLite database (out/mezgebe.db)
python build_db.py --dev            # Build development DB including unverified sources
python review/server.py             # Start local web review portal on http://127.0.0.1:8765
python tools/benchmark_search.py    # Benchmark SQLite FTS5 query latency
python tools/course_outline.py      # Regenerate docs/COURSE.md from lesson files
python tools/extract_100k_words.py  # Run vocabulary extractor across corpus
python tools/translit_table.py      # Generate transliteration Markdown matrix
```

---

## ሙከራና ምርመራ • Testing Guide

### 1. App Unit Tests
The test runner tests the pure TypeScript grammatical logic, number converter, and spaced repetition math:
```bash
cd app
npm test
```

### 2. TypeScript Typechecking
```bash
cd app
npm run typecheck
```

### 3. Pipeline Automated Tests
Verifies extractor parsers, normalization fidelity, and schema constraints:
```bash
cd pipeline
python -m pytest -q
```

---

## ማሸግና መልቀቅ • Building and Releasing

### EAS Build Configuration (`app/eas.json`)
Mezgebe is configured for automated cloud builds with Expo Application Services (EAS):
- **Preview Profile (`preview`):** Generates standalone direct-installable APK files for internal testing without Google Play store submission.
- **Production Profile (`production`):** Generates signed Google Play Android App Bundles (`.aab`) with automatic version code increments.

```bash
# Build standalone preview APK in EAS cloud
eas build --platform android --profile preview

# Build production App Bundle for Google Play
eas build --platform android --profile production
```

### Content Database Updates
When releasing updated lexical entries or teacher-approved lessons:
1. Recompile database via `python pipeline/build_db.py`.
2. Copy `out/mezgebe.db` to `app/assets/db/mezgebe.db`.
3. Increment the `CONTENT_DB` constant in [`app/app/_layout.tsx`](app/app/_layout.tsx). On app startup, the client checks `CONTENT_DB > current_version` and cleanly migrates the SQLite file without deleting learner progress in `user.db`.

---

## የመረጃ ምንጮችና ፈቃዶች • Data Sources & Licensing

Mezgebe adheres to strict open-data ethics. Only works with verified permissive licenses or confirmed public domain status are shipped in production builds. (See [`docs/SOURCES.md`](docs/SOURCES.md)).

| Source | Creator / Authority | License Status | Role in Mezgebe |
|---|---|---|---|
| **Kidane Wold Kifle Lexicon** | Aleqa Kidane Wold Kifle (GFF Archive) | **CC BY-SA 4.0** | 13,000+ Amharic meanings and attested verb forms. |
| **Lexicon Linguae Aethiopicae**| August Dillmann (TraCES Project, Univ. Hamburg)| **CC BY-NC-SA 4.0** | Base headwords, Latin glosses, root families, citations. |
| **Ethiopic Psalter** | Digitized by Dr. Ran HaCohen | **Non-Commercial with Notice** | 2,535 verified Ge'ez verses and chapter mappings. |
| **AGE Dataset** | Ademtew & Birbo (2024) | **CC BY-SA 4.0** | Parallel Ge'ez-Amharic-English biblical corpus. |
| **Flad 1872 Amharic Psalter**| J. M. Flad (ULB Bonn scan) | **Public Domain** | Historical parallel Amharic psalm verses (OCR verified). |
| **Hiyaw-Lisan Wordlist** | Ge'ez Frontier Foundation | **CC BY-SA 4.0** | 9,800+ morphological headword entries. |
| **Wiktionary Ge'ez Dump** | Kaikki.org / Wikimedia | **CC BY-SA 4.0** | English definitions and grammatical tags. |

---

## የወደፊት እቅዶች • Roadmap

- [x] Complete 100% offline SQLite lexicon with 119k+ lemmas and FTS5 search.
- [x] Custom native Android OCR module (`mezgebe-ocr`) with fast integer model.
- [x] 137-unit structured pedagogical curriculum with Duolingo-style roadmap.
- [x] 7 offline educational minigames with SM-2 spaced repetition memory system.
- [x] Ge'ez construct state inversion and interlinear clause translator.
- [x] Standalone 64-bit APK compilation (`arm64-v8a`, `x86_64`).
- [ ] 🚧 **Audio Pronunciation Engine:** High-quality recordings of classical chant and pronunciation for all 267 fidel syllables.
- [ ] 🚧 **iOS Native OCR Port:** Port `MezgebeOcrModule` to Apple VisionKit / Swift for zero-latency iOS scanning.
- [ ] 🚧 **Teacher Review Web Portal:** Allow verified church educators to review and approve draft lessons via collaborative web interface.
- [ ] 🚧 **Quadriliteral & Irregular Verbs:** Expand morphological conjugator to handle weak laryngeal and quadriliteral stems.

---

## አስተዋጽዖ ማበርከት • Contributing

We welcome contributions from software developers, linguists, Ethiopian Church scholars, and educators!

### Code Guidelines
- **Strict TypeScript:** No `any` types; all database rows and grammatical states must be typed.
- **Zero Hardcoded Strings:** Every button, title, and prompt must use `i18n/am.json` and `i18n/en.json`.
- **Branch Naming:** `feature/your-feature-name` or `fix/issue-description`.
- **Commit Convention:** Use Conventional Commits (`feat: add verb stem IV`, `fix: correct construct inversion for n-nouns`).

### How Teachers Can Help
- Review draft lessons in [`pipeline/lessons/`](pipeline/lessons/) and flag linguistic errors.
- Validate Amharic translations in the review queue via `python pipeline/review/server.py`.

---

## የተለመዱ ችግሮች • Troubleshooting & FAQ

#### Q: Why does the camera scan fail on Expo Go?
**A:** `mezgebe-ocr` is a native Kotlin module wrapping native C++ binaries (`libtesseract.so`, `liblept.so`). Expo Go cannot run custom native modules. Build a development client using `npx expo run:android`.

#### Q: Ethiopic characters display as squares ("tofu") on Android.
**A:** Ensure custom font loading has completed before unmounting the splash screen. `app/_layout.tsx` guarantees that `AbyssinicaSIL` and `NotoSansEthiopic` are fully mounted before rendering UI views.

#### Q: Android build fails with "Filename longer than 260 characters" on Windows.
**A:** React Native 0.88 Fabric codegen generates deeply nested C++ paths. Enable Long Paths in Windows Registry or compile the Android binary using **WSL2** (`./gradlew assembleRelease`).

#### Q: How can I update the bundled database without losing user XP and streaks?
**A:** Mezgebe uses two distinct databases:
1. `mezgebe.db` (Read-only bundled content database).
2. `user.db` (Read/write user progress database stored in the app's persistent documents directory).
Updating `mezgebe.db` never touches or overwrites `user.db`.

---

## ምስጋናና ክብር • License, Credits & Acknowledgements

- **App Codebase:** Licensed under the [MIT License](app/LICENSE).
- **Lexical Content:** Released under [CC BY-NC-SA 4.0](docs/SOURCES.md) in compliance with the TraCES Dillmann Lexicon terms.
- **Fonts:** Abyssinica SIL and Noto Sans Ethiopic are distributed under the SIL Open Font License (OFL).
- **Special Thanks:**
  - The **Ge'ez Frontier Foundation** (GFF) for their decades of pioneering work digitizing Ethiopic literature and typing Kidane Wold Kifle's lexicon.
  - The **TraCES Project** (Hiob-Ludolf-Zentrum für Äthiopistik, Universität Hamburg) for digitizing Dillmann's *Lexicon Linguae Aethiopicae*.
  - **Dr. Ran HaCohen** (Tel Aviv University) for his accurate digitization of the Ethiopic Bible and Psalter.

---

## ደራሲና አድራሻ • Author & Contact

**Leul Ayfokru Kassahun (ልዑል አ. ካሳሁን)**  
- **Lead Developer & Maintainer:** Leul Ayfokru Kassahun
- **GitHub:** [@akl-leul](https://github.com/akl-leul)
- **Repository:** [geez-amharic-mezgebe](https://github.com/akl-leul/geez-amharic-mezgebe)
- **Phone:** `+251 963 889 227`
- **Telegram:** [@Leul_et](https://t.me/Leul_et)
- **Email:** `leul.a.kassahun@gmail.com`


---
*መዝገበ — ጥንታዊውን የግዕዝ ቋንቋ ለዘመናዊው ትውልድ!*
