import type { Theme } from '../types';
import * as art from './art';
import { palette } from './palette';
import { text } from './text';
import * as trains from './trains';
import { sounds } from './sounds';
import { music } from './music';
import * as warehouse from './warehouse';
import * as appIcon from './appIcon';
import { images } from './images';
import juaUrl from './font/jua.woff2?url';

export const mechaTheme: Theme = {
  id: 'mecha',
  palette,
  text,
  drawPlayer: art.drawPlayer,
  stageLook: trains.stageLook,
  drawSegment: trains.drawCar,
  drawSupply: trains.drawSupplyCar,
  drawSupplyBow: trains.drawSupplyBow,
  drawHead: trains.drawHead,
  drawBoss: trains.drawBoss,
  drawProjectile: art.drawProjectile,
  drawIcon: art.drawIcon,
  debrisKinds: art.debrisKinds,
  drawDebris: art.drawDebris,
  fxKinds: art.fxKinds,
  drawFx: art.drawFx,
  drawBackground: art.drawBackground,
  drawWarehouse: warehouse.drawWarehouse,
  drawNutPile: warehouse.drawNutPile,
  sounds,
  music,
  images,
  // 적 그림 파일(2안 캐릭터·1안 열차)은 끔: 사용자 결정 "적 이미지가 안 맞아 예전 코드 열차로" (v0.10.3).
  // 다시 쓰려면 enemyArt를 넣는다
  // 주아 (OFL, 게임에서 쓰는 글자만 남김: scripts/subset-font.py)
  font: { family: 'Jua', url: juaUrl },
  drawAppIconBackground: appIcon.drawAppIconBackground,
  drawAppIconForeground: appIcon.drawAppIconForeground,
  appIconBg: appIcon.appIconBg,
  appIconVariants: appIcon.APP_ICON_VARIANTS.length,
};
