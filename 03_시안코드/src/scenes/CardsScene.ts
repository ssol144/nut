/**
 * 스킬 카드 화면 (4장, 9장). 무기마다 카드 1장: 레벨, 조각 n/필요량, 레벨업 버튼.
 * 레벨당 해당 무기 피해 ×1.15 복리 (balance.ts SKILL_CARD).
 */
import Phaser from 'phaser';
import { SCREEN, STAGE_FORMULA } from '../config/balance';
import { FIRST_WAVE_WEAPONS, WEAPONS, type WeaponId } from '../config/weapons';
import { canLevelUp, cardDamageMul, cardLevelUpCost, levelUpCard } from '../core/economy';
import { addQuestProgress } from '../core/quests';
import { dayKey } from '../core/time';
import { now } from '../platform/clock';
import { playSound } from '../platform/sound';
import { getSave, updateSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { createTabBar, createTopBar, FONT, makeButton, makeText, TOP_BAR_H, toast } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;

const CARD_W = 336;
const CARD_H = 218;
const GAP = 14;
const TOP = TOP_BAR_H + 90;

export class CardsScene extends Phaser.Scene {
  private layer!: Phaser.GameObjects.Container;
  private topBar!: { refresh: () => void };

  constructor() {
    super('Cards');
  }

  create(): void {
    ensureWorldTextures(this, 1);
    this.add.image(0, 0, TEX.background(1)).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.45).setOrigin(0, 0);
    this.topBar = createTopBar(this);
    makeText(this, W / 2, TOP_BAR_H + 45, T.cards.title, 40, P.css.title, '900');
    this.layer = this.add.container(0, 0);
    this.draw();
  }

  private draw(): void {
    this.layer.removeAll(true);
    this.topBar.refresh();
    FIRST_WAVE_WEAPONS.forEach((w, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = W / 2 + (col === 0 ? -1 : 1) * (CARD_W / 2 + GAP / 2);
      const y = TOP + row * (CARD_H + GAP) + CARD_H / 2;
      this.layer.add(this.card(w, x, y));
    });
    // 탭(빨간 점 포함)은 레벨업 후 다시 그린다
    createTabBar(this, 'cards');
  }

  private card(w: WeaponId, x: number, y: number): Phaser.GameObjects.Container {
    const s = getSave();
    const c = s.cards[w];
    const rarity = WEAPONS[w].rarity;
    const color = P.hex.rarity[rarity];
    const open = c.unlocked;
    const box = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(P.hex.panel, 0.97);
    g.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 20);
    g.lineStyle(5, color, open ? 1 : 0.35);
    g.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 20);
    g.fillStyle(color, 0.18);
    g.fillCircle(-CARD_W / 2 + 58, -CARD_H / 2 + 62, 44);
    box.add(g);
    box.add(this.add.image(-CARD_W / 2 + 58, -CARD_H / 2 + 62, TEX.icon(w)).setScale(1.05).setAlpha(open ? 1 : 0.35));
    const tx = -CARD_W / 2 + 116;
    const txt = (yy: number, s2: string, size: number, col: string, weight = '800') =>
      this.add.text(tx, yy, s2, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: weight, color: col }).setOrigin(0, 0.5);
    box.add(txt(-CARD_H / 2 + 30, T.rarityNames[rarity], 20, P.css.rarity[rarity]));
    box.add(txt(-CARD_H / 2 + 62, T.weaponNames[w] ?? w, 28, open ? P.css.title : P.css.subText, '900'));

    if (!open) {
      box.add(this.add.image(CARD_W / 2 - 36, -CARD_H / 2 + 34, TEX.icon('lock')).setScale(0.7));
      const u = WEAPONS[w].unlock;
      const hint =
        u.kind === 'world'
          ? T.cards.unlockByStage(`${u.world}-${STAGE_FORMULA.stagesPerWorld}`)
          : u.kind === 'stage'
            ? T.cards.unlockByStage(`${Math.ceil(u.stage / STAGE_FORMULA.stagesPerWorld)}-${((u.stage - 1) % STAGE_FORMULA.stagesPerWorld) + 1}`)
            : u.kind === 'endless'
              ? T.cards.unlockByEndless
              : '';
      box.add(
        this.add
          .text(0, 50, hint, { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: P.css.subText })
          .setOrigin(0.5),
      );
      return box;
    }

    box.add(
      this.add
        .text(CARD_W / 2 - 18, -CARD_H / 2 + 30, `${T.ui.level} ${c.level}`, {
          fontFamily: FONT,
          fontSize: '26px',
          fontStyle: '900',
          color: P.css.gold,
        })
        .setOrigin(1, 0.5),
    );
    const pct = Math.round((cardDamageMul(c.level) - 1) * 100);
    box.add(txt(-CARD_H / 2 + 94, T.cards.damage(pct), 20, P.css.good));

    // 조각 막대
    const cost = cardLevelUpCost(c.level);
    const bw = CARD_W - 40;
    const by = 22;
    const ratio = Math.min(1, c.shards / cost.shards);
    box.add(this.add.rectangle(-bw / 2, by, bw, 22, P.hex.overlay, 1).setOrigin(0, 0.5).setStrokeStyle(2, color, 0.5));
    box.add(this.add.rectangle(-bw / 2, by, bw * ratio, 22, color, 0.9).setOrigin(0, 0.5));
    box.add(
      this.add
        .text(0, by, `${c.shards} / ${cost.shards}`, {
          fontFamily: FONT,
          fontSize: '18px',
          fontStyle: '900',
          color: P.css.title,
          stroke: P.css.numberStroke,
          strokeThickness: 4,
        })
        .setOrigin(0.5),
    );

    const ok = canLevelUp(s, w);
    const btn = makeButton(
      this,
      0,
      CARD_H / 2 - 42,
      `${T.cards.levelUp}  ${T.formatNumber(cost.coins)}`,
      () => this.levelUp(w),
      { w: CARD_W - 40, h: 58, size: 24, fill: ok ? P.hex.rarity.common : P.hex.button, edge: ok ? 0xffffff : P.hex.buttonEdge },
    );
    btn.setAlpha(ok ? 1 : 0.6);
    btn.add(this.add.image(-(CARD_W - 40) / 2 + 30, 0, TEX.icon('coin')).setScale(0.55));
    box.add(btn);
    return box;
  }

  private levelUp(w: WeaponId): void {
    const next = levelUpCard(getSave(), w);
    if (!next) {
      toast(this, T.cards.notEnough);
      return;
    }
    updateSave(() => addQuestProgress(next, dayKey(now()), { cardUp1: 1 }));
    playSound('reward');
    toast(this, `${T.weaponNames[w]} ${T.cards.leveled}`);
    this.draw();
  }
}
