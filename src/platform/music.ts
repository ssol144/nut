/**
 * 배경음악 (v0.10.5 사용자 요청 "배경음악 넣어줘"): 파일 없이 Web Audio로 합성해 반복한다.
 * 곡(음표)은 테마(themes/<테마>/music.ts)가 정하고, 여기서는 재생만 한다.
 * 설정에서 끄면(settings.music) 소리를 내지 않는다. 앱이 뒤로 가면 멈춘다.
 */
import { SOUND } from '../config/balance';
import { theme } from '../themes';
import type { MusicTrack } from '../themes/types';
import { audioContext } from './sound';
import { getSave } from './storage';

interface Note {
  /** 시작 칸 */
  at: number;
  /** 길이 (칸 수) */
  len: number;
  freqs: number[];
}

interface Parsed {
  steps: number;
  lead: Note[];
  bass: Note[];
  pad: Note[];
  drums: { at: number; kind: string }[];
}

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 'A4' → 440Hz, 'C#5', 'Bb3' */
export function noteFreq(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name.trim());
  if (!m) return NaN;
  const semi = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** 음표 줄을 음 목록으로 ('.' 쉼, '~' 앞 음 늘이기, 'C4+E4' 화음) */
export function parseLine(line: string | undefined): { notes: Note[]; steps: number } {
  const cells = (line ?? '').split(/\s+/).filter(Boolean);
  const notes: Note[] = [];
  cells.forEach((c, i) => {
    if (c === '~') {
      const last = notes[notes.length - 1];
      if (last && last.at + last.len === i) last.len++;
      return;
    }
    if (c === '.') return;
    const freqs = c.split('+').map(noteFreq).filter((f) => Number.isFinite(f));
    if (freqs.length) notes.push({ at: i, len: 1, freqs });
  });
  return { notes, steps: cells.length };
}

const cache = new Map<string, Parsed>();
function parse(id: string, t: MusicTrack): Parsed {
  const hit = cache.get(id);
  if (hit) return hit;
  const lead = parseLine(t.lead);
  const bass = parseLine(t.bass);
  const pad = parseLine(t.pad);
  const drumCells = (t.drums ?? '').split(/\s+/).filter(Boolean);
  const steps = Math.max(lead.steps, bass.steps, pad.steps, drumCells.length, 1);
  const drums = drumCells.flatMap((k, i) => (k === '.' ? [] : [...k].map((kind) => ({ at: i, kind }))));
  const p = { steps, lead: lead.notes, bass: bass.notes, pad: pad.notes, drums };
  cache.set(id, p);
  return p;
}

let current: string | null = null;
let out: GainNode | null = null;
let timer: number | null = null;
let startTime = 0;
let nextStep = 0;
let paused = false;
let noise: AudioBuffer | null = null;

function enabled(): boolean {
  return getSave().settings.music;
}

function targetGain(): number {
  const t = current ? theme.music?.[current] : undefined;
  return SOUND.music * (t?.vol ?? 1) * (paused ? SOUND.musicPausedMul : 1);
}

