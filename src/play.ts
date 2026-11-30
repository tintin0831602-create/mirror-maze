import { drawPixelText, paintTextures, pixelTextWidth } from './art';
import { takeEdges } from './input';

const TILE = 16;
const COLS = 34;
const ROWS = 18;
const SPEED = 92;
const JUMP_V = -286;
const PUFF_V = -160;
const MAX_PUFFS = 3;
const VIEW_W = 240;
const VIEW_H = 160;
const PLATFORM = 2;

type Squash = 'jump' | 'land' | 'puff';

function buildRoom(): number[][] {
  const grid: number[][] = [];
  for (let y = 0; y < ROWS; y++) {
    const row: number[] = [];
    for (let x = 0; x < COLS; x++) {
      const shell = x === 0 || x === COLS - 1 || y === 0 || y >= ROWS - 2;
      row.push(shell ? ((x + y) % 2 === 0 ? 1 : 3) : -1);
    }
    grid.push(row);
  }
  const plat = (x: number, y: number, w: number) => {
    for (let i = 0; i < w; i++) grid[y][x + i] = PLATFORM;
  };
  plat(5, 14, 5);
  plat(12, 12, 4);
  plat(18, 10, 5);
  plat(25, 8, 4);
  plat(9, 8, 3);
  return grid;
}

