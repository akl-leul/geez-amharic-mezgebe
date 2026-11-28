/**
 * Phones: tesseract.js in a hidden WebView. On first use the engine files (assets/ocr, stored as .bin so Metro does not
 * bundle them as code) are copied with their real names into <documents>/ocr next to a small HTML page, which the
 * WebView opens from disk; nothing is downloaded. The page posts progress and results back as JSON messages.
 * NOTE: written for iOS/Android but not yet run on a device (needs a phone or emulator to verify).
 */
import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ComponentType, type Ref } from "react";
import { View } from "react-native";
import { WebView as RNWebView, type WebViewMessageEvent } from "react-native-webview";
import type { OcrHandle } from "./types";

/** The props this screen uses. react-native-webview's own types resolve to `never` with this project's React types. */
interface WebViewRef { injectJavaScript(js: string): void }
const WebView = RNWebView as unknown as ComponentType<{
  ref?: Ref<WebViewRef>; source: { uri: string }; originWhitelist?: string[]; onMessage?: (e: WebViewMessageEvent) => void;
  javaScriptEnabled?: boolean; allowFileAccess?: boolean; allowFileAccessFromFileURLs?: boolean;
  allowUniversalAccessFromFileURLs?: boolean; allowingReadAccessToURL?: string;
}>;

/* eslint-disable @typescript-eslint/no-require-imports -- bundled assets are loaded with require() in Expo */
const FILES: [number, string][] = [
  [require("../../assets/ocr/tesseract.bin"), "tesseract.min.js"],
  [require("../../assets/ocr/worker.bin"), "worker.min.js"],
  [require("../../assets/ocr/core-lstm.bin"), "tesseract-core-lstm.wasm.js"],
  [require("../../assets/ocr/core-simd-lstm.bin"), "tesseract-core-simd-lstm.wasm.js"],
  [require("../../assets/ocr/amh.bin"), "amh.traineddata"],
];
/* eslint-enable @typescript-eslint/no-require-imports */

const OCR_VERSION = 2; // Bumped to force updating to fast integer model on device

const PAGE = `<!doctype html><html><head><meta charset="utf-8"></head><body><script src="tesseract.min.js"></script><script>
var workerP = null, current = 0;
function send(o){ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
function start(){
  if (!workerP) {
    workerP = Tesseract.createWorker('amh', 1, {
      workerPath: 'worker.min.js',
      corePath: '.',
      langPath: '.',
      gzip: false,
      cacheMethod: 'none',
      workerBlobURL: false,
      logger: function(m){ if (m.status === 'recognizing text') send({ id: current, progress: m.progress }); }
    });
  }
  return workerP;
}
window.warm = function(){ start(); };
window.ocr = function(id, image){
  current = id;
  start()
    .then(function(w){ return w.recognize(image); })
    .then(function(r){ send({ id: id, text: r.data.text }); })
    .catch(function(e){ send({ id: id, error: String(e && e.message || e) }); });
};
send({ ready: true });
</script></body></html>`;

async function prepare(): Promise<string> {
  const dir = new Directory(Paths.document, "ocr");
  if (!dir.exists) dir.create();
  const versionFile = new File(dir, "version.txt");
  const currentVersion = versionFile.exists ? await versionFile.text() : "";
  const needUpdate = currentVersion !== String(OCR_VERSION);

  for (const [mod, name] of FILES) {
    const target = new File(dir, name);
    if (target.exists && !needUpdate) continue;
    try {
      const a = Asset.fromModule(mod);
      if (!a.localUri) {
        await a.downloadAsync();
      }
      if (a.localUri) {
        if (target.exists) target.delete();
        new File(a.localUri).copy(target);
      }
    } catch (err) {
      console.warn(`[OCR] Note: Could not copy asset ${name}:`, err);
      if (!target.exists) {
        throw err;
      }
    }
  }
  if (!versionFile.exists) versionFile.create();
  versionFile.write(String(OCR_VERSION));

  const page = new File(dir, "ocr.html");
  if (!page.exists) page.create();
  page.write(PAGE);
  return page.uri;
}

export const OcrEngine = forwardRef<OcrHandle>(function OcrEngine(_props, ref) {
  const [uri, setUri] = useState<string | null>(null);
  const [dirUri, setDirUri] = useState<string | undefined>(undefined);
  const web = useRef<WebViewRef>(null);
  const ready = useRef<Promise<void> | null>(null);
  const resolveReady = useRef<() => void>(() => undefined);
  const jobs = useRef(new Map<number, { ok: (t: string) => void; fail: (e: Error) => void; progress?: (p: number) => void }>());
  const nextId = useRef(1);

  useEffect(() => {
    ready.current = new Promise((r) => { resolveReady.current = r; });
    void prepare()
      .then((u) => {
        setUri(u);
        setDirUri(new Directory(Paths.document, "ocr").uri);
      })
      .catch((err) => {
        console.warn("[OCR] Prepare error:", err);
      });
  }, []);

  const onMessage = (e: WebViewMessageEvent) => {
    const m = JSON.parse(e.nativeEvent.data) as { ready?: boolean; id?: number; progress?: number; text?: string; error?: string };
    if (m.ready) { resolveReady.current(); return; }
    const job = m.id ? jobs.current.get(m.id) : undefined;
    if (!job) return;
    if (m.progress !== undefined) job.progress?.(m.progress);
    if (m.text !== undefined) { jobs.current.delete(m.id!); job.ok(m.text); }
    if (m.error !== undefined) { jobs.current.delete(m.id!); job.fail(new Error(m.error)); }
  };

  useImperativeHandle(ref, () => ({
    warm() { void ready.current?.then(() => web.current?.injectJavaScript("window.warm(); true;")); },
    async recognize(image, onProgress) {
      // Avoid hanging forever if engine fails to report ready
      const readyTimeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("OCR engine timed out during startup")), 15000)
      );
      await Promise.race([ready.current, readyTimeout]);

      const id = nextId.current++;
      return new Promise<string>((ok, fail) => {
        // Recognition timeout
        const jobTimer = setTimeout(() => {
          jobs.current.delete(id);
          fail(new Error("OCR recognition timed out"));
        }, 30000);

        jobs.current.set(id, {
          ok: (txt) => { clearTimeout(jobTimer); ok(txt); },
          fail: (err) => { clearTimeout(jobTimer); fail(err); },
          progress: onProgress,
        });
        web.current?.injectJavaScript(`window.ocr(${id}, ${JSON.stringify(image)}); true;`);
      });
    },
  }), []);

  if (!uri) return null;
  return (
    <View style={{ width: 0, height: 0, overflow: "hidden" }}>
      <WebView ref={web} source={{ uri }} originWhitelist={["*"]} onMessage={onMessage} javaScriptEnabled
        allowFileAccess allowFileAccessFromFileURLs allowUniversalAccessFromFileURLs allowingReadAccessToURL={dirUri} />
    </View>
  );
});
