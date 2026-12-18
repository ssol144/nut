/**
 * 3장 선택 창 (7장). 전투를 멈춘 상태에서 띄운다.
 * 아래에 새로고침 버튼 (황금 너트, 가격은 한 판 안에서 오른다).
 */
import Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { cardEffect, cardRarity, cardWeapon, isNewWeaponCard, isRareCard, type CardId, type RunBuild } from '../core/upgrades';
import { theme, TEX } from '../themes';
import { addFrame, FONT, makeButton } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;

/** 잘못 누르는 것을 막기 위해, 창이 뜬 뒤 이 시간(ms) 동안은 눌러도 무시 */
const INPUT_DELAY_MS = 350;

export interface UpgradeOverlayOptions {
  title: string;
  cards: CardId[];
  build: RunBuild;
  onPick: (card: CardId) => void;
  /** 새로고침 가격과 보유 황금 너트. 없으면 버튼을 그리지 않음 */
  refresh?: { price: number; freeLeft: number; owned: number; onRefresh: () => void };
  /** 첫 판 안내: 부제 대신 보여줄 설명 */
  hint?: string;
}

export function showUpgradeOverlay(scene: Phaser.Scene, o: UpgradeOverlayOptions): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(1100);
  const dim = scene.add.rectangle(0, 0, W, H, P.hex.overlay, 0.72).setOrigin(0, 0).setInteractive();
  c.add(dim);

  const cardW = 620;
  const cardH = 200;
  const gap = 26;
  const totalH = o.cards.length * cardH + (o.cards.length - 1) * gap;
  const top = H / 2 - totalH / 2 + 30;

  const title = scene.add
    .text(W / 2, top - 90, o.title, {
      fontFamily: FONT,
      fontSize: '52px',
      fontStyle: '900',
      color: P.css.title,
      stroke: P.css.numberStroke,
      strokeThickness: 8,
    })
    .setOrigin(0.5);
  const sub = scene.add
    .text(W / 2, top - 38, o.hint ?? T.ui.chooseUpgrade, {
      fontFamily: FONT,
      fontSize: '26px',
      fontStyle: o.hint ? '900' : '700',
      color: o.hint ? P.css.gold : P.css.subText,
    })
    .setOrigin(0.5);
  c.add([title, sub]);

  const openedAt = scene.time.now;
  let picked = false;

  o.cards.forEach((card, i) => {
    const y = top + i * (cardH + gap) + cardH / 2;
    const rarity = cardRarity(card);
    const rare = isRareCard(card);
    // 특별 카드(보급 상자·새로고침에서만)는 금색 테두리
    const color = rare ? P.hex.gold : P.hex.rarity[rarity];
    const effect = cardEffect(o.build, card);
    const iconId = cardWeapon(card) ?? card;

    const g = scene.add.graphics();
    g.fillStyle(P.hex.panel, 1);
    g.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 26);
    if (rare) {
      g.fillStyle(P.hex.gold, 0.1);
      g.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 26);
      g.lineStyle(14, P.hex.gold, 0.25);
      g.strokeRoundedRect(-cardW / 2 - 4, -cardH / 2 - 4, cardW + 8, cardH + 8, 30);
    }
    // 9단계: 등급 테두리 그림 (특별 카드는 금색 선 그대로)
    const frame = rare ? undefined : addFrame(scene, TEX.cardFrame(rarity), cardW + 12, cardH + 12, 40, 0.8);
    if (!frame) {
      g.lineStyle(rare ? 8 : 6, color, 1);
      g.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 26);
    }
    // 아이콘 바탕
    g.fillStyle(color, 0.18);
    g.fillCircle(-cardW / 2 + 100, 0, 66);
    g.lineStyle(3, color, 0.8);
    g.strokeCircle(-cardW / 2 + 100, 0, 66);

    const icon = scene.add.image(-cardW / 2 + 100, 0, TEX.icon(iconId)).setScale(1.5);
    const tx = -cardW / 2 + 196;
    const tag = rare
      ? `★ ${T.ui.rareCard}`
      : isNewWeaponCard(card)
        ? `${T.ui.newWeapon} · ${T.rarityNames[rarity]}`
        : T.rarityNames[rarity];
    const tagText = scene.add
      .text(tx, -58, tag, { fontFamily: FONT, fontSize: '22px', fontStyle: '800', color: rare ? P.css.gold : P.css.rarity[rarity] })
      .setOrigin(0, 0.5);
    const name = scene.add
      .text(tx, -14, T.cardTitle(card), { fontFamily: FONT, fontSize: '36px', fontStyle: '900', color: P.css.title })
      .setOrigin(0, 0.5);
    const desc = scene.add
      .text(tx, 38, T.cardDesc(card, effect), {
        fontFamily: FONT,
        fontSize: '25px',
        fontStyle: '700',
        color: P.css.subText,
        wordWrap: { width: cardW - 220 },
      })
      .setOrigin(0, 0.5);
    const parts: Phaser.GameObjects.GameObject[] = [g, ...(frame ? [frame] : []), icon, tagText, name, desc];
    if (effect) {
      const lv = scene.add
        .text(cardW / 2 - 26, -58, `${T.ui.level} ${effect.level + 1}/${effect.max}`, {
          fontFamily: FONT,
          fontSize: '22px',
          fontStyle: '800',
          color: P.css.hudText,
        })
        .setOrigin(1, 0.5);
      parts.push(lv);
    }

    const cardC = scene.add.container(W / 2, y, parts).setSize(cardW, cardH).setInteractive({ useHandCursor: true });
    cardC.setScale(0.85).setAlpha(0);
    scene.tweens.add({ targets: cardC, scale: 1, alpha: 1, duration: 180, delay: 60 * i, ease: 'Back.Out' });
    cardC.on('pointerdown', () => {
      if (picked || scene.time.now - openedAt < INPUT_DELAY_MS) return;
      cardC.setScale(0.96);
    });
    cardC.on('pointerout', () => cardC.setScale(1));
    cardC.on('pointerup', () => {
      if (picked || scene.time.now - openedAt < INPUT_DELAY_MS) return;
      picked = true;
      o.onPick(card);
    });
    c.add(cardC);
  });

  if (o.refresh) {
    const r = o.refresh;
    const by = top + totalH + 90;
    const ok = r.owned >= r.price;
    const btn = makeButton(
      scene,
      W / 2,
      by,
      '',
      () => {
        if (picked || scene.time.now - openedAt < INPUT_DELAY_MS) return;
        if (!ok) {
          const t = scene.add
            .text(W / 2, by - 70, T.ui.notEnoughNuts, { fontFamily: FONT, fontSize: '26px', fontStyle: '800', color: P.css.danger })
            .setOrigin(0.5);
          c.add(t);
          scene.tweens.add({ targets: t, alpha: 0, delay: 700, duration: 400, onComplete: () => t.destroy() });
          return;
        }
        picked = true;
        r.onRefresh();
      },
      { w: 320, h: 80, size: 28, fill: ok ? P.hex.button : P.hex.panel },
    );
    const style = { fontFamily: FONT, fontSize: '28px', fontStyle: '800', color: P.css.title };
    if (r.price === 0) {
      btn.add(scene.add.text(-44, 0, T.ui.refresh, style).setOrigin(0.5));
      btn.add(scene.add.text(76, 0, T.ui.freeLeft(r.freeLeft), { ...style, color: P.css.gold }).setOrigin(0.5));
    } else {
      btn.add(scene.add.text(-30, 0, T.ui.refresh, style).setOrigin(0.5));
      btn.add(scene.add.image(62, 0, TEX.icon('goldNut')).setScale(0.45));
      btn.add(scene.add.text(84, 0, T.formatNumber(r.price), { ...style, color: P.css.gold }).setOrigin(0, 0.5));
    }
    btn.setAlpha(ok ? 1 : 0.6);
    c.add(btn);
    const ownedText = scene.add
      .text(0, by + 62, `${T.ui.ownedNuts} ${T.formatNumber(r.owned)}`, { fontFamily: FONT, fontSize: '22px', fontStyle: '700', color: P.css.gold })
      .setOrigin(0, 0.5);
    const nutIcon = scene.add.image(0, by + 62, TEX.icon('goldNut')).setScale(0.32);
    const rowW = nutIcon.displayWidth + 8 + ownedText.width;
    nutIcon.setX(W / 2 - rowW / 2 + nutIcon.displayWidth / 2);
    ownedText.setX(W / 2 - rowW / 2 + nutIcon.displayWidth + 8);
    c.add([nutIcon, ownedText]);
  }

  return c;
}
