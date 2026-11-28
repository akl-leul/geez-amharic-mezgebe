export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrWord {
  text: string;
  box: BoundingBox;
  confidence: number;
}

export interface OcrLine {
  text: string;
  box: BoundingBox;
  confidence: number;
  words?: OcrWord[];
}

export interface OcrTimings {
  preprocessMs: number;
  ocrMs: number;
  totalMs: number;
}

export interface OcrResult {
  text: string;
  lines: OcrLine[];
  words: OcrWord[];
  timings: OcrTimings;
}

export interface RecognizeOptions {
  mode?: "auto" | "single_block" | "single_line";
  cropRect?: BoundingBox;
  maxSide?: number;
}
