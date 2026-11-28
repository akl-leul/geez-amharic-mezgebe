/**
 * Web: tesseract.js runs directly in the page. Engine and model are served from public/ocr (same origin, offline once
 * loaded). The worker is created on first use and kept for later scans.
 */
import { forwardRef, useImperativeHandle, useRef } from "react";
import { createWorker, type Worker } from "tesseract.js";
import type { OcrHandle } from "./types";

export const OcrEngine = forwardRef<OcrHandle>(function OcrEngine(_props, ref) {
  const worker = useRef<Promise<Worker> | null>(null);
  const progress = useRef<((p: number) => void) | undefined>(undefined);
  const start = () => {
    worker.current ??= createWorker("amh", 1, {
      workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr", gzip: false, cacheMethod: "none",
      logger: (m) => { if (m.status === "recognizing text") progress.current?.(m.progress); },
    });
    return worker.current;
  };
  useImperativeHandle(ref, () => ({
    warm() { void start(); },
    async recognize(image, onProgress) {
      progress.current = onProgress;
      const w = await start();
      const { data } = await w.recognize(image);
      return data.text;
    },
  }), []);
  return null;
});
