/**
 * Lightweight chroma from PCM: STFT magnitude folded into 12 pitch classes (A4 = 440 Hz).
 * Suitable for offline import pipelines (desktop / WASM decode).
 */

function hann(n: number, N: number): number {
  return 0.5 * (1 - Math.cos((2 * Math.PI * n) / (N - 1)));
}

function fftRadix2(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  let j = 0;
  for (let i = 1; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenR = Math.cos(ang);
    const wlenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1;
      let wi = 0;
      for (let k = 0; k < len / 2; k += 1) {
        const uR = real[i + k];
        const uI = imag[i + k];
        const vR = real[i + k + len / 2] * wr - imag[i + k + len / 2] * wi;
        const vI = real[i + k + len / 2] * wi + imag[i + k + len / 2] * wr;
        real[i + k] = uR + vR;
        imag[i + k] = uI + vI;
        real[i + k + len / 2] = uR - vR;
        imag[i + k + len / 2] = uI - vI;
        const nwr = wr * wlenR - wi * wlenI;
        wi = wr * wlenI + wi * wlenR;
        wr = nwr;
      }
    }
  }
}

function magnitudeSpectrum(pcm: Float32Array, sampleRate: number, fftSize: number): Float64Array {
  const mags = new Float64Array(fftSize / 2);
  const real = new Float64Array(fftSize);
  const imag = new Float64Array(fftSize);
  const half = fftSize / 2;
  for (let i = 0; i < fftSize; i += 1) {
    const s = i < pcm.length ? pcm[i] : 0;
    real[i] = s * hann(i, fftSize);
  }
  fftRadix2(real, imag);
  for (let k = 0; k < half; k += 1) {
    mags[k] = Math.hypot(real[k], imag[k]);
  }
  return mags;
}

/** MIDI note number for bin center frequency */
function binToMidi(k: number, sampleRate: number, fftSize: number): number {
  const f = (k * sampleRate) / fftSize;
  if (f <= 0) return -Infinity;
  return 69 + 12 * Math.log2(f / 440);
}

/**
 * Aggregate STFT frames into a length-12 chroma (C=0 .. B=11).
 */
export function chromaFromPCM(samples: Float32Array, sampleRate: number): number[] {
  const fftSize = 4096;
  const hop = 2048;
  const chroma = new Array(12).fill(0);
  if (samples.length < fftSize) {
    return chroma.map(() => 1 / 12);
  }

  let frames = 0;
  for (let start = 0; start + fftSize <= samples.length; start += hop) {
    const frame = samples.subarray(start, start + fftSize);
    const mags = magnitudeSpectrum(frame, sampleRate, fftSize);
    for (let k = 1; k < mags.length; k += 1) {
      const midi = binToMidi(k, sampleRate, fftSize);
      if (!Number.isFinite(midi)) continue;
      const pc = Math.round(midi) % 12;
      const idx = ((pc % 12) + 12) % 12;
      chroma[idx] += mags[k];
    }
    frames += 1;
  }
  if (frames === 0) return chroma.map(() => 1 / 12);
  for (let i = 0; i < 12; i += 1) chroma[i] /= frames;
  return chroma;
}
