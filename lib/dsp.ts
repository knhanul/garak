/** 브라우저와 작업자가 함께 쓰는 신호 처리. 외부 의존 없음. */

/** 구간별 최대 진폭(0~255). hop 초마다 한 값. */
export function peaks(x: Float32Array, rate: number, hop = 0.02): number[] {
  const n = Math.round(rate * hop), out: number[] = [];
  let top = 1e-6;
  for (let i = 0; i < x.length; i += n) {
    let m = 0;
    for (let j = i; j < Math.min(i + n, x.length); j++) { const v = Math.abs(x[j]); if (v > m) m = v; }
    out.push(m); if (m > top) top = m;
  }
  return out.map(v => Math.round((v / top) * 255));
}

/**
 * YIN 기반 단선율 음높이 추정. A4(440Hz) 기준 센트, 신뢰할 수 없으면 null.
 * 독주용이다. 합주나 잡음 구간은 null 로 남긴다.
 */
export function pitchTrack(x: Float32Array, rate: number, hop = 0.01, fmin = 90, fmax = 1700, threshold = 0.15): (number | null)[] {
  const step = Math.max(1, Math.floor(rate / 16000)), sr = rate / step;
  const y = new Float32Array(Math.floor(x.length / step));
  for (let i = 0; i < y.length; i++) { let s = 0; for (let k = 0; k < step; k++) s += x[i * step + k]; y[i] = s / step; }
  const maxLag = Math.ceil(sr / fmin), minLag = Math.max(2, Math.floor(sr / fmax)), win = Math.round(sr * 0.025);
  let global = 0; for (let i = 0; i < y.length; i++) global = Math.max(global, Math.abs(y[i]));
  const d = new Float32Array(maxLag + 2), out: (number | null)[] = [];
  const frames = Math.ceil(x.length / rate / hop);
  for (let f = 0; f < frames; f++) {
    const c = Math.round(f * hop * sr), s = c - ((win + maxLag) >> 1);
    if (s < 0 || s + win + maxLag + 1 >= y.length) { out.push(null); continue; }
    let e = 0; for (let i = 0; i < win; i++) e += y[s + i] * y[s + i];
    if (Math.sqrt(e / win) < global * 0.02) { out.push(null); continue; }
    let run = 0, best = -1; d[0] = 1;
    for (let lag = 1; lag <= maxLag; lag++) {
      let sum = 0;
      for (let i = 0; i < win; i++) { const t = y[s + i] - y[s + i + lag]; sum += t * t; }
      run += sum; d[lag] = run > 0 ? (sum * lag) / run : 1;
    }
    for (let lag = minLag; lag < maxLag; lag++) {
      if (d[lag] < threshold) { while (lag + 1 < maxLag && d[lag + 1] < d[lag]) lag++; best = lag; break; }
    }
    if (best < 0) { out.push(null); continue; }
    const a = d[best - 1], b = d[best], g = d[best + 1], den = a - 2 * b + g;
    const lag = best + (Math.abs(den) > 1e-9 ? (a - g) / (2 * den) : 0);
    out.push(Math.round(1200 * Math.log2(sr / lag / 440)));
  }
  return cleanPitch(out);
}

/** 옥타브로 잘못 뛴 값을 이웃에 맞춰 되돌리고, 너무 짧은 조각은 비운다. 확신이 없으면 고치지 않고 비운다. */
export function cleanPitch(raw: (number | null)[], near = 30, minRun = 5): (number | null)[] {
  const out = [...raw], med = (i: number) => { const w = raw.slice(Math.max(0, i - near), i + near + 1).filter((v): v is number => v !== null).sort((a, b) => a - b); return w.length >= 8 ? w[w.length >> 1] : null; };
  for (let i = 0; i < raw.length; i++) { const v = raw[i]; if (v === null) continue; const m = med(i); if (m === null) continue; for (const k of [1200, -1200, 1902, -1902]) if (Math.abs(v - m - k) < 180) { out[i] = Math.abs(k) === 1200 ? v - k : null; break; } }
  for (let i = 0; i < out.length;) { if (out[i] === null) { i++; continue; } let j = i + 1; while (j < out.length && out[j] !== null && Math.abs(out[j]! - out[j - 1]!) < 250) j++; if (j - i < minRun) for (let k = i; k < j; k++) out[k] = null; i = j; }
  return out;
}
/** 구간 안의 음높이가 얼마나 끊김 없이 잡혔는지(0~1). 대표 소리를 고르는 데 쓴다. */
export function clarity(pitch: (number | null)[] | null, hop: number, start: number, end: number): number {
  if (!pitch) return 0; const p = pitch.slice(Math.round(start / hop), Math.round(end / hop)); if (p.length < 8) return 0;
  let ok = 0, jump = 0; p.forEach((v, i) => { if (v === null) return; ok++; const q = p[i - 1]; if (i && q !== null && q !== undefined && Math.abs(v - q) > 150) jump++; });
  const len = Math.min(1, (end - start) / 0.8); return Math.round(Math.max(0, (ok / p.length) - jump * 0.25) * (0.5 + len / 2) * 100) / 100;
}


