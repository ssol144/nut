/**
 * 효과음 재생 (14장): Web Audio로 코드에서 합성, 파일 없음.
 * 어떤 소리인지(음 높이·길이·파형)는 테마(themes/<테마>/sounds.ts)가 정하고, 여기서는 재생만 한다.
 * 설정에서 끄면(settings.sound) 아무것도 내지 않는다.
 */
import { SOUND } from '../config/balance';
import { theme } from '../themes';
import type { Tone } from '../themes/types';
import { getSave } from './storage';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
const lastPlayed = new Map<string, number>();

function ensureCtx(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = SOUND.master;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
  return ctx;
}

/** 배경음악(platform/music.ts)이 같은 오디오를 쓴다 */
export function audioContext(): AudioContext | null {
  return ensureCtx();
}

/** 아이폰·크롬은 사용자가 화면을 눌러야 소리가 난다: 첫 터치에 깨움 */
export function initSound(): void {
  const wake = () => {
    const c = ensureCtx();
    if (c && c.state === 'suspended') void c.resume();
  };
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('touchend', wake, { passive: true });
}

function playTone(c: AudioContext, t: Tone, at: number): void {
  if (!master) return;
  const start = at + (t.delay ?? 0);
  const end = start + t.dur;
  const g = c.createGain();
  const attack = Math.min(t.attack ?? 0.005, t.dur / 2);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, t.vol), start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, end);
  let src: AudioScheduledSourceNode;
  if (t.wave === 'noise') {
    const n = c.createBufferSource();
    n.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(t.freq, start);
    if (t.freqEnd) f.frequency.exponentialRampToValueAtTime(t.freqEnd, end);
    n.connect(f).connect(g);
    src = n;
  } else {
    const o = c.createOscillator();
    o.type = t.wave;
    o.frequency.setValueAtTime(t.freq, start);
    if (t.freqEnd) o.frequency.exponentialRampToValueAtTime(t.freqEnd, end);
    o.connect(g);
    src = o;
  }
  g.connect(master);
  src.start(start);
  src.stop(end + 0.02);
}

export function playSound(id: string): void {
  if (!getSave().settings.sound) return;
  const spec = theme.sounds[id];
  if (!spec) return;
  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  const nowMs = performance.now();
  const gap = SOUND.minGapMs[id] ?? SOUND.minGapMs.default;
  if (nowMs - (lastPlayed.get(id) ?? -1e9) < gap) return;
  lastPlayed.set(id, nowMs);
  try {
    for (const t of spec) playTone(c, t, c.currentTime);
  } catch {
    // 오디오 오류는 게임을 멈추지 않는다
  }
}
