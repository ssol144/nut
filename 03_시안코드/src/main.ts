import Phaser from 'phaser';
import { SCREEN } from './config/balance';
import { initSound } from './platform/sound';
import { theme } from './themes';
import { BootScene } from './scenes/BootScene';
import { BattleScene } from './scenes/BattleScene';
import { CardsScene } from './scenes/CardsScene';
import { GalleryScene } from './scenes/GalleryScene';
import { AppIconScene } from './scenes/AppIconScene';
import { QuestScene } from './scenes/QuestScene';
import { SettingsScene } from './scenes/SettingsScene';
import { ShopScene } from './scenes/ShopScene';
import { LoginScene } from './scenes/LoginScene';
import { ProfileScene } from './scenes/ProfileScene';
import { SyncScene } from './scenes/SyncScene';
import { LobbyScene } from './scenes/LobbyScene';
import { RankingScene } from './scenes/RankingScene';
import { RaidScene } from './scenes/RaidScene';
import { MockScene } from './scenes/MockScene';
import { Mock2Scene } from './scenes/Mock2Scene';
import { Mock3Scene } from './scenes/Mock3Scene';
import { Mock4Scene } from './scenes/Mock4Scene';
import { ResultScene } from './scenes/ResultScene';

document.title = theme.text.gameTitle;

initSound();

(window as unknown as { __game: Phaser.Game }).__game = new Phaser.Game({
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
  scene: [BootScene, LoginScene, ProfileScene, SyncScene, LobbyScene, BattleScene, ResultScene, CardsScene, ShopScene, QuestScene, RankingScene, RaidScene, MockScene, Mock2Scene, Mock3Scene, Mock4Scene, SettingsScene, GalleryScene, AppIconScene],
});
