import Phaser from 'phaser';
import { SCREEN } from './config/balance';
import { theme } from './themes';
import { BootScene } from './scenes/BootScene';
import { BattleScene } from './scenes/BattleScene';

document.title = theme.text.gameTitle;

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: SCREEN.width,
  height: SCREEN.height,
  backgroundColor: theme.palette.hex.bg,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 2 },
  render: { antialias: true, powerPreference: 'high-performance' },
  scene: [BootScene, BattleScene],
});
