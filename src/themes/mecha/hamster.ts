/**
 * 햄스터 얼굴 (앱 아이콘 햄스터와 같은 모습): 베이지 털, 이마 줄무늬, 흰 입가, 눈 감고 웃는 눈, 볼터치.
 * 전투 로봇 조종석 안 햄스터에 쓴다.
 */
import type { G } from '../types';

export const HAMSTER = {
  fur: 0xe9cf9e,
  furDark: 0xc9a46e,
  white: 0xffffff,
  line: 0x6b4630,
  pink: 0xf4a3a0,
  nose: 0xe98f8c,
  eye: 0x3a2519,
} as const;

/** (cx, cy) 중심, r = 머리 반지름 정도 */
export function drawHamsterFace(g: G, cx: number, cy: number, r: number): void {
  const H = HAMSTER;
  const o = r * 0.08;
  // 귀
  for (const s of [-1, 1]) {
    g.fillStyle(H.line, 1);
    g.fillCircle(cx + s * r * 0.68, cy - r * 0.72, r * 0.36 + o);
    g.fillStyle(H.fur, 1);
    g.fillCircle(cx + s * r * 0.68, cy - r * 0.72, r * 0.36);
    g.fillStyle(H.pink, 1);
    g.fillCircle(cx + s * r * 0.67, cy - r * 0.68, r * 0.2);
  }
  // 머리
  g.fillStyle(H.line, 1);
  g.fillEllipse(cx, cy + r * 0.05, r * 2.3 + o * 2, r * 1.9 + o * 2);
  g.fillStyle(H.fur, 1);
  g.fillEllipse(cx, cy + r * 0.05, r * 2.3, r * 1.9);
  // 이마 줄무늬
  g.fillStyle(H.furDark, 1);
  g.fillTriangle(cx - r * 0.13, cy - r * 0.86, cx + r * 0.13, cy - r * 0.86, cx, cy - r * 0.38);
  g.fillTriangle(cx - r * 0.42, cy - r * 0.8, cx - r * 0.24, cy - r * 0.84, cx - r * 0.27, cy - r * 0.52);
  g.fillTriangle(cx + r * 0.24, cy - r * 0.84, cx + r * 0.42, cy - r * 0.8, cx + r * 0.27, cy - r * 0.52);
  // 흰 입가와 볼
  g.fillStyle(H.white, 1);
  g.fillEllipse(cx, cy + r * 0.5, r * 1.2, r * 0.72);
  g.fillCircle(cx - r * 0.55, cy + r * 0.42, r * 0.38);
  g.fillCircle(cx + r * 0.55, cy + r * 0.42, r * 0.38);
  // 눈 감고 웃는 눈 (∩)
  g.lineStyle(Math.max(1.5, r * 0.1), H.eye, 1);
  for (const s of [-1, 1]) {
    const ex = cx + s * r * 0.45;
    const ey = cy + r * 0.08;
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (1.1 + 0.8 * (i / 10));
      const x = ex + Math.cos(a) * r * 0.18;
      const y = ey + Math.sin(a) * r * 0.18;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokePath();
  }
  // 볼터치
  g.fillStyle(H.pink, 0.7);
  g.fillEllipse(cx - r * 0.74, cy + r * 0.24, r * 0.42, r * 0.24);
  g.fillEllipse(cx + r * 0.74, cy + r * 0.24, r * 0.42, r * 0.24);
  // 코
  g.fillStyle(H.nose, 1);
  g.fillTriangle(cx - r * 0.12, cy + r * 0.2, cx + r * 0.12, cy + r * 0.2, cx, cy + r * 0.33);
}
