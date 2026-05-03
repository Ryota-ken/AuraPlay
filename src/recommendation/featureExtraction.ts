/**
 * On-import feature extraction: RMS energy, chroma → key (Krumhansl–Schmuckler),
 * BPM via Essentia.js WASM when available, else autocorrelation onset envelope.
 * Genre: caller supplies user tag or folder-based fallback.
 */

import { chromaFromPCM } from "./chroma.js";
import { estimateKeyFromChroma } from "./krumhanslSchmuckler.js";
import type { ExtractedFeatures } from "./types.js";

/** RMS amplitude average in [0,1]-ish (relative to float PCM) */
export function computeRmsEnergy(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    sum += s * s;
  }
  return Math.sqrt(sum / samples.length);
}

/** Simple "danceability" proxy: periodicity strength of onset envelope (0..1) */
export function computeDanceabilityProxy(samples: Float32Array, sampleRate: number): number {
  const flux = onsetStrengthEnvelope(samples, sampleRate);
  if (flux.length < 4) return 0.5;
  const ac = autocorr(flux);
  const hopSec = 512 / sampleRate;
  const minLag = Math.max(1, Math.floor(60 / 180 / hopSec));
  const maxLag = Math.max(minLag + 1, Math.floor(60 / 60 / hopSec));
  const peak = maxPeakInRange(ac, minLag, maxLag);
  return Math.min(1, Math.max(0, peak));
}

function onsetStrengthEnvelope(samples: Float32Array, sampleRate: number): Float64Array {
  const frame = 2048;
  const hop = 512;
  const out: number[] = [];
  let prevMag = 0;
  for (let i = 0; i + frame <= samples.length; i += hop) {
    let mag = 0;
    for (let j = 0; j < frame; j += 1) {
      const s = samples[i + j];
      mag += s * s;
    }
    mag = Math.sqrt(mag / frame);
    const flux = Math.max(0, mag - prevMag);
    prevMag = mag;
    out.push(flux);
  }
  return Float64Array.from(out);
}

function autocorr(x: Float64Array): Float64Array {
  const n = x.length;
  const mean = x.reduce((s, v) => s + v, 0) / n;
  const c = new Float64Array(n);
  for (let lag = 0; lag < n; lag += 1) {
    let s = 0;
    for (let i = 0; i < n - lag; i += 1) s += (x[i] - mean) * (x[i + lag] - mean);
    c[lag] = s / (n - lag);
  }
  return c;
}

function maxPeakInRange(ac: Float64Array, minLag: number, maxLag: number): number {
  let m = 0;
  const hi = Math.min(maxLag, ac.length - 1);
  const lo = Math.max(1, minLag);
  for (let i = lo; i <= hi; i += 1) m = Math.max(m, ac[i]);
  return m / (ac[0] + 1e-9);
}

/**
 * BPM via peak lag of onset autocorrelation (fallback when Essentia WASM unavailable).
 */
export function estimateBpmAutocorr(samples: Float32Array, sampleRate: number): number | null {
  const flux = onsetStrengthEnvelope(samples, sampleRate);
  if (flux.length < 8) return null;
  const ac = autocorr(flux);
  const hopSec = 512 / sampleRate;
  const minLag = Math.max(1, Math.floor(60 / 200 / hopSec));
  const maxLag = Math.max(minLag + 1, Math.floor(60 / 60 / hopSec));
  let bestLag = minLag;
  let best = -1;
  for (let lag = minLag; lag <= Math.min(maxLag, ac.length - 1); lag += 1) {
    if (ac[lag] > best) {
      best = ac[lag];
      bestLag = lag;
    }
  }
  const bpm = (60 * sampleRate) / (512 * bestLag);
  if (!Number.isFinite(bpm)) return null;
  return Math.round(clamp(bpm, 60, 200));
}

/**
 * Try Essentia.js WASM Percival BPM estimator; falls back to autocorrelation.
 * No network: load WASM from your app bundle (essentia.js distribution).
 */
export async function extractBpmEssentiaOrFallback(
  samples: Float32Array,
  sampleRate: number
): Promise<number | null> {
  try {
    const essMod = await import("essentia.js");
    const EssentiaCtor = essMod.Essentia;
    const wasmFactory = essMod.EssentiaWASM as unknown;
    if (typeof wasmFactory === "function") {
      const wasmApi = await (wasmFactory as () => Promise<{ vectorFromArray?: (a: Float32Array) => unknown }>)();
      const ess = new EssentiaCtor(wasmApi);
      const vector = wasmApi.vectorFromArray ? wasmApi.vectorFromArray(samples) : samples;
      const res = ess.PercivalBpmEstimator(vector);
      if (typeof res.bpm === "number" && Number.isFinite(res.bpm)) return Math.round(res.bpm);
    }
  } catch {
    /* Essentia WASM not installed or not bundled in the app binary */
  }
  return estimateBpmAutocorr(samples, sampleRate);
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

/** Derive genre from folder path segment (fallback) */
export function genreFromPath(path: string): string {
  const parts = path.split(/[/\\]/).filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 2] ?? "unknown";
  return "unknown";
}

export interface ExtractFromAudioBufferOptions {
  /** User-supplied genre tag overrides folder heuristic */
  genreTag?: string;
  filePathForGenre?: string;
}

/**
 * Run full extraction on decoded mono/stereo AudioBuffer (use channel 0 or downmix).
 */
export async function extractFeaturesFromAudioBuffer(
  buffer: AudioBuffer,
  options?: ExtractFromAudioBufferOptions
): Promise<ExtractedFeatures> {
  const samples = downmixToMono(buffer);
  const energy = computeRmsEnergy(samples);
  const chroma = chromaFromPCM(samples, buffer.sampleRate);
  const key = estimateKeyFromChroma(chroma);
  const bpm = await extractBpmEssentiaOrFallback(samples, buffer.sampleRate);
  const danceability = computeDanceabilityProxy(samples, buffer.sampleRate);
  const rawGenre =
    options?.genreTag ??
    (options?.filePathForGenre ? genreFromPath(options.filePathForGenre) : "unknown");
  const genre = rawGenre.trim().toLowerCase() || "unknown";

  return {
    bpm,
    energy,
    danceability,
    key,
    genre
  };
}

function downmixToMono(buffer: AudioBuffer): Float32Array {
  const n = buffer.length;
  const ch = buffer.numberOfChannels;
  if (ch === 1) return buffer.getChannelData(0).slice();
  const out = new Float32Array(n);
  for (let c = 0; c < ch; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < n; i += 1) out[i] += data[i] / ch;
  }
  return out;
}
