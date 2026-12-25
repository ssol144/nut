/**
 * 상점 (4장, 8-2·8-3장): 일일 상점(코인, 매일 05:00 교체) + 보급 캡슐 뽑기(황금 너트).
 */
import Phaser from 'phaser';
import { CAPSULE, SCREEN } from '../config/balance';
import { WEAPONS, type WeaponId } from '../config/weapons';
import { buyShopItem, dailyShopItems, ensureDay, openCapsules } from '../core/economy';
import type { ShardGain } from '../core/progression';
import { dayKey, msUntilReset } from '../core/time';
import { now } from '../platform/clock';
import { playSound } from '../platform/sound';
import { getSave, updateSave } from '../platform/storage';
import { theme, TEX } from '../themes';
import { ensureWorldTextures } from './BootScene';
import { createTabBar, createTopBar, FONT, makeButton, makeText, TOP_BAR_H, toast, addBackground, addPanel } from './ui';

const W = SCREEN.width;
const H = SCREEN.height;
const T = theme.text;
const P = theme.palette;

const ITEM_W = 210;
const ITEM_H = 300;

export class ShopScene extends Phaser.Scene {
  private layer!: Phaser.GameObjects.Container;
  private topBar!: { refresh: () => void };
  private timerText!: Phaser.GameObjects.Text;
  private popup?: Phaser.GameObjects.Container;

  constructor() {
    super('Shop');
  }

