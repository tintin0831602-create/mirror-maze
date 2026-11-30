const MALLOW = [
  '......ooooo......',
  '....ooooooooo....',
  '...oooHBBBBooo...',
  '..ooSSHBBBBBBoo..',
  '.ooHSSHBBBBBBBoo.',
  '.ooHHPEBBBBPEBoo.',
  'ooBBBEEBBBBEEBBoo',
  'ooBBBEEBBBBEEBBoo',
  'ooBBBBBBBBBBBBBoo',
  '.oBBBBBBBBBBBBBo.',
  '.ooCCBBBBBBBCCoo.',
  '.ooCCBBMBBMBCCoo.',
  '..oooBBBMMBBooo..',
  '...ooFFBBBFFoo...',
  '....ooFFBFFoo....',
];

const MALLOW_COLORS: Record<string, string | null> = {
  '.': null,
  o: '#9e3a4c',
  B: '#ff8a78',
  H: '#ffc8bc',
  S: '#fff4ee',
  P: '#fff8f4',
  E: '#2c2236',
  C: '#ffa8b6',
  M: '#d8586c',
  F: '#c44e62',
};

const GLYPHS: Record<string, string[]> = {
  A: ['01110', '10001', '11111', '10001', '10001'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  L: ['10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '01110'],
  P: ['110', '101', '110', '100', '100'],
  S: ['111', '100', '111', '001', '111'],
  U: ['101', '101', '101', '101', '111'],
  W: ['10001', '10001', '10101', '11011', '10001'],
};

function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number) {
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) throw new Error(`Could not allocate texture ${key}`);
  return texture;
}

function paintRows(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  colors: Record<string, string | null>,
  originX = 0,
  originY = 0,
) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colors[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(originX + x, originY + y, 1, 1);
    }
  });
}

export function paintTextures(scene: Phaser.Scene) {
  const hero = canvasTexture(scene, 'mallow', MALLOW[0].length, MALLOW.length);
  paintRows(hero.getContext(), MALLOW, MALLOW_COLORS);
  hero.refresh();

  const shadow = canvasTexture(scene, 'shadow', 8, 3);
  paintRows(shadow.getContext(), ['..oooo..', '.oooooo.', '..oooo..'], { '.': null, o: '#140c18' });
  shadow.refresh();

  const tiles = canvasTexture(scene, 'tiles', 16, 64);
  const ctx = tiles.getContext();
  stone(ctx, 16, 0);
  plank(ctx, 32);
  stone(ctx, 48, 1);
  tiles.refresh();
}

function stone(ctx: CanvasRenderingContext2D, y0: number, variant: number) {
  ctx.fillStyle = '#3e4c70';
  ctx.fillRect(0, y0, 16, 16);
  ctx.fillStyle = '#7d8eb8';
  ctx.fillRect(0, y0, 16, 2);
  ctx.fillRect(0, y0, 1, 16);
  ctx.fillStyle = '#28344e';
  ctx.fillRect(0, y0 + 14, 16, 2);
  ctx.fillRect(15, y0, 1, 16);
  ctx.fillStyle = variant ? '#334060' : '#536488';
  const spots = variant
    ? [
        [3, 5],
        [10, 8],
        [6, 11],
      ]
    : [
        [8, 4],
        [4, 9],
        [12, 11],
      ];
  for (const [x, y] of spots) ctx.fillRect(x, y0 + y, 2, 2);
}

function plank(ctx: CanvasRenderingContext2D, y0: number) {
  ctx.fillStyle = '#d4785a';
  ctx.fillRect(0, y0, 16, 16);
  ctx.fillStyle = '#f2c2a0';
  ctx.fillRect(0, y0, 16, 3);
  ctx.fillStyle = '#8a4038';
  ctx.fillRect(0, y0 + 13, 16, 3);
  ctx.fillStyle = '#f7d7b8';
  ctx.fillRect(2, y0 + 1, 4, 1);
  ctx.fillStyle = '#a45448';
  ctx.fillRect(0, y0 + 7, 16, 1);
}

export function drawPixelText(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  text: string,
  color: number,
  scale = 1,
) {
  g.fillStyle(color, 1);
  let cursor = x;
  for (const ch of text) {
    const rows = GLYPHS[ch];
    if (!rows) {
      cursor += 4 * scale;
      continue;
    }
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        if (row[rx] === '1') g.fillRect(cursor + rx * scale, y + ry * scale, scale, scale);
      }
    });
    cursor += (rows[0].length + 1) * scale;
  }
}

export function pixelTextWidth(text: string, scale = 1) {
  let width = 0;
  for (const ch of text) {
    const rows = GLYPHS[ch];
    width += ((rows?.[0].length ?? 3) + 1) * scale;
  }
  return width - scale;
}
