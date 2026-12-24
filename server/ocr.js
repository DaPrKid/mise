import fs from 'node:fs';
import path from 'node:path';
import { createWorker } from 'tesseract.js';
import { dataDir } from './store.js';

// Keep the OCR language file inside the app data folder, not in the project root.
const cacheDir = process.env.OCR_CACHE_DIR || path.join(dataDir, 'ocr-cache');

let workerPromise = null;
let queue = Promise.resolve();

async function getWorker() {
  if (!workerPromise) {
    fs.mkdirSync(cacheDir, { recursive: true });
    workerPromise = createWorker('eng', 1, { cachePath: cacheDir }).catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

export async function readTextFromImage(buffer) {
  const run = async () => {
    const worker = await getWorker();
    const { data } = await worker.recognize(buffer);
    return String(data?.text || '');
  };
  const next = queue.then(run, run);
  queue = next.catch(() => {});
  return next;
}