  create(): void {
    this.popup = undefined;
    ensureWorldTextures(this, 1);
    addBackground(this);
    this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.45).setOrigin(0, 0);
    this.topBar = createTopBar(this);
    createTabBar(this, 'shop');
    // 날짜가 바뀌었으면 구매 기록 초기화
    updateSave((s) => ensureDay(s, dayKey(now())));
    this.layer = this.add.container(0, 0);
    this.draw();
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tick() });
  }

  private tick(): void {
    const day = dayKey(now());
    if (getSave().daily.dayKey !== day) {
      updateSave((s) => ensureDay(s, day));
      this.draw();
      return;
    }
    const ms = msUntilReset(now());
    this.timerText.setText(T.shop.resetIn(Math.floor(ms / 3600_000), Math.floor((ms % 3600_000) / 60_000)));
  }

  private draw(): void {
    this.layer.removeAll(true);
    this.topBar.refresh();
    const s = getSave();
    const day = dayKey(now());

    // ── 일일 상점 ──
    let y = TOP_BAR_H + 50;
    this.layer.add(makeText(this, W / 2, y, T.shop.daily, 36, P.css.title, '900'));
    this.timerText = makeText(this, W / 2, y + 42, '', 22, P.css.subText, '700');
    this.layer.add(this.timerText);
    this.tick();
    y += 90 + ITEM_H / 2;
    const items = dailyShopItems(s, day);
    items.forEach((it, i) => {
      const x = W / 2 + (i - (items.length - 1) / 2) * (ITEM_W + 16);
      this.layer.add(this.itemCard(it.weapon, it.shards, it.price, s.daily.shopBought.includes(it.weapon), x, y));
    });

    // ── 보급 캡슐 ──
    y += ITEM_H / 2 + 70;
    this.layer.add(makeText(this, W / 2, y, T.shop.capsule, 36, P.css.title, '900'));
    y += 48;
    this.layer.add(makeText(this, W / 2, y, T.shop.capsuleDesc(CAPSULE.shardsPerDraw), 21, P.css.subText, '700'));
    y += 120;
    const cap = this.add.image(W / 2, y, TEX.icon('capsule'));
    cap.setScale(170 / cap.height);
    this.tweens.add({ targets: cap, y: y - 10, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.layer.add(cap);
    y += 130;
    const rw = CAPSULE.rarityWeights;
    this.layer.add(makeText(this, W / 2, y, T.shop.rates(rw.common, rw.rare, rw.epic), 20, P.css.subText, '700'));
    y += 70;
    const drawBtn = (x: number, n: 1 | 10, price: number) => {
      const b = makeButton(this, x, y, `   ${T.shop.draw(n)}  ${T.formatNumber(price)}`, () => this.openCapsule(n), {
        w: 300,
        h: 92,
        size: 28,
        fill: n === 10 ? P.hex.rarity.epic : P.hex.button,
        edge: 0xffffff,
      });
      b.add(this.add.image(-122, 0, TEX.icon('goldNut')).setScale(0.55));
      b.setAlpha(s.goldNuts >= price ? 1 : 0.6);
      this.layer.add(b);
    };
    drawBtn(W / 2 - 160, 1, CAPSULE.singlePrice);
    drawBtn(W / 2 + 160, 10, CAPSULE.tenPrice);
  }

  private itemCard(w: WeaponId, shards: number, price: number, bought: boolean, x: number, y: number): Phaser.GameObjects.Container {
    const rarity = WEAPONS[w].rarity;
    const color = P.hex.rarity[rarity];
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    // 9-4 판 그림에 등급 색을 곱함 (그림이 없으면 둥근 사각형)
    if (this.textures.exists(TEX.ui('panel'))) c.add(addPanel(this, 0, 0, ITEM_W, ITEM_H, { solid: true, tint: color }));
    else {
      g.fillStyle(P.hex.panel, 0.97);
      g.fillRoundedRect(-ITEM_W / 2, -ITEM_H / 2, ITEM_W, ITEM_H, 20);
      g.lineStyle(5, color, 1);
      g.strokeRoundedRect(-ITEM_W / 2, -ITEM_H / 2, ITEM_W, ITEM_H, 20);
    }
    g.fillStyle(color, 0.18);
    g.fillCircle(0, -ITEM_H / 2 + 80, 52);
    c.add(g);
    c.add(this.add.image(0, -ITEM_H / 2 + 80, TEX.icon(w)).setScale(1.2));
    const t = (yy: number, s: string, size: number, col: string) =>
      this.add.text(0, yy, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: '800', color: col }).setOrigin(0.5);
    c.add(t(-ITEM_H / 2 + 152, T.rarityNames[rarity], 18, P.css.rarity[rarity]));
    c.add(t(-ITEM_H / 2 + 180, T.weaponNames[w] ?? w, 24, P.css.title));
    c.add(t(-ITEM_H / 2 + 210, T.shop.shardsN(shards), 22, P.css.gold));
    const btn = makeButton(this, 0, ITEM_H / 2 - 42, bought ? T.shop.bought : `   ${T.formatNumber(price)}`, () => this.buy(w), {
      w: ITEM_W - 30,
      h: 58,
      size: 24,
      fill: bought ? P.hex.panel : P.hex.rarity.common,
      edge: bought ? P.hex.buttonEdge : 0xffffff,
    });
    if (!bought) btn.add(this.add.image(-44, 0, TEX.icon('coin')).setScale(0.55));
    else btn.setAlpha(0.6);
    c.add(btn);
    return c;
  }

  private buy(w: WeaponId): void {
    const s = getSave();
    const day = dayKey(now());
    if (s.daily.shopBought.includes(w)) return;
    const next = buyShopItem(s, day, w);
    if (!next) {
      toast(this, T.shop.notEnoughCoins);
      return;
    }
    updateSave(() => next);
    playSound('reward');
    this.draw();
  }

  private openCapsule(n: 1 | 10): void {
    if (this.popup) return;
    const r = openCapsules(getSave(), n);
    if (!r) {
      toast(this, T.shop.notEnoughNuts);
      return;
    }
    updateSave(() => r.save);
    playSound('reward');
    this.draw();
    this.showResults(r.results);
  }

  private showResults(results: ShardGain[]): void {
    const sum = new Map<WeaponId, number>();
    for (const g of results) sum.set(g.weapon, (sum.get(g.weapon) ?? 0) + g.amount);
    const rows = [...sum.entries()].sort((a, b) => b[1] - a[1]);
    const c = this.add.container(0, 0).setDepth(1500);
    const dim = this.add.rectangle(0, 0, W, H, P.hex.overlay, 0.75).setOrigin(0, 0).setInteractive();
    const ph = 220 + rows.length * 84;
    const panel = addPanel(this, W / 2, H / 2, 520, ph, { solid: true, fillAlpha: 1, stroke: 4, edgeAlpha: 0.8 });
    c.add([dim, panel]);
    const top = H / 2 - ph / 2;
    c.add(makeText(this, W / 2, top + 60, T.shop.results, 44, P.css.gold, '900'));
    rows.forEach(([w, n], i) => {
      const yy = top + 140 + i * 84;
      const rarity = WEAPONS[w].rarity;
      const icon = this.add.image(W / 2 - 170, yy, TEX.icon(w)).setScale(0.9);
      c.add(this.add.circle(W / 2 - 170, yy, 34, P.hex.rarity[rarity], 0.2).setStrokeStyle(3, P.hex.rarity[rarity], 1));
      c.add(icon);
      c.add(
        this.add
          .text(W / 2 - 120, yy, T.result.shards(T.weaponNames[w] ?? w, n), {
            fontFamily: FONT,
            fontSize: '28px',
            fontStyle: '800',
            color: P.css.rarity[rarity],
          })
          .setOrigin(0, 0.5),
      );
      icon.setScale(0);
      this.tweens.add({ targets: icon, scale: 0.9, duration: 260, delay: 120 * i, ease: 'Back.Out' });
    });
    c.add(
      makeButton(this, W / 2, top + ph - 60, T.shop.ok, () => {
        c.destroy(true);
        this.popup = undefined;
      }),
    );
    this.popup = c;
  }
}