function tone(c: AudioContext, dest: AudioNode, wave: OscillatorType, freq: number, at: number, dur: number, vol: number): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.setValueAtTime(vol, at + Math.max(0.02, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(dest);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function drum(c: AudioContext, dest: AudioNode, kind: string, at: number): void {
  if (kind === 'k') {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, at);
    o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    g.gain.setValueAtTime(0.9, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(at + 0.18);
    return;
  }
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = c.createBufferSource();
  n.buffer = noise;
  const f = c.createBiquadFilter();
  const g = c.createGain();
  const dur = kind === 's' ? 0.14 : 0.04;
  f.type = kind === 's' ? 'bandpass' : 'highpass';
  f.frequency.value = kind === 's' ? 1800 : 7000;
  g.gain.setValueAtTime(kind === 's' ? 0.45 : 0.18, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  n.connect(f).connect(g).connect(dest);
  n.start(at);
  n.stop(at + dur + 0.02);
}

/** 앞으로 0.25초 안에 올 칸들을 미리 예약 */
function schedule(): void {
  const c = audioContext();
  const t = current ? theme.music?.[current] : undefined;
  if (!c || !out || !t || c.state !== 'running') return;
  const p = parse(current as string, t);
  const stepDur = 60 / t.bpm / 2;
  if (startTime === 0) {
    startTime = c.currentTime + 0.08;
    nextStep = 0;
  }
  // 앱이 오래 멈췄다 돌아오면 지난 칸을 몰아서 치지 않게 건너뜀
  const behind = Math.floor((c.currentTime - startTime) / stepDur) - nextStep;
  if (behind > 4) nextStep += behind;
  while (startTime + nextStep * stepDur < c.currentTime + 0.25) {
    const at = startTime + nextStep * stepDur;
    const s = nextStep % p.steps;
    for (const n of p.lead) if (n.at === s) for (const f of n.freqs) tone(c, out, t.leadWave, f, at, n.len * stepDur * 0.92, 0.28);
    for (const n of p.bass) if (n.at === s) for (const f of n.freqs) tone(c, out, t.bassWave, f, at, n.len * stepDur * 0.9, 0.36);
    for (const n of p.pad) if (n.at === s) for (const f of n.freqs) tone(c, out, 'sine', f, at, n.len * stepDur, 0.1);
    for (const d of p.drums) if (d.at === s) drum(c, out, d.kind, at);
    nextStep++;
  }
}

function stopNow(): void {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
  const c = audioContext();
  if (out && c) {
    const old = out;
    old.gain.cancelScheduledValues(c.currentTime);
    old.gain.setValueAtTime(old.gain.value, c.currentTime);
    old.gain.linearRampToValueAtTime(0, c.currentTime + SOUND.musicFade);
    window.setTimeout(() => old.disconnect(), SOUND.musicFade * 1000 + 100);
  }
  out = null;
}

function startNow(): void {
  const c = audioContext();
  if (!c || !current || !theme.music?.[current] || !enabled()) return;
  out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(targetGain(), c.currentTime + SOUND.musicFade);
  out.connect(c.destination);
  startTime = 0;
  timer = window.setInterval(schedule, 80);
  schedule();
}

/** 곡 바꾸기 (같은 곡이면 그대로 이어서). null이면 끔 */
export function playMusic(id: string | null): void {
  paused = false;
  if (id === current && (timer !== null || !enabled())) {
    applyGain();
    return;
  }
  stopNow();
  current = id;
  startNow();
}

/** 설정을 바꾼 뒤: 켜면 지금 곡을 다시 틀고, 끄면 멈춤 */
export function refreshMusic(): void {
  stopNow();
  startNow();
}

/** 전투 일시정지 중에는 작게 */
export function setMusicPaused(p: boolean): void {
  paused = p;
  applyGain();
}

function applyGain(): void {
  const c = audioContext();
  if (!c || !out) return;
  out.gain.cancelScheduledValues(c.currentTime);
  out.gain.setValueAtTime(out.gain.value, c.currentTime);
  out.gain.linearRampToValueAtTime(targetGain(), c.currentTime + 0.25);
}

/** 첫 터치 전에는 소리를 못 내므로, 터치하면 지금 곡을 시작 */
export function initMusic(): void {
  const kick = () => {
    if (current && timer === null) startNow();
  };
  window.addEventListener('pointerdown', kick, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopNow();
    else if (current) startNow();
  });
}

/** 개발용: 곡을 seconds초만큼 파일 없이 미리 합성 (소리 확인용, 게임에서는 쓰지 않음) */
export async function renderMusic(id: string, seconds: number): Promise<AudioBuffer | null> {
  const t = theme.music?.[id];
  if (!t) return null;
  const c = new OfflineAudioContext(1, Math.ceil(44100 * seconds), 44100);
  const g = c.createGain();
  g.gain.value = SOUND.music * t.vol;
  g.connect(c.destination);
  const p = parse(id, t);
  const stepDur = 60 / t.bpm / 2;
  const ctx = c as unknown as AudioContext;
  for (let k = 0; k * stepDur < seconds; k++) {
    const at = k * stepDur;
    const s = k % p.steps;
    for (const n of p.lead) if (n.at === s) for (const f of n.freqs) tone(ctx, g, t.leadWave, f, at, n.len * stepDur * 0.92, 0.28);
    for (const n of p.bass) if (n.at === s) for (const f of n.freqs) tone(ctx, g, t.bassWave, f, at, n.len * stepDur * 0.9, 0.36);
    for (const n of p.pad) if (n.at === s) for (const f of n.freqs) tone(ctx, g, 'sine', f, at, n.len * stepDur, 0.1);
    for (const d of p.drums) if (d.at === s) drum(ctx, g, d.kind, at);
  }
  return c.startRendering();
}
