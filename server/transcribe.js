import path from 'node:path';
import { pipeline, env } from '@huggingface/transformers';
import { dataDir } from './store.js';

env.cacheDir = path.join(dataDir, 'models');

let transcriberPromise = null;
let queue = Promise.resolve();

async function getTranscriber() {
  if (!transcriberPromise) {
    transcriberPromise = pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', { dtype: 'q8' }).catch((error) => {
      transcriberPromise = null;
      throw error;
    });
  }
  return transcriberPromise;
}

/**
 * Transcribe mono 16 kHz float samples. We limit clips to 3 minutes so one local transcription stays quick.
 */
export async function transcribeFloat32(samples) {
  if (!samples || samples.length < 800) throw new Error('Clip is too short.');
  if (samples.length > 16000 * 180) throw new Error('Clip is longer than 3 minutes.');
  const run = async () => {
    const transcriber = await getTranscriber();
    const result = await transcriber(samples, { sampling_rate: 16000, chunk_length_s: 30, stride_length_s: 5 });
    return String(result?.text || '').trim();
  };
  const next = queue.then(run, run);
  queue = next.catch(() => {});
  return next;
}

/**
 * Transcribe mono 16 kHz float samples sent from the browser as base64.
 */
export async function transcribeSamples(audioBase64) {
  const buffer = Buffer.from(String(audioBase64 || ''), 'base64');
  if (buffer.length < 3200) throw new Error('Clip is too short.');
  const sampleCount = Math.floor(buffer.length / 4);
  if (sampleCount > 16000 * 180) throw new Error('Clip is longer than 3 minutes.');
  const samples = new Float32Array(sampleCount);
  const view = new DataView(buffer.buffer, buffer.byteOffset, sampleCount * 4);
  for (let i = 0; i < sampleCount; i += 1) samples[i] = view.getFloat32(i * 4, true);
  return transcribeFloat32(samples);
}
