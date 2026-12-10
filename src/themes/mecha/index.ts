import type { Theme } from '../types';
import * as art from './art';
import { palette } from './palette';
import { text } from './text';

export const mechaTheme: Theme = {
  id: 'mecha',
  palette,
  text,
  drawPlayer: art.drawPlayer,
  drawSegment: art.drawSegment,
  drawHead: art.drawHead,
  drawBoss: art.drawBoss,
  drawProjectile: art.drawProjectile,
  drawIcon: art.drawIcon,
  debrisKinds: art.debrisKinds,
  drawDebris: art.drawDebris,
  drawBackground: art.drawBackground,
};
