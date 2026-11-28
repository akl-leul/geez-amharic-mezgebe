# መዝገበ • Mobile App Developer Guide (`/app`)

This directory contains the cross-platform React Native / Expo mobile application for **Mezgebe (ሐብል Habil)**.

---

## 🛠️ Tech Stack & Real Versions

- **Framework**: Expo SDK `58.1.0` (Development Client)
- **Core Engine**: React Native `0.88.1` (Fabric New Architecture, Hermes Engine)
- **Language**: TypeScript `~6.0.3` (Strict mode)
- **Navigation**: Expo Router `~58.0.33` (Typed file-based routing)
- **Offline Storage**: `expo-sqlite ~58.0.18` (FTS5 enabled)
- **State Store**: Zustand `^5.1.0`
- **List Recycler**: `@shopify/flash-list ^2.3.3`
- **Animations**: `react-native-reanimated 4.7.1`
- **Native Module**: `modules/mezgebe-ocr` (`cz.adaptech.tesseract4android:4.7.0`)

---

## 📁 Application Architecture

```text
app/
├── android/                         # Autolinked native Android Gradle project
├── app/                             # Expo Router screens
│   ├── (tabs)/                      # Main navigation tabs
│   │   ├── _layout.tsx              # Tab bar setup & icon binding
│   │   ├── dictionary.tsx           # Lexicon search & FTS5 queries
│   │   ├── games.tsx                # Kids games list
│   │   ├── index.tsx                # Learn path with FlashList virtualization
│   │   ├── settings.tsx             # Theme, audio, and language toggles
│   │   └── translate.tsx            # Sentence translator & interlinear parser
│   ├── kids/[game].tsx              # Dynamic game router
│   ├── learn/[slug].tsx             # Lesson reader & quiz runner
│   ├── psalms/[n].tsx               # Psalter chapter reader
│   ├── word/[id].tsx                # Detailed lexical card & forms
│   ├── about.tsx                    # Bibliography and legal notices
│   ├── grammar.tsx                  # Traditional ሰዋስው reference tables
│   ├── lists.tsx                    # Bookmarks and custom study lists
│   ├── mascot.tsx                   # Anbessie animation showcase
│   ├── parent.tsx                   # Parent/teacher dashboard
│   ├── scan.tsx                     # Native camera OCR screen
│   └── _layout.tsx                  # App root, DB init & font provider
├── assets/
│   ├── db/mezgebe.db                # Bundled SQLite database (~80 MB)
│   ├── fonts/                       # AbyssinicaSIL & NotoSansEthiopic
│   ├── ocr/amh.bin                  # Quantized Ethiopic LSTM model (5.47 MB)
│   └── sounds/                      # Audio effects (roar.wav, laugh.wav)
├── i18n/
│   ├── am.json                      # አማርኛ strings
│   └── en.json                      # English strings
├── modules/mezgebe-ocr/             # Custom native Kotlin OCR module
└── src/
    ├── components/                  # UI kit, Anbessie, LessonBody, FlashList items
    ├── db/                          # SQLite query runners (content.ts & user.ts)
    ├── engine/                      # Morphological rules (verbs, nouns, approximate)
    ├── games/                       # 7 interactive games (Games.tsx & data.ts)
    ├── ocr/                         # OCR engine client & spell corrector
    ├── store/                       # Zustand store (useUserStore.ts)
    └── theme/                       # Color tokens and design constants
```

---

## 💾 State Management & Persistence

The app isolates static knowledge from dynamic student telemetry using two SQLite databases:

1. **`assets/db/mezgebe.db` (Content Database - Read Only):**
   - Contains 119,800+ dictionary lemmas, attested verbal conjugations, and parallel verses.
   - Initialized on cold start via `openDatabaseAsync('mezgebe.db')`.
   - Replaced only when `CONTENT_DB` version constant is bumped in `app/_layout.tsx`.

2. **`user.db` (Learner State - Read/Write):**
   - Persisted in the app's document directory (`expo-file-system`).
   - Tracks study streaks, XP points, star ratings, lesson unlock status, and **SM-2 spaced repetition** flashcard intervals.
   - Synchronized reactively with Zustand store `useUserStore`.

---

## 🧩 How to Add a New Screen

1. Create a new route file in `app/`:
   ```tsx
   // app/my-new-screen.tsx
   import React from 'react';
   import { View, Text } from 'react-native';
   import { t } from '@/i18n';

   export default function MyNewScreen() {
     return (
       <View style={{ flex: 1, padding: 16 }}>
         <Text>{t('my_new_title')}</Text>
       </View>
     );
   }
   ```
2. Add the corresponding localized strings to both `i18n/am.json` and `i18n/en.json`.
3. Navigate from any screen using typed routes:
   ```tsx
   import { useRouter } from 'expo-router';
   const router = useRouter();
   router.push('/my-new-screen');
   ```

---

## 🎮 How to Add a New Kids Game

1. Define the game ID in `src/games/Games.tsx`:
   ```typescript
   export const GAME_LIST: GameId[] = [
     "fidel", "match", "quiz", "cards", "build", "order", "fill", "newgame"
   ];
   ```
2. Implement the game UI and logic in `src/games/Games.tsx` wrapped with `<GameShell>`:
   ```tsx
   function NewGameComponent({ onFinish }: { onFinish: (stars: number) => void }) {
     return (
       <GameShell title={t('games.newgame')} onFinish={onFinish}>
         {/* Game content */}
       </GameShell>
     );
   }
   ```
3. Register the query logic in `src/games/data.ts` to pull random vocabulary or sentences from `mezgebe.db`.
4. Register the new game card in `app/(tabs)/games.tsx`.

---

## 🏃 Running and Testing

```bash
# Start development client
npx expo run:android

# Run unit tests
npm test

# Check TypeScript strict typing
npm run typecheck

# Lint codebase
npm run lint
```
