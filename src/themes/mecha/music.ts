/**
 * 메카 테마 배경음악 (코드 합성, v0.10.5). 한 칸 = 8분음표, 한 마디 = 8칸.
 * 메뉴: 밝고 느긋한 다장조 / 전투: 빠른 가단조 / 보스: 긴장되는 라단조.
 */
import type { MusicTrack } from '../types';

const bars = (...b: string[]) => b.join(' ');
/** 한 마디 내내 누르는 화음 */
const hold = (chord: string) => `${chord} ~ ~ ~ ~ ~ ~ ~`;
/** 마디마다 뿌리음을 두 번 (느린 베이스) */
const root2 = (lo: string, hi: string) => `${lo} ~ ~ ${hi} ${lo} ~ ~ ${hi}`;
/** 8분음표로 두드리는 베이스 */
const pump = (lo: string, hi: string) => `${lo} ${lo} ${hi} ${lo} ${lo} ${lo} ${hi} ${lo}`;

const C = 'C4+E4+G4';
const G = 'B3+D4+G4';
const Am = 'A3+C4+E4';
const F = 'A3+C4+F4';
const E = 'G#3+B3+E4';
const Dm = 'A3+D4+F4';
const Bb = 'Bb3+D4+F4';
const A = 'A3+C#4+E4';

export const music: Record<string, MusicTrack> = {
  menu: {
    bpm: 104,
    leadWave: 'triangle',
    bassWave: 'triangle',
    vol: 1,
    lead: bars(
      'E5 ~ G5 ~ E5 D5 C5 ~',
      'D5 ~ B4 ~ G4 ~ . .',
      'C5 ~ E5 ~ A5 ~ G5 E5',
      'F5 ~ E5 D5 C5 ~ . .',
      'E5 ~ G5 ~ C6 ~ B5 G5',
      'A5 ~ G5 ~ D5 ~ . .',
      'F5 E5 D5 C5 A4 ~ C5 ~',
      'D5 ~ ~ ~ G4 . . .',
    ),
    bass: bars(
      root2('C3', 'G3'),
      root2('G2', 'D3'),
      root2('A2', 'E3'),
      root2('F2', 'C3'),
      root2('C3', 'G3'),
      root2('G2', 'D3'),
      root2('F2', 'C3'),
      root2('G2', 'D3'),
    ),
    pad: bars(hold(C), hold(G), hold(Am), hold(F), hold(C), hold(G), hold(F), hold(G)),
    drums: bars(...Array.from({ length: 8 }, () => 'k . h . s . h h')),
  },
  battle: {
    bpm: 140,
    leadWave: 'square',
    bassWave: 'triangle',
    vol: 0.8,
    lead: bars(
      'A4 C5 E5 A5 G5 E5 C5 E5',
      'F5 ~ E5 C5 A4 ~ C5 ~',
      'G4 C5 E5 G5 F5 E5 D5 C5',
      'D5 ~ B4 ~ G4 ~ B4 D5',
      'E5 ~ A5 ~ G5 F5 E5 C5',
      'A5 ~ G5 F5 E5 ~ C5 ~',
      'D5 E5 G5 ~ E5 D5 C5 E5',
      'D5 ~ ~ ~ B4 ~ G#4 ~',
    ),
    bass: bars(
      pump('A2', 'A3'),
      pump('F2', 'F3'),
      pump('C3', 'C4'),
      pump('G2', 'G3'),
      pump('A2', 'A3'),
      pump('F2', 'F3'),
      pump('C3', 'C4'),
      pump('E2', 'E3'),
    ),
    pad: bars(hold(Am), hold(F), hold(C), hold(G), hold(Am), hold(F), hold(C), hold(E)),
    drums: bars(...Array.from({ length: 8 }, (_, i) => (i % 2 ? 'k h s h k k s h' : 'k h s h k h s h'))),
  },
  boss: {
    bpm: 150,
    leadWave: 'sawtooth',
    bassWave: 'square',
    vol: 0.6,
    lead: bars(
      'D5 . D5 F5 A5 ~ G5 F5',
      'F5 ~ D5 ~ Bb4 ~ D5 ~',
      'E5 . E5 G5 C6 ~ Bb5 A5',
      'A5 ~ ~ ~ C#5 ~ E5 ~',
      'D6 ~ A5 ~ F5 A5 D6 ~',
      'D6 C6 Bb5 A5 F5 ~ D5 ~',
      'E5 G5 C6 ~ Bb5 A5 G5 E5',
      'A5 ~ C#6 ~ E6 ~ ~ ~',
    ),
    bass: bars(
      pump('D2', 'D3'),
      pump('Bb1', 'Bb2'),
      pump('C2', 'C3'),
      pump('A1', 'A2'),
      pump('D2', 'D3'),
      pump('Bb1', 'Bb2'),
      pump('C2', 'C3'),
      pump('A1', 'A2'),
    ),
    pad: bars(hold(Dm), hold(Bb), hold('C4+E4+G4'), hold(A), hold(Dm), hold(Bb), hold('C4+E4+G4'), hold(A)),
    drums: bars(...Array.from({ length: 8 }, (_, i) => (i % 2 ? 'k k s h k h s s' : 'k h s h k h s h'))),
  },
};
