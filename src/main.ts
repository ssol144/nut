import Phaser from 'phaser';
import { SCREEN } from './config/balance';
import { initSound } from './platform/sound';
import { initMusic } from './platform/music';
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
import { ResultScene } from './scenes/ResultScene';

document.title = theme.text.gameTitle;

initSound();
initMusic();

/** 테마 글꼴을 먼저 불러온 뒤 시작 (캔버스 글씨는 글꼴이 없으면 기기 글꼴로 그려지고 다시 그리지 않음). 실패하거나 2초가 넘으면 그냥 시작 */
async function loadFont(): Promise<void> {
  const f = theme.font;
  if (!f || typeof FontFace === 'undefined') return;
  try {
    const face = new FontFace(f.family, `url(${f.url})`);
    const loaded = await Promise.race([face.load(), new Promise<null>((r) => setTimeout(() => r(null), 2000))]);
    if (loaded) document.fonts.add(loaded);
  } catch {
    // 글꼴이 없어도 게임은 기기 글꼴로 진행
  }
}

function startGame(): void {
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
    scene: [BootScene, LoginScene, ProfileScene, SyncScene, LobbyScene, BattleScene, ResultScene, CardsScene, ShopScene, QuestScene, RankingScene, RaidScene, SettingsScene, GalleryScene, AppIconScene],
  });
}

void loadFont().then(startGame);