/** WSOLA 시간 늘이기. rate 0.5 이면 길이가 2배, 음높이는 유지한다. */
export function stretch(x: Float32Array, sampleRate: number, rate: number): Float32Array {
  if (rate === 1) return x;
  const size = 2 * Math.round(sampleRate * 0.02), half = size / 2, seek = Math.round(sampleRate * 0.008);
  const outLen = Math.round(x.length / rate), out = new Float32Array(outLen + size), dec = 4;
  const w = new Float32Array(size); for (let i = 0; i < size; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
  let prev = 0;
  for (let k = 0, o = 0; o < outLen; k++, o += half) {
    let pos = Math.round(o * rate);
    if (k > 0) {
      const target = prev + half; let best = -Infinity, at = pos;
      for (let d = -seek; d <= seek; d += 2) {
        const p = pos + d; if (p < 0 || p + half >= x.length || target + half >= x.length) continue;
        let s = 0, e = 1e-9; for (let i = 0; i < half; i += dec) { s += x[p + i] * x[target + i]; e += x[p + i] * x[p + i]; }
        const v = s / Math.sqrt(e); if (v > best) { best = v; at = p; }
      }
      pos = at;
    }
    for (let i = 0; i < size; i++) { const v = pos + i < x.length && pos + i >= 0 ? x[pos + i] : 0; out[o + i] += v * (k === 0 && i < half ? 1 : w[i]); }
    prev = pos;
  }
  return out.subarray(0, outLen);
}

/** 두 신호의 시간 어긋남(ms). 파생본이 원본보다 늦으면 양수. */
export function offsetMs(a: Float32Array, b: Float32Array, rate: number, maxMs = 80): number {
  const len = Math.min(a.length, b.length, rate * 6), max = Math.round((rate * maxMs) / 1000);
  // 가장 에너지가 큰 0.5초 창을 기준으로 비교한다.
  const w = Math.min(Math.round(rate * 0.5), Math.max(1, len - 2 * max)); let st = max, be = -1;
  for (let s = max; s + w + max < len; s += w >> 1) { let e = 0; for (let i = 0; i < w; i += 4) e += a[s + i] * a[s + i]; if (e > be) { be = e; st = s; } }
  const score = (l: number, stride: number) => { let s = 0, e = 1e-9; for (let i = 0; i < w; i += stride) { const v = b[st + i + l] ?? 0; s += a[st + i] * v; e += v * v; } return s / Math.sqrt(e); };
  // 먼저 성기게 훑어 상위 후보를 고르고, 그 둘레만 표본 단위로 다시 잰다.
  const rough: [number, number][] = []; for (let l = -max; l <= max; l += 2) rough.push([score(l, 7), l]);
  rough.sort((p, q) => q[0] - p[0]); let best = -Infinity, at = 0; const seen = new Set<number>();
  for (const [, c] of rough.slice(0, 8)) for (let l = c - 3; l <= c + 3; l++) if (!seen.has(l)) { seen.add(l); const v = score(l, 1); if (v > best) { best = v; at = l; } }
  // 한결같은 지속음은 한 주기씩 밀려도 똑같이 들어맞는다. 구별되지 않으면 어긋나지 않은 쪽을 고른다.
  let near = -Infinity, zero = 0; for (let l = -3; l <= 3; l++) { const v = score(l, 1); if (v > near) { near = v; zero = l; } } if (near >= best * 0.995) at = zero;
  return (at / rate) * 1000;
}
