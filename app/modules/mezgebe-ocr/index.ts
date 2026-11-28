import { requireNativeModule, Platform } from "expo-modules-core";
import type { OcrResult, RecognizeOptions, BoundingBox } from "./src/types";

export * from "./src/types";

let NativeModule: any = null;

try {
  if (Platform.OS === "android" || Platform.OS === "ios") {
    NativeModule = requireNativeModule("MezgebeOcr");
  }
} catch {
  // Falls back to JS/WebView implementation when not running custom native dev client
  NativeModule = null;
}

export const isNativeOcrAvailable = (): boolean => !!NativeModule;

/** Pre-warm the Tesseract engine on background native thread. */
export async function init(): Promise<boolean> {
  if (NativeModule?.init) {
    return await NativeModule.init();
  }
  return false;
}

/** Recognize full page or cropped text offline. Target ≤ 5.0s on low-end device. */
export async function recognize(imageUri: string, options: RecognizeOptions = {}): Promise<OcrResult> {
  if (NativeModule?.recognize) {
    return await NativeModule.recognize(imageUri, options);
  }
  throw new Error("Native OCR module is not compiled in this environment. Use fallback.");
}

/** Recognize a single line or selected region offline. Target ≤ 1.0s. */
export async function recognizeRegion(imageUri: string, rect: BoundingBox): Promise<OcrResult> {
  if (NativeModule?.recognizeRegion) {
    return await NativeModule.recognizeRegion(imageUri, rect);
  }
  return await recognize(imageUri, { mode: "single_line", cropRect: rect });
}

/** Cancel any currently active OCR background job. */
export function cancel(): void {
  if (NativeModule?.cancel) {
    NativeModule.cancel();
  }
}
