import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router, Stack } from "expo-router";
import { Camera, Clock, Image as ImageIcon, Languages, RotateCcw } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Anbessie } from "../src/components/Anbessie";
import { Body, Button, Card, Label, Row, Screen } from "../src/components/ui";
import { useT } from "../src/i18n";
import { kvGet, kvSet } from "../src/db/user";
import { useFeedback } from "../src/feedback/feedback";
import { OcrEngine } from "../src/ocr/OcrEngine";
import { cleanOcrText, type OcrHandle } from "../src/ocr/types";
import { useTheme } from "../src/theme/tokens";

/**
 * Phase 6: scan a printed Ge'ez page with the camera (or pick a photo), read it with Tesseract offline, let the reader
 * correct the text, then open it in the translator. OCR is never trusted blindly: the text is editable.
 */
/** Longest side, in pixels, of the photo handed to the OCR (enough for printed text, much faster than full size). */
const MAX_SIDE = 1800;
const HISTORY_KEY = "scan_history", HISTORY_MAX = 10;
interface Scanned { text: string; at: number }

export default function Scan() {
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  const ocr = useRef<OcrHandle>(null);
  const [image, setImage] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const feedback = useFeedback();
  // the last scans, kept on this device only
  const [history, setHistory] = useState<Scanned[]>([]);
  useEffect(() => { void kvGet(HISTORY_KEY).then((v) => setHistory(v ? (JSON.parse(v) as Scanned[]) : [])); }, []);
  const remember = async (txt: string) => {
    const next = [{ text: txt, at: Date.now() }, ...history.filter((h) => h.text !== txt)].slice(0, HISTORY_MAX);
    setHistory(next);
    await kvSet(HISTORY_KEY, JSON.stringify(next));
  };
  // load the OCR engine and model while the reader is still pointing the camera
  useEffect(() => { const id = setTimeout(() => ocr.current?.warm(), 300); return () => clearTimeout(id); }, []);

  const pick = async (from: "camera" | "gallery") => {
    setError(null);
    const perm = from === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { setError(t("scan.permission")); return; }
    // Android offers a free crop after the photo: reading only the text area is faster and cleaner.
    // (iOS only crops to a square, so it is not used there.)
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, allowsEditing: Platform.OS === "android" };
    const r = from === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    setImage(a.uri);
    setText("");
    setProgress(0);
    try {
      // phone photos are 12–50 megapixels; Tesseract needs far less for print, and fewer pixels read much faster
      const long = Math.max(a.width ?? 0, a.height ?? 0);
      const ctx = ImageManipulator.manipulate(a.uri);
      if (long > MAX_SIDE) ctx.resize((a.width ?? 0) >= (a.height ?? 0) ? { width: MAX_SIDE } : { height: MAX_SIDE });
      const small = await (await ctx.renderAsync()).saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
      const src = small.base64 ? `data:image/jpeg;base64,${small.base64}` : small.uri;
      const raw = await ocr.current!.recognize(src, (p) => setProgress(p));
      const clean = cleanOcrText(raw);
      setText(clean);
      if (!clean) { setError(t("scan.none")); feedback("wrong"); } else { feedback("correct"); void remember(clean); }
    } catch (e) {
      setError(`${t("scan.error")} (${String((e as Error).message ?? e)})`);
    } finally {
      setProgress(null);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t("scan.title") }} />
      <OcrEngine ref={ocr} />
      <Anbessie size={110} mood={progress !== null ? "think" : error ? "sad" : text ? "cheer" : "wave"}
        say={progress !== null ? t("scan.reading") : error ? undefined : text ? t("games.correct") : t("scan.hint")} />
      <Row wrap>
        <Button icon={Camera} title={t("scan.camera")} onPress={() => void pick("camera")} disabled={progress !== null} />
        <Button kind="ghost" icon={ImageIcon} title={t("scan.gallery")} onPress={() => void pick("gallery")} disabled={progress !== null} />
      </Row>
      {image ? (
        <Image source={{ uri: image }} accessibilityLabel={t("scan.title")}
          style={{ width: "100%", height: 260, borderRadius: radius.md, backgroundColor: c.surfaceAlt }} resizeMode="contain" />
      ) : null}
      {progress !== null ? (
        <View style={{ gap: 6 }}>
          <Body muted>{`${t("scan.reading")} ${Math.round(progress * 100)}%`}</Body>
          <View style={{ height: 8, backgroundColor: c.line, borderRadius: radius.pill, overflow: "hidden" }}
            accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
            <View style={{ height: "100%", width: `${Math.round(progress * 100)}%`, backgroundColor: c.accent }} />
          </View>
        </View>
      ) : null}
      {error ? <Body style={{ color: c.bad }}>{error}</Body> : null}
      {text ? (
        <Card>
          <Label>{t("scan.result")}</Label>
          <Body muted>{t("scan.check")}</Body>
          <TextInput value={text} onChangeText={setText} multiline accessibilityLabel={t("scan.result")}
            style={{ minHeight: 120, borderWidth: 1, borderColor: c.line, borderRadius: radius.md, padding: 12, color: c.ink,
              backgroundColor: c.surface, fontFamily: fonts.geez, fontSize: size.geez, textAlignVertical: "top" }} />
          <Row wrap>
            <Button icon={Languages} title={t("scan.translate")} onPress={() => router.push({ pathname: "/translate", params: { text } })} />
            <Button kind="ghost" icon={RotateCcw} title={t("scan.again")} onPress={() => { setImage(null); setText(""); setError(null); }} />
          </Row>
        </Card>
      ) : null}
      {!text && history.length ? (
        <Card>
          <Label>{t("scan.history")}</Label>
          {history.map((h) => (
            <Pressable key={h.at} accessibilityRole="button" onPress={() => router.push({ pathname: "/translate", params: { text: h.text } })}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, borderTopWidth: 1, borderTopColor: c.line }}>
              <Clock size={16} color={c.muted} />
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.geez, fontSize: size.body + 2, color: c.ink }}>{h.text.split(/\n/u)[0]}</Text>
              <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>{new Date(h.at).toLocaleDateString()}</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
