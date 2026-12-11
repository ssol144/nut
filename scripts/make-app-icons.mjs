/**
 * 앱 아이콘·시작 화면 PNG 만들기 (5-3).
 * 테마 코드(themes/mecha/appIcon.ts)로 그린 그림을 브라우저에서 PNG로 뽑아
 * 안드로이드 res 폴더와 웹 public 폴더에 크기별로 저장한다.
 *
 * 실행: node scripts/make-app-icons.mjs   (playwright 필요. 그림을 바꿨을 때만 다시 실행하고 결과 PNG를 커밋한다)
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RES = join(root, 'android/app/src/main/res');
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/** [파일 경로, 종류, 가로, 세로] */
const jobs = [];
for (const [d, m] of Object.entries(DENS)) {
  const legacy = Math.round(48 * m);
  const layer = Math.round(108 * m);
  jobs.push([`${RES}/mipmap-${d}/ic_launcher.png`, 'legacy', legacy, legacy]);
  jobs.push([`${RES}/mipmap-${d}/ic_launcher_round.png`, 'round', legacy, legacy]);
  jobs.push([`${RES}/mipmap-${d}/ic_launcher_foreground.png`, 'fg', layer, layer]);
  jobs.push([`${RES}/mipmap-${d}/ic_launcher_background.png`, 'bg', layer, layer]);
}
const splash = {
  'drawable/splash.png': [480, 320],
  'drawable-port-mdpi/splash.png': [320, 480],
  'drawable-port-hdpi/splash.png': [480, 800],
  'drawable-port-xhdpi/splash.png': [720, 1280],
  'drawable-port-xxhdpi/splash.png': [960, 1600],
  'drawable-port-xxxhdpi/splash.png': [1280, 1920],
  'drawable-land-mdpi/splash.png': [480, 320],
  'drawable-land-hdpi/splash.png': [800, 480],
  'drawable-land-xhdpi/splash.png': [1280, 720],
  'drawable-land-xxhdpi/splash.png': [1600, 960],
  'drawable-land-xxxhdpi/splash.png': [1920, 1280],
};
for (const [p, [w, h]] of Object.entries(splash)) jobs.push([`${RES}/${p}`, 'splash', w, h]);
// 웹 (브라우저 탭, 아이폰 홈 화면 추가)
jobs.push([join(root, 'public/icon-192.png'), 'legacy', 192, 192]);
jobs.push([join(root, 'public/apple-touch-icon.png'), 'full', 180, 180]);
jobs.push([join(root, 'public/favicon-32.png'), 'legacy', 32, 32]);

const server = await createServer({ root, logLevel: 'error', server: { port: 5199, strictPort: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(`${url}#appicon`);
  await page.waitForFunction(() => window.__appIcon, null, { timeout: 30000 });
  const out = await page.evaluate(async (jobs) => {
    const src = window.__appIcon;
    const load = (s) =>
      new Promise((ok) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.src = s;
      });
    const bg = await load(src.bg);
    const fg = await load(src.fg);
    const S = src.size;
    const result = {};
    for (const [path, kind, w, h] of jobs) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      if (kind === 'fg') x.drawImage(fg, 0, 0, w, h);
      else if (kind === 'bg') x.drawImage(bg, 0, 0, w, h);
      else if (kind === 'full') {
        // 아이폰: 사각형 그대로 (모서리는 기기가 둥글게 자름). 적응형 안전 영역(72/108)만 크게 보여줌
        const crop = S * (18 / 108);
        x.drawImage(bg, crop, crop, S - 2 * crop, S - 2 * crop, 0, 0, w, h);
        x.drawImage(fg, crop, crop, S - 2 * crop, S - 2 * crop, 0, 0, w, h);
      } else if (kind === 'legacy' || kind === 'round') {
        // 옛 안드로이드·웹: 둥근 사각형 / 원으로 잘라 그림
        const crop = S * (16 / 108);
        x.save();
        x.beginPath();
        if (kind === 'round') x.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
        else x.roundRect(0, 0, w, h, w * 0.18);
        x.clip();
        x.drawImage(bg, crop, crop, S - 2 * crop, S - 2 * crop, 0, 0, w, h);
        x.drawImage(fg, crop, crop, S - 2 * crop, S - 2 * crop, 0, 0, w, h);
        x.restore();
      } else if (kind === 'splash') {
        // 시작 화면: 바탕색 + 가운데 아이콘 (Android 12 이상은 시스템이 아이콘+바탕색으로 직접 그림)
        x.fillStyle = src.bgColor;
        x.fillRect(0, 0, w, h);
        const icon = Math.min(w, h) * 0.62;
        x.drawImage(fg, (w - icon) / 2, (h - icon) / 2, icon, icon);
      }
      result[path] = c.toDataURL('image/png').split(',')[1];
    }
    return result;
  }, jobs);
  for (const [p, b64] of Object.entries(out)) {
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, Buffer.from(b64, 'base64'));
  }
  console.log(`아이콘 ${Object.keys(out).length}개 저장`);
} finally {
  await browser.close();
  await server.close();
}
