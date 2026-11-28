import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, Stack } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import {
  Camera,
  Clock,
  Image as ImageIcon,
  Languages,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { init, recognize, cancel, isNativeOcrAvailable, type OcrResult } from "mezgebe-ocr";
import { Anbessie, type Mood } from "../src/components/Anbessie";
import { Body, Button, Card, Chip, Label, Row, Screen } from "../src/components/ui";
import { useT } from "../src/i18n";
import { kvGet, kvSet } from "../src/db/user";
import { useFeedback } from "../src/feedback/feedback";
import { OcrEngine } from "../src/ocr/OcrEngine";
import { cleanOcrText, type OcrHandle } from "../src/ocr/types";
import { postCorrectOcrWords, type WordCorrection } from "../src/ocr/postCorrection";
import { useTheme } from "../src/theme/tokens";

const HISTORY_KEY = "scan_history";
const HISTORY_MAX = 10;
interface Scanned {
  text: string;
  at: number;
}

const MINI_QUIZZES = [
  { prompt: "ሰላም", question: "የዚህ ቃል ትርጉም ምንድን ነው?", options: ["Peace / ሰላም", "King / ንጉሥ", "House / ቤት"], answer: "Peace / ሰላም" },
  { prompt: "ንጉሥ", question: "የዚህ ቃል ትርጉም ምንድን ነው?", options: ["King / ንጉሥ", "Star / ኮከብ", "Way / መንገድ"], answer: "King / ንጉሥ" },
  { prompt: "ፀሐይ", question: "የዚህ ቃል ትርጉም ምንድን ነው?", options: ["Sun / ፀሐይ", "Water / ማይ", "Fire / እሳት"], answer: "Sun / ፀሐይ" },
  { prompt: "ቤት", question: "የዚህ ቃል ትርጉም ምንድን ነው?", options: ["House / ቤት", "Tree / ዛፍ", "Mountain / ደብር"], answer: "House / ቤት" },
  { prompt: "ማይ", question: "የዚህ ቃል ትርጉም ምንድን ነው?", options: ["Water / ውሃ", "Bread / ኅብስት", "Earth / ምድር"], answer: "Water / ውሃ" },
  { prompt: "ብርሃን", question: "የዚህ ቃል ትርጉም ምንድን ነው?", options: ["Light / ብርሃን", "Dark / ጨለማ", "Wind / ነፋስ"], answer: "Light / ብርሃን" },
];

export default function Scan() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  const fallbackOcr = useRef<OcrHandle>(null);

  const [image, setImage] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [corrections, setCorrections] = useState<WordCorrection[]>([]);
  const [timings, setTimings] = useState<{ totalMs: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const feedback = useFeedback();

  // Interactive mini-game during loading
  const [activeQuiz, setActiveQuiz] = useState<(typeof MINI_QUIZZES)[0] | null>(null);
  const [quizAnswered, setQuizAnswered] = useState<string | null>(null);
  const [mascotTapMood, setMascotTapMood] = useState<Mood | null>(null);

  // History state
  const [history, setHistory] = useState<Scanned[]>([]);
  useEffect(() => {
    void kvGet(HISTORY_KEY).then((v) => setHistory(v ? (JSON.parse(v) as Scanned[]) : []));
  }, []);

  const remember = async (txt: string) => {
    const next = [{ text: txt, at: Date.now() }, ...history.filter((h) => h.text !== txt)].slice(
      0,
      HISTORY_MAX
    );
    setHistory(next);
    await kvSet(HISTORY_KEY, JSON.stringify(next));
  };

  // Pre-warm OCR engine in the background
  useEffect(() => {
    void init();
    const id = setTimeout(() => fallbackOcr.current?.warm(), 300);
    return () => clearTimeout(id);
  }, []);

  // Process a selected or captured image asset
  const processAsset = async (a: ImagePicker.ImagePickerAsset) => {
    setImage(a.uri);
    setText("");
    setProgress(0.1);
    setActiveQuiz(MINI_QUIZZES[Math.floor(Math.random() * MINI_QUIZZES.length)]);
    setQuizAnswered(null);
    setMascotTapMood(null);

    const startTime = Date.now();

    try {
      // Downscale phone camera photo (often 12-50 MP) so longest side is ~960px.
      // This drops pixel count by >12x, keeping recognition fast while retaining crisp Ethiopic characters.
      const MAX_OCR_SIDE = 960;
      const long = Math.max(a.width ?? 0, a.height ?? 0);
      const manip = ImageManipulator.manipulate(a.uri);
      if (long > MAX_OCR_SIDE) {
        manip.resize(
          (a.width ?? 0) >= (a.height ?? 0)
            ? { width: MAX_OCR_SIDE }
            : { height: MAX_OCR_SIDE }
        );
      }
      const rendered = await manip.renderAsync();
      const small = await rendered.saveAsync({
        compress: 0.85,
        format: SaveFormat.JPEG,
        base64: true,
      });
      const ocrSource = small.base64 ? `data:image/jpeg;base64,${small.base64}` : small.uri;

      let raw = "";
      let words: { text: string; confidence: number }[] = [];

      if (isNativeOcrAvailable()) {
        const result: OcrResult = await recognize(small.uri, {
          mode: "auto",
          maxSide: MAX_OCR_SIDE,
        });
        raw = result.text;
        words = result.words;
        setTimings({ totalMs: result.timings.totalMs });
      } else {
        // Fallback to optimized WebView engine
        raw = await fallbackOcr.current!.recognize(ocrSource, (p) => setProgress(p));
        setTimings({ totalMs: Date.now() - startTime });
      }

      const clean = cleanOcrText(raw);
      setText(clean);

      if (!clean) {
        setError(t("scan.none"));
        feedback("wrong");
      } else {
        feedback("correct");
        void remember(clean);

        // Run offline dictionary post-correction
        if (words.length > 0) {
          void postCorrectOcrWords(db, words).then((corr) => {
            const withSuggestions = corr.filter((c) => c.suggestions.length > 0);
            setCorrections(withSuggestions);
          });
        }
      }
    } catch (e) {
      setError(`${t("scan.error")} (${String((e as Error).message ?? e)})`);
    } finally {
      setProgress(null);
    }
  };

  // Recover camera image on Android if OS killed Activity during camera capture
  useEffect(() => {
    if (Platform.OS === "android") {
      void ImagePicker.getPendingResultAsync().then((res) => {
        if (res && "assets" in res && !res.canceled && res.assets && res.assets[0]) {
          void processAsset(res.assets[0]);
        }
      });
    }
  }, []);

  const handleCancel = () => {
    cancel();
    setProgress(null);
    setError(null);
    setActiveQuiz(null);
    setQuizAnswered(null);
    setMascotTapMood(null);
  };

  const handleMascotTap = () => {
    const moods: Mood[] = ["roar", "laugh", "cheer"];
    const sounds: ("roar" | "laugh" | "celebrate")[] = ["roar", "laugh", "celebrate"];
    const idx = Math.floor(Math.random() * moods.length);
    setMascotTapMood(moods[idx]);
    feedback(sounds[idx]);
  };

  const handleQuizAnswer = (opt: string) => {
    if (quizAnswered) return;
    setQuizAnswered(opt);
    if (opt === activeQuiz?.answer) {
      feedback("correct");
      setMascotTapMood("cheer");
    } else {
      feedback("wrong");
      setMascotTapMood("sad");
    }
  };

  const pick = async (from: "camera" | "gallery") => {
    setError(null);
    setTimings(null);
    setCorrections([]);
    const perm =
      from === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(t("scan.permission"));
      return;
    }

    // Use moderate quality (0.6) and avoid external crop activity on Android to prevent OS low-memory termination
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      quality: 0.6,
      allowsEditing: false,
    };
    const r =
      from === "camera"
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets[0]) return;

    await processAsset(r.assets[0]);
  };

  const applyCorrection = (original: string, replacement: string) => {
    setText((prev) => prev.replace(original, replacement));
    setCorrections((prev) => prev.filter((c) => c.original !== original));
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t("scan.title") }} />
      <OcrEngine ref={fallbackOcr} />

      <Anbessie
        size={110}
        mood={
          mascotTapMood ??
          (progress !== null ? "think" : error ? "sad" : text ? "cheer" : "wave")
        }
        say={
          progress !== null
            ? (mascotTapMood === "roar"
                ? "ግሣፅ! ግዕዝ ቀላል ነው!"
                : mascotTapMood === "laugh"
                ? "ሀሀሀ! በጣም ጎበዝ ነህ!"
                : mascotTapMood === "cheer"
                ? "ጎበዝ! ቀጥል!"
                : "እያነበብኩ ነው... ንካኝ ወይም ጥያቄውን መልስ!")
            : error
            ? undefined
            : text
            ? t("games.correct")
            : t("scan.hint")
        }
        onPress={handleMascotTap}
      />

      <Row wrap>
        <Button
          icon={Camera}
          title={t("scan.camera")}
          onPress={() => void pick("camera")}
          disabled={progress !== null}
        />
        <Button
          kind="ghost"
          icon={ImageIcon}
          title={t("scan.gallery")}
          onPress={() => void pick("gallery")}
          disabled={progress !== null}
        />
      </Row>

      {image ? (
        <Image
          source={{ uri: image }}
          accessibilityLabel={t("scan.title")}
          style={{
            width: "100%",
            height: 240,
            borderRadius: radius.md,
            backgroundColor: c.surfaceAlt,
          }}
          resizeMode="contain"
        />
      ) : null}

      {/* Progress & Cancel */}
      {progress !== null ? (
        <View style={{ gap: 8, marginVertical: 6 }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Body muted>{t("scan.reading")}</Body>
            <Pressable
              onPress={handleCancel}
              accessibilityRole="button"
              accessibilityLabel="Cancel scan"
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <X size={15} color={c.bad} />
              <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: c.bad }}>ሰርዝ</Text>
            </Pressable>
          </Row>
          <View
            style={{
              height: 8,
              backgroundColor: c.line,
              borderRadius: radius.pill,
              overflow: "hidden",
            }}>
            <View
              style={{
                height: "100%",
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: c.accent,
              }}
            />
          </View>
        </View>
      ) : null}

      {/* Interactive Quick Mini-Quiz while OCR is reading */}
      {progress !== null && activeQuiz ? (
        <Card style={{ borderColor: c.accent, backgroundColor: c.surfaceAlt, marginVertical: 6 }}>
          <Row style={{ alignItems: "center", gap: 6 }}>
            <Sparkles size={16} color={c.accent} />
            <Label>እስኪነበብ ድረስ እንጫወት! • Quick Riddle</Label>
          </Row>
          <View style={{ alignItems: "center", marginVertical: 6 }}>
            <Text style={{ fontFamily: fonts.geez, fontSize: 32, color: c.ink, fontWeight: "bold" }}>
              {activeQuiz.prompt}
            </Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: 14, color: c.muted, marginTop: 2 }}>
              {activeQuiz.question}
            </Text>
          </View>
          <Row wrap style={{ justifyContent: "center", gap: 8 }}>
            {activeQuiz.options.map((opt) => {
              const isSelected = quizAnswered === opt;
              const isCorrect = opt === activeQuiz.answer;
              const bgColor = quizAnswered
                ? isCorrect
                  ? c.ok
                  : isSelected
                  ? c.bad
                  : c.surface
                : c.surface;
              const textColor = quizAnswered && (isCorrect || isSelected) ? "#FFFFFF" : c.ink;

              return (
                <Pressable
                  key={opt}
                  onPress={() => handleQuizAnswer(opt)}
                  disabled={quizAnswered !== null}
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: radius.pill,
                    backgroundColor: bgColor,
                    borderWidth: 1.5,
                    borderColor: quizAnswered && isCorrect ? c.ok : c.line,
                  }}>
                  <Text style={{ fontFamily: fonts.uiBold, fontSize: 14, color: textColor }}>
                    {opt}
                  </Text>
                </Pressable>
              );
            })}
          </Row>
          {quizAnswered ? (
            <Text
              style={{
                fontFamily: fonts.ui,
                fontSize: 13,
                textAlign: "center",
                color: quizAnswered === activeQuiz.answer ? c.ok : c.bad,
                marginTop: 6,
              }}>
              {quizAnswered === activeQuiz.answer ? "ጎበዝ! ትክክል ነው!" : `ትክክለኛው መልስ: ${activeQuiz.answer}`}
            </Text>
          ) : null}
        </Card>
      ) : null}

      {/* Timing Tag */}
      {timings ? (
        <Row style={{ alignItems: "center", gap: 6 }}>
          <Zap size={14} color={c.ok} />
          <Text style={{ fontFamily: fonts.ui, fontSize: 13, color: c.ok }}>
            {`ተጠናቋል • ${timings.totalMs}ms`}
          </Text>
        </Row>
      ) : null}

      {error ? <Body style={{ color: c.bad }}>{error}</Body> : null}

      {/* Dictionary Spelling Suggestions */}
      {corrections.length > 0 ? (
        <Card style={{ borderColor: c.accent }}>
          <Row style={{ alignItems: "center", gap: 6 }}>
            <Sparkles size={16} color={c.accent} />
            <Label>የመዝገበ ቃላት ጥቆማዎች • Dictionary Suggestions</Label>
          </Row>
          <Row wrap>
            {corrections.slice(0, 4).map((corr) => (
              <View key={corr.original} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Text style={{ fontFamily: fonts.geez, fontSize: 14, color: c.muted }}>
                  {corr.original}:
                </Text>
                {corr.suggestions.map((sug) => (
                  <Chip
                    key={sug}
                    text={sug}
                    geez
                    onPress={() => applyCorrection(corr.original, sug)}
                  />
                ))}
              </View>
            ))}
          </Row>
        </Card>
      ) : null}

      {text ? (
        <Card>
          <Label>{t("scan.result")}</Label>
          <Body muted>{t("scan.check")}</Body>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            accessibilityLabel={t("scan.result")}
            style={{
              minHeight: 120,
              borderWidth: 1,
              borderColor: c.line,
              borderRadius: radius.md,
              padding: 12,
              color: c.ink,
              backgroundColor: c.surface,
              fontFamily: fonts.geez,
              fontSize: size.geez,
              textAlignVertical: "top",
            }}
          />
          <Row wrap>
            <Button
              icon={Languages}
              title={t("scan.translate")}
              onPress={() => router.push({ pathname: "/translate", params: { text } })}
            />
            <Button
              kind="ghost"
              icon={RotateCcw}
              title={t("scan.again")}
              onPress={() => {
                setImage(null);
                setText("");
                setError(null);
                setTimings(null);
                setCorrections([]);
              }}
            />
          </Row>
        </Card>
      ) : null}

      {!text && history.length ? (
        <Card>
          <Label>{t("scan.history")}</Label>
          {history.map((h) => (
            <Pressable
              key={h.at}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/translate", params: { text: h.text } })}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                minHeight: 48,
                borderTopWidth: 1,
                borderTopColor: c.line,
              }}>
              <Clock size={16} color={c.muted} />
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontFamily: fonts.geez,
                  fontSize: size.body + 2,
                  color: c.ink,
                }}>
                {h.text.split(/\n/u)[0]}
              </Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>
                {new Date(h.at).toLocaleDateString()}
              </Text>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
