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
  [require("../../assets/ocr/amh.traineddata"), "amh.traineddata"],
];
/* eslint-enable @typescript-eslint/no-require-imports */

const PAGE = `<!doctype html><html><head><meta charset="utf-8"></head><body><script src="tesseract.min.js"></script><script>
var workerP = null, current = 0;
function send(o){ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
function start(){
  workerP = workerP || Tesseract.createWorker('amh', 1, { workerPath: 'worker.min.js', corePath: '.', langPath: '.',
    gzip: false, cacheMethod: 'none', workerBlobURL: false,
    logger: function(m){ if (m.status === 'recognizing text') send({ id: current, progress: m.progress }); } });
  return workerP;
}
window.warm = function(){ start(); };
window.ocr = function(id, image){
  current = id;
  start().then(function(w){ return w.recognize(image); })
    .then(function(r){ send({ id: id, text: r.data.text }); })
    .catch(function(e){ send({ id: id, error: String(e && e.message || e) }); });
};
send({ ready: true });
</script></body></html>`;

async function prepare(): Promise<string> {
  const dir = new Directory(Paths.document, "ocr");
  if (!dir.exists) dir.create();
  for (const [mod, name] of FILES) {
    const target = new File(dir, name);
    if (target.exists) continue;
    const a = Asset.fromModule(mod);
    await a.downloadAsync();
    new File(a.localUri!).copy(target);
  }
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
    void prepare().then((u) => { setUri(u); setDirUri(new Directory(Paths.document, "ocr").uri); });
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
      await ready.current;
      const id = nextId.current++;
      return new Promise<string>((ok, fail) => {
        jobs.current.set(id, { ok, fail, progress: onProgress });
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
