function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Decode an audio or video file in the browser, mix to mono and resample to 16 kHz.
 * The server speech reader accepts 16 kHz mono float samples (base64).
 */
export async function audioFileToPcmBase64(file, { maxSeconds = 180, maxBytes = 24 * 1024 * 1024 } = {}) {
  if (!file) throw new Error('Choose an audio or video file first.');
  if (file.size > maxBytes) throw new Error('That file is too large. Choose a clip under 24 MB.');
  const type = String(file.type || '').toLowerCase();
  if (type && !/^audio\/|^video\//.test(type)) {
    throw new Error('Choose an audio or video file, such as MP3, WAV, M4A, WebM or MP4.');
  }

  const buffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AudioCtx || !OfflineCtx) {
    throw new Error('This browser cannot read audio clips. Paste the recipe text instead.');
  }

  const ctx = new AudioCtx();
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(buffer.slice(0));
  } catch {
    throw new Error('We could not read the sound in that file. Try an MP3, WAV, M4A or MP4 clip, or paste the transcript.');
  } finally {
    ctx.close?.().catch(() => {});
  }

  if (!decoded || !decoded.duration) throw new Error('That clip looks empty.');
  if (decoded.duration > maxSeconds + 0.5) {
    throw new Error(`Keep audio clips under ${Math.round(maxSeconds / 60)} minutes. For longer videos, paste the recipe text.`);
  }

  const sampleRate = 16000;
  const frameCount = Math.max(1, Math.ceil(Math.min(decoded.duration, maxSeconds) * sampleRate));
  const offline = new OfflineCtx(1, frameCount, sampleRate);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0);
  // Float32 samples: each value is four bytes, little-endian on all platforms Chrome supports.
  const bytes = new Uint8Array(samples.length * 4);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i += 1) view.setFloat32(i * 4, samples[i], true);
  return bytesToBase64(bytes);
}
