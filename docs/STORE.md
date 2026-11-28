# Store listing and release checklist

This is a draft for the owner to review. Nothing has been submitted.

## Identity

| | |
|---|---|
| App name | ሐብል Habil |
| Package / bundle id | `com.aklleulhabil.app` (fixed after the first upload) |
| Version | 1.0.0 (version code and build number are set by EAS: `appVersionSource: remote`) |
| Category | Education |
| Price | Free, no in-app purchases, no ads |
| Audience | Children 7–14 and teenagers (Google Play: Families programme; App Store: Kids category, or 9+ outside it) |

## Short description (max 80 characters)

- **EN:** Learn Ge'ez offline: dictionary, translator, lessons and games.
- **AM:** ግዕዝን ያለ ኢንተርኔት ይማሩ፦ መዝገበ ቃላት፣ ተርጓሚ፣ ትምህርትና ጨዋታ።

## Full description

### English

Habil teaches Ge'ez, the classical language of Ethiopia and Eritrea, to children and students. Explanations are in Amharic and English.

- **Dictionary.** Search Ge'ez words with Amharic and English meanings, word forms and example sentences from the Psalms and other texts. Every entry names its source.
- **Translator.** Type or paste Ge'ez. Habil splits each word into its parts (root, prefixes, suffixes) and gives a rough Amharic reading.
- **Course.** 137 step-by-step units, from the fidel to reading the Psalms, with practice after every lesson.
- **Games.** Fidel and word games with Anbessie the lion, plus stars, XP and streaks.
- **Scan.** Photograph a printed Ge'ez page; the text is read on the phone and can be translated.
- **Offline and private.** No account, no ads, no tracking. Everything stays on the phone.

### አማርኛ

ሐብል የኢትዮጵያና የኤርትራ ጥንታዊ ቋንቋ የሆነውን ግዕዝን ለልጆችና ለተማሪዎች ያስተምራል። ማብራሪያዎቹ በአማርኛና በእንግሊዝኛ ናቸው።

- **መዝገበ ቃላት።** የግዕዝ ቃላትን ከአማርኛና ከእንግሊዝኛ ፍቺ፣ ከቃሉ ርባታ እና ከመዝሙረ ዳዊትና ከሌሎች መጻሕፍት ከተወሰዱ ምሳሌዎች ጋር ይፈልጉ። እያንዳንዱ መረጃ ምንጩን ይጠቅሳል።
- **ተርጓሚ።** የግዕዝ ጽሑፍ ይጻፉ ወይም ይለጥፉ። ሐብል እያንዳንዱን ቃል በክፍሎቹ (ሥር፣ ቅጥያዎች) ይከፍላል፤ ግምታዊ የአማርኛ ትርጉምም ይሰጣል።
- **ትምህርት።** ከፊደል እስከ መዝሙረ ዳዊት ንባብ የሚደርሱ 137 ደረጃ በደረጃ የሚሄዱ ክፍሎች። ከእያንዳንዱ ትምህርት በኋላ መለማመጃ አለ።
- **ጨዋታዎች።** ከአንበሴ ጋር የፊደልና የቃላት ጨዋታዎች፣ ከኮከቦች፣ ከXP እና ከተከታታይ ቀናት ሽልማት ጋር።
- **ቃኝ።** የታተመ የግዕዝ ገጽ ፎቶ ያንሡ፤ ጽሑፉ በስልኩ ላይ ይነበባል፣ ሊተረጎምም ይችላል።
- **ያለ ኢንተርኔትና በግላዊነት።** መለያ የለም፣ ማስታወቂያ የለም፣ ክትትል የለም። ሁሉም ነገር በስልኩ ላይ ይቀራል።

## Store forms

- **Data safety (Google Play) and App Privacy (Apple):** "No data collected" and "No data shared". This matches [PRIVACY.md](PRIVACY.md).
- **Permissions:**
  - camera, used only by Scan;
  - photo picker, which on Android 13+ needs no storage permission;
  - microphone and storage permissions are blocked in `app.json`.
- **Privacy policy URL:** the stores require a public page. Host `docs/PRIVACY.md`, for example on GitHub Pages, and add the contact address first.
- **Content rating:** no violence, user content, chat, location or purchases. It includes Christian scripture (Psalms, Gospels) as language texts.
- **Encryption:** none beyond the operating system's (`ITSAppUsesNonExemptEncryption: false`).

## Licences: owner decisions needed before publishing

- **Non-commercial sources** (Dillmann/Beta maṣāḥǝft CC-BY-NC-SA, HaCohen):
  - the app must stay free with no ads, as it is now;
  - a donation link could count as commercial; ask first.
- **Share-alike sources** (Kidane Wold Kifle, Wiktionary, Hiyaw-Lisan, AGE, CC-BY-SA):
  - the About screen credits them and names each licence;
  - the database is a collection, so each field keeps its source's licence.
- **Sources without a stated licence** (GeezSwitch data, myorthodoxbooks OCR): you accepted these on 2026-11-28 for use in the app. A store reviewer or rights holder can still object. Safer options:
  - ask the publishers for written permission before the public release; or
  - build the store version without these two sources (a `build_db` option to leave them out can be added).

## Screenshots needed

Phone screenshots at 1080×1920 or larger:

1. Learn tab with Anbessie
2. a lesson
3. a game with a combo
4. dictionary word page
5. translator with the analysis
6. Scan result

Take them from a preview build on a real phone, in Amharic and in English.

## Build commands

These need your own Expo account (`npx eas-cli@latest login`).

```powershell
npx eas-cli@latest build --profile preview --platform android
```

The command above produces an installable APK for testing on phones. It does not need Expo Go, and it starts faster.

```powershell
npx eas-cli@latest build --profile production --platform android
```

The command above produces an AAB for Google Play. iOS needs an Apple Developer account (99 USD/year) and `--platform ios`.
