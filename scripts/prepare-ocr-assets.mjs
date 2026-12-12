import { copyFile, mkdir } from "node:fs/promises";

const output = new URL("../public/ocr/", import.meta.url);
const packages = new URL("../node_modules/", import.meta.url);
const assets = {
  "pdf.worker.min.mjs": "pdfjs-dist/build/pdf.worker.min.mjs",
  "worker.min.js": "tesseract.js/dist/worker.min.js",
  "tesseract-core-lstm.wasm.js": "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "chi_sim.traineddata.gz": "@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz",
  "eng.traineddata.gz": "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
};

await mkdir(output, { recursive: true });
await Promise.all(Object.entries(assets).map(([name, source]) =>
  copyFile(new URL(source, packages), new URL(name, output))
));