function pixelOval(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: number,
  alpha: number,
) {
  g.fillStyle(color, alpha);
  for (let y = -ry; y <= ry; y++) {
    const span = 1 - (y * y) / (ry * ry);
    if (span <= 0) continue;
    const half = Math.round(rx * Math.sqrt(span));
    g.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

export class PlayScene extends Phaser.Scene {
  private hero!: Phaser.Physics.Arcade.Sprite;
  private visual!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Image;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  private overlay!: Phaser.GameObjects.Rectangle;
  private pauseLabel!: Phaser.GameObjects.Graphics;
  private paused = false;
  private puffs = MAX_PUFFS;
  private coyote = 0;
  private jumpBuffer = 0;
  private jumpKind: 'none' | 'rise' | 'cut' | 'puff' = 'none';
  private wasGround = false;
  private squashKind: Squash = 'jump';
  private squashUntil = 0;

  constructor() {
    super('play');
  }

  create() {
    paintTextures(this);
    const mapW = COLS * TILE;
    const mapH = ROWS * TILE;
    this.paintRoom(mapW, mapH);

    const map = this.make.tilemap({ data: buildRoom(), tileWidth: TILE, tileHeight: TILE });
    const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE);
    if (!tileset) throw new Error('Missing tileset');
    const layer = map.createLayer(0, tileset, 0, 0);
    if (!layer) throw new Error('Missing tile layer');
    layer.setDepth(1);
    layer.setCollision([1, PLATFORM, 3]);

    const floorY = (ROWS - 2) * TILE;
    this.hero = this.physics.add.sprite(48, floorY - 20, 'mallow');
    this.hero.setVisible(false);
    this.hero.setCollideWorldBounds(true);
    this.hero.setMaxVelocity(160, 460);
    const body = this.hero.body as Phaser.Physics.Arcade.Body;
    body.setSize(11, 12, true);
    body.setAllowDrag(false);
    body.setFriction(0, 0);

    this.physics.world.setBounds(0, 0, mapW, mapH);
    this.physics.world.TILE_BIAS = 8;
    this.physics.add.collider(this.hero, layer, undefined, (a, b) => this.allowTile(a, b));

    this.shadow = this.add.image(body.center.x, body.bottom, 'shadow').setDepth(2).setOrigin(0.5, 0.5);
    this.visual = this.add.sprite(body.center.x, body.bottom, 'mallow').setDepth(5).setOrigin(0.5, 1);

    this.cameras.main.setBackgroundColor('#1a2144');
    this.cameras.main.setBounds(0, 0, mapW, mapH);
    this.cameras.main.roundPixels = true;
    this.cameras.main.startFollow(this.hero, true, 1, 1);

    this.buildHud();
  }

  private paintRoom(mapW: number, mapH: number) {
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x1a2144, 1);
    g.fillRect(0, 0, mapW, mapH);
    g.fillStyle(0x243056, 1);
    for (let y = 0; y < mapH; y += TILE) g.fillRect(0, y, mapW, 1);
    for (let x = 0; x < mapW; x += TILE * 2) {
      for (let y = 0; y < mapH; y += TILE * 2) g.fillRect(x + ((y / TILE) % 2 === 0 ? 0 : TILE), y, 1, TILE);
    }
    for (const [x, y] of [
      [78, 176],
      [168, 210],
      [250, 168],
      [360, 200],
      [470, 160],
    ] as const) {
      pixelOval(g, x, y, 8, 11, 0xd7f6f8, 1);
      pixelOval(g, x, y, 6, 9, 0x69c0c8, 1);
      pixelOval(g, x - 2, y - 3, 2, 3, 0xffffff, 0.85);
    }
    g.fillStyle(0x10162a, 1);
    g.fillRect(1, 208, 14, 48);
    g.fillStyle(0x8fd0d8, 1);
    g.fillRect(3, 210, 10, 2);
    g.fillRect(6, 240, 2, 2);
  }

  private allowTile(
    a:
      | Phaser.Types.Physics.Arcade.GameObjectWithBody
      | Phaser.Physics.Arcade.Body
      | Phaser.Physics.Arcade.StaticBody
      | Phaser.Tilemaps.Tile,
    b:
      | Phaser.Types.Physics.Arcade.GameObjectWithBody
      | Phaser.Physics.Arcade.Body
      | Phaser.Physics.Arcade.StaticBody
      | Phaser.Tilemaps.Tile,
  ) {
    const tile = b instanceof Phaser.Tilemaps.Tile ? b : a instanceof Phaser.Tilemaps.Tile ? a : null;
    if (!tile || tile.index !== PLATFORM) return true;
    const body = this.hero.body as Phaser.Physics.Arcade.Body;
    return body.velocity.y >= 0 && body.bottom - body.deltaY() <= tile.pixelY + 2;
  }

  private buildHud() {
    const name = this.add.graphics().setScrollFactor(0).setDepth(20);
    drawPixelText(name, 6, 6, 'MALLOW', 0xfff1ea, 2);
    const pipX = 6 + pixelTextWidth('MALLOW', 2) + 6;
    for (let i = 0; i < MAX_PUFFS; i++) {
      const pip = this.add.rectangle(pipX + i * 8, 8, 5, 5, 0xff8a78).setScrollFactor(0).setDepth(20).setOrigin(0, 0);
      this.pips.push(pip);
    }
    this.overlay = this.add
      .rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x120c1c, 0.55)
      .setScrollFactor(0)
      .setDepth(40)
      .setVisible(false);
    this.pauseLabel = this.add.graphics().setScrollFactor(0).setDepth(41).setVisible(false);
    const label = 'PAUSED';
    drawPixelText(
      this.pauseLabel,
      Math.round((VIEW_W - pixelTextWidth(label, 3)) / 2),
      68,
      label,
      0xfff1ea,
      3,
    );
  }

  private punch(kind: Squash, ms: number) {
    this.squashKind = kind;
    this.squashUntil = this.time.now + ms;
  }

  private bits(x: number, y: number) {
    for (let i = 0; i < 5; i++) {
      const bit = this.add.rectangle(x + (i - 2) * 3, y - 2, 2, 2, 0xfff0ea).setDepth(4);
      this.tweens.add({
        targets: bit,
        y: y + 8 + (i % 3) * 2,
        x: x + (i - 2) * 5,
        alpha: 0,
        duration: 280,
        onComplete: () => bit.destroy(),
      });
    }
  }

  update(time: number, delta: number) {
    const { held, edges } = takeEdges();
    if (edges.start) this.togglePause();

    const body = this.hero.body as Phaser.Physics.Arcade.Body;
    this.publish(body);
    if (this.paused) return;

    const onGround = body.blocked.down || body.touching.down;
    if (onGround && body.velocity.y >= 0) {
      this.coyote = 110;
      if (!this.wasGround) {
        this.puffs = MAX_PUFFS;
        this.jumpKind = 'none';
        if (time > 300) this.punch('land', 120);
      }
    } else if (!onGround) {
      this.coyote -= delta;
    }

    if (edges.a) this.jumpBuffer = 130;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - delta);

    const canHop = onGround || this.coyote > 0;
    if (this.jumpBuffer > 0 && canHop) {
      this.jumpBuffer = 0;
      this.coyote = 0;
      body.setVelocityY(JUMP_V);
      this.jumpKind = 'rise';
      this.punch('jump', 150);
    } else if (edges.a && !onGround && this.puffs > 0) {
      this.puffs -= 1;
      this.jumpBuffer = 0;
      body.setVelocityY(PUFF_V);
      this.jumpKind = 'puff';
      this.punch('puff', 140);
      this.bits(body.center.x, body.bottom);
    }

    if (!held.a && this.jumpKind === 'rise' && body.velocity.y < 0) {
      body.setVelocityY(body.velocity.y * 0.48);
      this.jumpKind = 'cut';
    }

    let vx = 0;
    if (held.left) vx -= SPEED;
    if (held.right) vx += SPEED;
    body.setVelocityX(vx);
    if (held.left && !held.right) this.visual.setFlipX(true);
    else if (held.right && !held.left) this.visual.setFlipX(false);

    this.wasGround = onGround;
    this.pose(time, onGround, body);
    this.pips.forEach((pip, i) => pip.setFillStyle(i < this.puffs ? 0xff8a78 : 0x3a3158));
    this.publish(body);
  }

  private pose(time: number, onGround: boolean, body: Phaser.Physics.Arcade.Body) {
    let sx = 1;
    let sy = 1;
    if (time < this.squashUntil) {
      if (this.squashKind === 'jump') {
        sx = 0.8;
        sy = 1.26;
      } else if (this.squashKind === 'land') {
        sx = 1.32;
        sy = 0.7;
      } else {
        sx = 1.28;
        sy = 0.74;
      }
    } else if (!onGround) {
      if (body.velocity.y < 0) {
        sx = 0.76;
        sy = 1.32;
      } else {
        sx = 1.12;
        sy = 0.84;
      }
    } else if (Math.abs(body.velocity.x) > 1) {
      const wobble = Math.sin(time / 55);
      sx = 1.05 + wobble * 0.04;
      sy = 0.95 - wobble * 0.04;
    } else {
      sy = 1 + Math.sin(time / 240) * 0.03;
      sx = 1 - (sy - 1);
    }
    this.visual.setScale(sx, sy);
    this.visual.setPosition(Math.round(body.center.x), Math.round(body.bottom));
    this.shadow.setPosition(Math.round(body.center.x), Math.round(body.bottom));
    this.shadow.setAlpha(onGround ? 0.55 : 0.28);
    this.shadow.setScale(onGround ? 1 : 0.62, onGround ? 1 : 0.7);
  }

  private togglePause() {
    this.paused = !this.paused;
    this.overlay.setVisible(this.paused);
    this.pauseLabel.setVisible(this.paused);
    if (this.paused) {
      this.physics.world.pause();
      this.tweens.pauseAll();
    } else {
      this.physics.world.resume();
      this.tweens.resumeAll();
    }
  }

  private publish(body: Phaser.Physics.Arcade.Body) {
    const onGround = body.blocked.down || body.touching.down;
    window.__mallow = {
      x: body.center.x,
      y: body.center.y,
      vx: body.velocity.x,
      vy: body.velocity.y,
      grounded: onGround,
      puffs: this.puffs,
      paused: this.paused,
    };
  }
}
