// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The offline dictionary ships as a prebuilt SQLite file (assets/db/mezgebe.db), built by /pipeline.
config.resolver.assetExts.push("db");
// expo-sqlite on web runs from WebAssembly.
config.resolver.assetExts.push("wasm");
// Camera scan (Phase 6): the Tesseract engine and Ge'ez model ship as assets (assets/ocr), copied next to an HTML page
// on the phone and run in a WebView. The engine scripts are stored as .bin so Metro does not treat them as app code.
config.resolver.assetExts.push("bin", "traineddata");
// expo-sqlite on web needs SharedArrayBuffer, which requires these two headers (dev server only;
// a deployed web build must send them too).
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  middleware(req, res, next);
};

module.exports = config;
