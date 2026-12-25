// Reads spoken words from a video or audio file with the local speech reader.
// ffmpeg turns the clip into 16 kHz mono samples; Whisper comes from transcribe.js.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { transcribeFloat32 } from './transcribe.js';
import { safeFetch } from './safeUrl.js';

const require = createRequire(import.meta.url);

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const MEDIA_HEADERS = { 'User-Agent': BROWSER_UA, Accept: 'video/*,audio/*,*/*;q=0.8' };
const MAX_BYTES = 60 * 1024 * 1024;
const SAMPLE_RATE = 16000;
const MAX_SECONDS = 420;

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
async function transcribeMediaBuffer(buffer, { maxSeconds = MAX_SECONDS, timeoutMs = 240000 } = {}) {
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

async function readBodyLimited(res, maxBytes) {
  if (!res.body) {
    const buffer = Buffer.from(await res.arrayBuffer());
    return buffer.length > maxBytes ? null : buffer;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body) {
    total += chunk.length;
    if (total > maxBytes) return null;
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function parseHlsAttributes(text) {
  const attrs = {};
  for (const match of String(text || '').matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)) {
    attrs[match[1]] = match[2].replace(/^"|"$/g, '');
  }
  return attrs;
}

function pickHlsVariant(masterText, baseUrl) {
  const lines = String(masterText || '').split(/\r?\n/);
  let best = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!/^#EXT-X-STREAM-INF/i.test(line)) continue;
    const attrs = parseHlsAttributes(line.slice(line.indexOf(':') + 1));
    const bandwidth = Number(attrs.BANDWIDTH || attrs['AVERAGE-BANDWIDTH'] || 0);
    let uri = '';
    for (let j = i + 1; j < lines.length; j += 1) {
      const next = lines[j].trim();
      if (!next) continue;
      if (/^#EXT-X-STREAM-INF/i.test(next)) break;
      if (!next.startsWith('#')) {
        uri = next;
        break;
      }
    }
    if (uri && (!best || bandwidth > best.bandwidth)) best = { uri, bandwidth };
  }
  if (!best) return '';
  try {
    return new URL(best.uri, baseUrl).href;
  } catch {
    return '';
  }
}

async function fetchPlaylist(playlistUrl, headers) {
  try {
    const res = await safeFetch(
      playlistUrl,
      {
        headers: {
          ...MEDIA_HEADERS,
          Accept: 'application/vnd.apple.mpegurl,application/x-mpegURL,*/*',
          ...headers
        }
      },
      15000
    );
    if (!res.ok) return null;
    const text = (await res.text()).slice(0, 400000);
    if (!text || !/#EXTM3U/i.test(text)) return null;
    return { text, url: res.miseUrl || playlistUrl };
  } catch {
    return null;
  }
}

// Reads a public stream playlist (.m3u8) as small video pieces, so stream links work like plain video links.
async function downloadHlsBuffer(mediaUrl, headers, maxBytes, maxSeconds) {
  let playlist = await fetchPlaylist(mediaUrl, headers);
  if (!playlist) return null;
  if (/#EXT-X-STREAM-INF/i.test(playlist.text)) {
    const variantUrl = pickHlsVariant(playlist.text, playlist.url || mediaUrl);
    if (!variantUrl) return null;
    playlist = await fetchPlaylist(variantUrl, headers);
    if (!playlist) return null;
  }
  if (/#EXT-X-KEY:[^\n]*METHOD=(?!NONE)/i.test(playlist.text)) return null; // Encrypted streams need another tool.
  const fetchSegment = async (uri, remaining) => {
    let target;
    try {
      target = new URL(uri, playlist.url || mediaUrl).href;
    } catch {
      return null;
    }
    if (!/^https?:\/\//i.test(target)) return null;
    const res = await safeFetch(target, { headers: { ...MEDIA_HEADERS, ...headers } }, 20000);
    if (!res.ok) return null;
    if (Number(res.headers.get('content-length') || 0) > remaining) return null;
    return readBodyLimited(res, remaining);
  };

  const parts = [];
  let total = 0;
  let duration = 0;
  let pendingSeconds = 0;
  let mapFetched = false;
  for (const rawLine of playlist.text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF:')) {
      const seconds = Number.parseFloat(line.slice(8));
      pendingSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
      continue;
    }
    if (/^#EXT-X-MAP:/i.test(line)) {
      if (mapFetched) continue;
      const attrs = parseHlsAttributes(line.slice(line.indexOf(':') + 1));
      if (!attrs.URI) return null;
      const chunk = await fetchSegment(attrs.URI, maxBytes - total);
      if (!chunk) return null;
      parts.push(chunk);
      total += chunk.length;
      mapFetched = true;
      continue;
    }
    if (line.startsWith('#')) continue;
    if (duration >= maxSeconds || total >= maxBytes) break;
    const chunk = await fetchSegment(line, maxBytes - total);
    if (!chunk) return null;
    parts.push(chunk);
    total += chunk.length;
    duration += pendingSeconds || 5;
    pendingSeconds = 0;
  }
  return parts.length ? Buffer.concat(parts) : null;
}

// Downloads a public video, audio or stream link and reads the spoken words. Returns '' on any problem.
export async function transcribeMediaUrl(mediaUrl, options = {}) {
  if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) return '';
  const { headers = {}, maxSeconds = MAX_SECONDS, timeoutMs = 240000 } = options;
  try {
    if (/\.m3u8(?:[?#]|$)/i.test(mediaUrl)) {
      const buffer = await downloadHlsBuffer(mediaUrl, headers, MAX_BYTES, maxSeconds);
      return buffer ? await transcribeMediaBuffer(buffer, { maxSeconds, timeoutMs }) : '';
    }
    const res = await safeFetch(mediaUrl, { headers: { ...MEDIA_HEADERS, ...headers } }, 25000);
    if (!res.ok) return '';
    if (Number(res.headers.get('content-length') || 0) > MAX_BYTES) return '';
    const buffer = await readBodyLimited(res, MAX_BYTES);
    if (!buffer) return '';
    return await transcribeMediaBuffer(buffer, { maxSeconds, timeoutMs });
  } catch {
    return '';
  }
}

// Pulls a public video, audio or stream file link out of a post page, embed page or video page.
export function findMediaUrl(html) {
  const text = String(html || '');
  const patterns = [
    /property="og:video(?::secure_url|:url)?"\s+content="([^"]+)"/i,
    /content="([^"]+)"\s+property="og:video(?::secure_url|:url)?"/i,
    /property="twitter:player:stream"\s+content="([^"]+)"/i,
    /<video[^>]+src="([^"]+)"/i,
    /<source[^>]+src="([^"]+)"/i,
    /"video_url":"((?:\\.|[^"\\])+)"/is,
    /"contentUrl"\s*:\s*"((?:\\.|[^"\\])+)"/i,
    /"streamUrl"\s*:\s*"((?:\\.|[^"\\])+)"/i,
    /"hls"\s*:\s*\{\s*"cdns"\s*:\s*\{[^}]*?"url"\s*:\s*"((?:\\.|[^"\\])+)"/i,
    /"progressive"\s*:\s*\[\s*\{[^}]*?"url"\s*:\s*"((?:\\.|[^"\\])+)"/i,
    /"(?:playAddr|downloadAddr)":"((?:\\.|[^"\\])+)"/,
    /"play_addr":\{"url_list":\["((?:\\.|[^"\\])+)/,
    /"((?:https?:)?\\?\/\\?\/[^"\\\s]+?\.(?:mp4|webm|m3u8|mov)(?:\?[^"\\\s]*)?)"/i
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
    raw = String(raw).replace(/&amp;/g, '&').trim();
    if (raw.startsWith('//')) raw = `https:${raw}`;
    if (/^https?:\/\//i.test(raw) && !/\.(jpe?g|png|webp|gif)(\?|$)/i.test(raw)) return raw;
  }
  return '';
}
