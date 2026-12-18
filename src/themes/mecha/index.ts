import type { Theme } from '../types';
import * as art from './art';
import { palette } from './palette';
import { text } from './text';
import * as trains from './trains';
import { sounds } from './sounds';
import * as warehouse from './warehouse';
import * as appIcon from './appIcon';
import { enemyArt, images } from './images';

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
  images,
  enemyArt,
  drawAppIconBackground: appIcon.drawAppIconBackground,
  drawAppIconForeground: appIcon.drawAppIconForeground,
  appIconBg: appIcon.appIconBg,
  appIconVariants: appIcon.APP_ICON_VARIANTS.length,
};
