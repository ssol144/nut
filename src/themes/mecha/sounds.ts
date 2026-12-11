/**
 * 메카 테마 효과음 (코드 합성). 값: 파형, 시작·끝 주파수(Hz), 길이(초), 크기(0~1), 시작 지연(초).
 * 발사음은 계속 나므로 아주 작고 짧게.
 */
import type { SoundSpec } from '../types';

export const sounds: Record<string, SoundSpec> = {
  // 레이저 발사: 짧고 작은 "퓻"
  shoot: [{ wave: 'square', freq: 1400, freqEnd: 700, dur: 0.04, vol: 0.025 }],
  // 칸 파괴: 금속 "탁" + 짧은 잡음
  break: [
    { wave: 'triangle', freq: 420, freqEnd: 180, dur: 0.08, vol: 0.14 },
    { wave: 'noise', freq: 2400, freqEnd: 900, dur: 0.07, vol: 0.12 },
  ],
  // 기관차·보스 파괴: 묵직한 폭발
  bigBreak: [
    { wave: 'sawtooth', freq: 160, freqEnd: 45, dur: 0.35, vol: 0.2 },
    { wave: 'noise', freq: 900, freqEnd: 200, dur: 0.4, vol: 0.25 },
  ],
  // 보급 상자: 밝은 두 음
  supply: [
    { wave: 'triangle', freq: 880, dur: 0.08, vol: 0.16 },
    { wave: 'triangle', freq: 1320, dur: 0.12, vol: 0.16, delay: 0.07 },
  ],
  // 레벨업 (3장 선택 창): 올라가는 세 음
  levelUp: [
    { wave: 'square', freq: 523, dur: 0.08, vol: 0.08 },
    { wave: 'square', freq: 659, dur: 0.08, vol: 0.08, delay: 0.07 },
    { wave: 'square', freq: 784, dur: 0.14, vol: 0.09, delay: 0.14 },
  ],
  // 돌진 "뿌우!": 기차 기적 (두 음 화음, 살짝 내려감)
  surge: [
    { wave: 'sawtooth', freq: 330, freqEnd: 300, dur: 0.55, vol: 0.07, attack: 0.05 },
    { wave: 'sawtooth', freq: 415, freqEnd: 378, dur: 0.55, vol: 0.06, attack: 0.05 },
  ],
  // 보스 경고: 낮은 경보 두 번
  boss: [
    { wave: 'square', freq: 220, freqEnd: 180, dur: 0.22, vol: 0.1 },
    { wave: 'square', freq: 220, freqEnd: 180, dur: 0.22, vol: 0.1, delay: 0.3 },
  ],
  // 클리어: 짧은 팡파르
  clear: [
    { wave: 'triangle', freq: 523, dur: 0.12, vol: 0.18 },
    { wave: 'triangle', freq: 659, dur: 0.12, vol: 0.18, delay: 0.11 },
    { wave: 'triangle', freq: 784, dur: 0.12, vol: 0.18, delay: 0.22 },
    { wave: 'triangle', freq: 1047, dur: 0.3, vol: 0.2, delay: 0.33 },
  ],
  // 패배: 내려가는 음
  defeat: [
    { wave: 'sawtooth', freq: 392, freqEnd: 262, dur: 0.25, vol: 0.1 },
    { wave: 'sawtooth', freq: 262, freqEnd: 130, dur: 0.45, vol: 0.1, delay: 0.24 },
  ],
  // 버튼: 아주 짧은 "톡"
  button: [{ wave: 'sine', freq: 660, freqEnd: 520, dur: 0.05, vol: 0.12 }],
  // 보상 받기·구매·레벨업: 동전 소리
  reward: [
    { wave: 'square', freq: 988, dur: 0.06, vol: 0.07 },
    { wave: 'square', freq: 1319, dur: 0.16, vol: 0.07, delay: 0.06 },
  ],
  // 부활
  revive: [
    { wave: 'sine', freq: 300, freqEnd: 900, dur: 0.4, vol: 0.18 },
  ],
};
