// Reads spoken words from a video or audio file with the local speech reader.
// ffmpeg turns the clip into 16 kHz mono samples; Whisper comes from transcribe.js.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { transcribeFloat32 } from './transcribe.js';

const require = createRequire(import.meta.url);

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const MAX_BYTES = 40 * 1024 * 1024;
const SAMPLE_RATE = 16000;
const MAX_SECONDS = 180;

function ffmpegPath() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const installed = require('@ffmpeg-installer/ffmpeg');
    if (installed?.path) return installed.path;
  } catch {
    // Use ffmpeg from PATH when the npm binary is missing.
  }
  return 'ffmpeg';
}

function extractPcm(inputFile, maxSeconds, timeoutMs) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      ffmpegPath(),
      [
        '-hide_banner',
        '-loglevel', 'error',
        '-i', inputFile,
        '-vn',
        '-ac', '1',
        '-ar', String(SAMPLE_RATE),
        '-f', 'f32le',
        '-t', String(maxSeconds),
        'pipe:1'
      ],
      { stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const chunks = [];
    let total = 0;
    let done = false;
    const finish = (error, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    };
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // The process already stopped.
      }
      finish(new Error('Audio conversion took too long.'));
    }, timeoutMs);
    child.stdout.on('data', (chunk) => {
      total += chunk.length;
      if (total > SAMPLE_RATE * maxSeconds * 4 + 1024) return;
      chunks.push(chunk);
    });
    child.on('error', (error) => finish(error));
    child.on('close', (code) => {
      if (code !== 0) return finish(new Error(`ffmpeg stopped with code ${code}`));
      const buffer = Buffer.concat(chunks);
      const count = Math.floor(buffer.length / 4);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i += 1) samples[i] = buffer.readFloatLE(i * 4);
      return finish(null, samples);
    });
  });
}

// Turns a downloaded clip into a text transcript. Returns '' when the clip cannot be read.
async function transcribeMediaBuffer(buffer, { maxSeconds = MAX_SECONDS, timeoutMs = 90000 } = {}) {
  if (!buffer || buffer.length < 2000) return '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mise-audio-'));
  const inputFile = path.join(tmpDir, 'clip.bin');
  try {
    fs.writeFileSync(inputFile, buffer);
    const samples = await extractPcm(inputFile, maxSeconds, timeoutMs);
    if (!samples.length) return '';
    return await transcribeFloat32(samples);
  } catch (error) {
    console.error('Speech from video failed:', error?.message || error);
    return '';
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Temporary files are cleaned up by the system later.
    }
  }
}

// Downloads a public video or audio file link and reads the spoken words. Returns '' on any problem.
export async function transcribeMediaUrl(mediaUrl, options = {}) {
  if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) return '';
  if (/\.m3u8(\?|$)/i.test(mediaUrl)) return '';
  try {
    const res = await fetch(mediaUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'video/*,audio/*,*/*;q=0.8',
        ...(options.headers || {})
      },
      signal: AbortSignal.timeout(25000)
    });
    if (!res.ok) return '';
    if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) return '';
    const chunks = [];
    let total = 0;
    for await (const chunk of res.body) {
      total += chunk.length;
      if (total > MAX_BYTES) return '';
      chunks.push(Buffer.from(chunk));
    }
    return await transcribeMediaBuffer(Buffer.concat(chunks), options);
  } catch {
    return '';
  }
}

// Pulls a public video file link out of a post page, embed page or TikTok page.
export function findMediaUrl(html) {
  const text = String(html || '');
  const patterns = [
    /property="og:video(?::secure_url)?"\s+content="([^"]+)"/i,
    /content="([^"]+)"\s+property="og:video(?::secure_url)?"/i,
    /property="twitter:player:stream"\s+content="([^"]+)"/i,
    /<video[^>]+src="([^"]+)"/i,
    /"video_url":"((?:\\.|[^"\\])+)"/is,
    /"(?:playAddr|downloadAddr)":"((?:\\.|[^"\\])+)"/,
    /"play_addr":\{"url_list":\["((?:\\.|[^"\\])+)/
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    let raw = match[1];
    try {
      raw = JSON.parse(`"${raw}"`);
    } catch {
      raw = raw.replace(/\\u002F/g, '/').replace(/\\u0026/g, '&').replace(/\\\//g, '/');
    }
    raw = String(raw).replace(/&amp;/g, '&');
    if (/^https?:\/\//i.test(raw) && !/\.(jpe?g|png|webp|gif)(\?|$)/i.test(raw)) return raw;
  }
  return '';
}
