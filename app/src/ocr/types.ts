/** Camera scan OCR (Phase 6): Tesseract (tesseract.js) with the Ge'ez/Amharic `amh` model, fully offline. */
export interface OcrHandle {
  /** Start the engine and load the model now, so the first scan does not wait for it. */
  warm(): void;
  /** Recognise the text in an image (a data: URL or a file/http URL). Resolves to the raw OCR text. */
  recognize(image: string, onProgress?: (p: number) => void): Promise<string>;
}

/** Keep the Ge'ez lines of the OCR text: Ethiopic script, punctuation and spaces only; drop empty lines. */
export function cleanOcrText(raw: string): string {
  return raw
    .split(/\r?\n/u)
    .map((l) => l.replace(/[^ሀ-፿\s]/gu, " ").replace(/\s+/gu, " ").trim())
    .filter((l) => l.length > 1)
    .join("\n");
}
