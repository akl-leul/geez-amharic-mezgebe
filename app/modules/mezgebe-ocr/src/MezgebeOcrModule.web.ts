import type { OcrResult, RecognizeOptions, BoundingBox } from "./types";

export default {
  async init(): Promise<boolean> {
    return true;
  },

  async recognize(_imageUri: string, _options?: RecognizeOptions): Promise<OcrResult> {
    return {
      text: "",
      lines: [],
      words: [],
      timings: { preprocessMs: 0, ocrMs: 0, totalMs: 0 },
    };
  },

  async recognizeRegion(_imageUri: string, _rect: BoundingBox): Promise<OcrResult> {
    return {
      text: "",
      lines: [],
      words: [],
      timings: { preprocessMs: 0, ocrMs: 0, totalMs: 0 },
    };
  },

  cancel(): void {},
};
