/**
 * 스킬 카드 화면 (4장, 9장). 무기마다 카드 1장: 레벨, 조각 n/필요량, 레벨업 버튼.
 * 레벨당 해당 무기 피해 ×1.15 복리 (balance.ts SKILL_CARD).
 */
import Phaser from 'phaser';
import { BLACKHOLE, SCREEN, STAGE_FORMULA } from '../config/balance';
import { ALL_WEAPONS, WEAPONS, type WeaponId } from '../config/weapons';
import { canLevelUp, cardDamageMul, cardLevelUpCost, levelUpCard } from '../core/economy';
import { addQuestProgress } from '../core/quests';
import { dayKey } from '../core/time';
import { now } from '../platform/clock';
import { playSound } from '../platform/sound';
import { getSave, updateSave } from '../platform/storage';
import { myPower } from '../core/progression';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { createTabBar, createTopBar, FONT, makeButton, makeText, TOP_BAR_H, toast, addBackground, addFrame } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;

const CARD_W = 336;
/** 무기 11종(7단계 끝)이 2열 6줄로 탭 위에 들어가는 크기 */
const CARD_H = 150;
const GAP = 12;
const TOP = TOP_BAR_H + 84;

export class CardsScene extends Phaser.Scene {
  private layer!: Phaser.GameObjects.Container;
  private topBar!: { refresh: () => void };

  constructor() {
    super('Cards');
  }

  create(): void {
    ensureWorldTextures(this, 1);
    addBackground(this, TEX.background(1));
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.45).setOrigin(0, 0);
    this.topBar = createTopBar(this);
    makeText(this, W / 2, TOP_BAR_H + 45, T.cards.title, 40, P.css.title, '900');
    this.layer = this.add.container(0, 0);
    this.draw();
  }

  private draw(): void {
    this.layer.removeAll(true);
    this.topBar.refresh();
    // 내 전투력 (8-3): 제목 오른쪽
    this.layer.add(
      makeText(this, W - 30, TOP_BAR_H + 45, `${T.lobby.myPower} ${T.formatNumber(myPower(getSave()))}`, 24, P.css.gold, '900').setOrigin(
        1,
        0.5,
      ),
    );
    ALL_WEAPONS.forEach((w, i) => {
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
    // 9단계: 등급 테두리 그림 (잠긴 카드는 흐리게)
    const frame = addFrame(this, TEX.cardFrame(rarity), CARD_W + 8, CARD_H + 8, 40, 0.55);
    if (!frame) {
      g.lineStyle(5, color, open ? 1 : 0.35);
      g.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 20);
    }
    g.fillStyle(color, 0.18);
    g.fillCircle(-CARD_W / 2 + 46, -CARD_H / 2 + 46, 34);
    box.add(g);
    if (frame) box.add(frame.setAlpha(open ? 1 : 0.4));
    box.add(this.add.image(-CARD_W / 2 + 46, -CARD_H / 2 + 46, TEX.icon(w)).setScale(0.82).setAlpha(open ? 1 : 0.35));
    const tx = -CARD_W / 2 + 90;
    const txt = (yy: number, s2: string, size: number, col: string, weight = '800') =>
      this.add.text(tx, yy, s2, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: weight, color: col }).setOrigin(0, 0.5);
    box.add(txt(-CARD_H / 2 + 16, T.rarityNames[rarity], 17, P.css.rarity[rarity]));
    box.add(txt(-CARD_H / 2 + 40, T.weaponNames[w] ?? w, (T.weaponNames[w] ?? w).length > 6 ? 22 : 26, open ? P.css.title : P.css.subText, '900'));

    if (!open) {
      box.add(this.add.image(CARD_W / 2 - 30, -CARD_H / 2 + 28, TEX.icon('lock')).setScale(0.6));
      const u = WEAPONS[w].unlock;
      const hint =
        u.kind === 'world'
          ? T.cards.unlockByStage(`${u.world}-${STAGE_FORMULA.stagesPerWorld}`)
          : u.kind === 'stage'
            ? T.cards.unlockByStage(`${Math.ceil(u.stage / STAGE_FORMULA.stagesPerWorld)}-${((u.stage - 1) % STAGE_FORMULA.stagesPerWorld) + 1}`)
            : u.kind === 'endless'
              ? T.cards.unlockByEndless(BLACKHOLE.unlockScore > 0 ? T.formatNumber(BLACKHOLE.unlockScore) : '')
              : '';
      box.add(
        this.add
          .text(0, 38, hint, { fontFamily: FONT, fontSize: '21px', fontStyle: '800', color: P.css.subText })
          .setOrigin(0.5),
      );
      return box;
    }

    box.add(
      this.add
        .text(CARD_W / 2 - 16, -CARD_H / 2 + 20, `${T.ui.level} ${c.level}`, {
          fontFamily: FONT,
          fontSize: '22px',
          fontStyle: '900',
          color: P.css.gold,
        })
        .setOrigin(1, 0.5),
    );
    const pct = Math.round((cardDamageMul(c.level) - 1) * 100);
    box.add(txt(-CARD_H / 2 + 63, T.cards.damage(pct), 16, P.css.good));

    // 조각 막대
    const cost = cardLevelUpCost(c.level);
    const bw = CARD_W - 40;
    const by = 15;
    const ratio = Math.min(1, c.shards / cost.shards);
    box.add(this.add.rectangle(-bw / 2, by, bw, 18, P.hex.overlay, 1).setOrigin(0, 0.5).setStrokeStyle(2, color, 0.5));
    box.add(this.add.rectangle(-bw / 2, by, bw * ratio, 18, color, 0.9).setOrigin(0, 0.5));
    box.add(
      this.add
        .text(0, by, `${c.shards} / ${cost.shards}`, {
          fontFamily: FONT,
          fontSize: '16px',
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
      CARD_H / 2 - 28,
      `${T.cards.levelUp}  ${T.formatNumber(cost.coins)}`,
      () => this.levelUp(w),
      { w: CARD_W - 40, h: 42, size: 21, fill: ok ? P.hex.rarity.common : P.hex.button, edge: ok ? 0xffffff : P.hex.buttonEdge },
    );
    btn.setAlpha(ok ? 1 : 0.6);
    btn.add(this.add.image(-(CARD_W - 40) / 2 + 26, 0, TEX.icon('coin')).setScale(0.45));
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
