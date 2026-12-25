import { drawAvatar } from './avatar.js';

export function beachArt(map) {
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 2048;
  const ctx = atlas.getContext('2d');
  const sprites = {};
  let seed = 41;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function sprite(name, x, y, w, h, paint) {
    sprites[name] = [x, y, w, h];
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();
    paint(w, h);
    ctx.restore();
  }
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function poly(color, ...coords) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
  function oval(color, x, y, rx, ry) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function gradient(colors, w, h) {
    const fill = ctx.createLinearGradient(0, 0, 0, h);
    colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
    rect(fill, 0, 0, w, h);
  }
  sprite('sky', 0, 0, 2048, 340, (w, h) => {
    gradient(map.sky, w, h);
    for (let i = 0; i < 56; i++) {
      const x = random() * w, y = random() * 190;
      poly('#ffe6be40', x, y, x + random() * 170, y + 2, x + 48, y + 4);
    }
    for (const edge of [0, 1]) {
      ctx.save();
      ctx.translate(edge * w, h);
      if (edge) ctx.scale(-1, 1);
      poly('#b0779b', 0, -68, 127, -43, 252, -80, 392, -21, 510, -30, 655, 0, 0, 0);
      poly('#825e91', 0, -52, 114, -26, 221, -36, 390, 0, 0, 0);
      ctx.restore();
    }
  });
  sprite('sea', 0, 344, 2048, 128, (w, h) => {
    gradient(map.sea, w, h);
    for (let i = 0; i < 260; i++) {
      const x = random() * w, y = random() * h;
      poly(i % 2 ? '#edffff36' : '#35559022', x, y, x + 40 + random() * 100, y + 1, x + 22, y + 4);
    }
    for (let i = 0; i < 48; i++) {
      const x = map.sun * w + (random() - 0.5) * (140 + i * 4);
      rect('#ffe4aa9c', x - 40, i * 2.5, random() * 90 + 12, 2);
    }
  });
  sprite('sand', 0, 480, 2048, 536, (w, h) => {
    gradient(map.sand, w, h);
    for (let i = 0; i < 130; i++) {
      const x = random() * w, y = random() * h;
      poly('#fff2af20', x, y, x + 170, y - 4, x + 55, y + 11);
    }
    for (let i = 0; i < 12500; i++) {
      const y = random() * h;
      rect(i % 2 ? '#a95f3825' : '#fff7d664', random() * w, y, 1 + y / 215, 0.8 + y / 600);
    }
  });
  sprite('palm', 0, 1024, 512, 512, () => {
    poly('#8a4b42', 226,510, 209,390, 220,262, 272,136, 290,146, 247,276, 245,395, 266,510);
    poly('#c07850', 244,510, 220,390, 232,267, 274,143, 284,142, 241,276, 236,395, 256,510);
    for (let i = 0; i < 9; i++) {
      const x = 229 + (i - 3) ** 2 * 1.34, y = 481 - i * 36;
      poly('#65354899', x - 12, y, x + 15, y - 7, x - 8, y + 6);
    }
    const leaves = [
      [45,95,139,12], [489,116,423,26], [172,12,238,10],
      [403,8,318,0], [32,232,102,92], [477,261,456,125],
      [121,309,149,138], [349,319,390,148]
    ];
    leaves.forEach(([x,y,cx,cy], i) => {
      const mx = (x + cx + 280) / 3, my = (y + cy + 140) / 3;
      poly(i % 2 ? '#15827d' : '#227370', 280,141, cx,cy, x,y, mx,my + 27);
      poly(i % 3 ? '#65bd80' : '#91d37d', 280,141, cx,cy, x,y, mx,my - 3);
      poly('#2f9b78', 280,141, mx,my - 3, x,y, mx,my + 10);
    });
    for (const [x,y] of [[264,164],[297,157],[281,178]]) {
      oval('#78433b',x,y,17,18);
      oval('#ad6141',x + 4,y - 5,11,10);
    }
    poly('#4a9475', 200,512, 168,465, 220,492, 209,450, 250,501, 309,460, 271,512);
  });
  sprite('hut', 520, 1024, 512, 384, () => {
    rect('#80443a', 65, 114, 382, 266);
    rect('#522f46', 91, 152, 328, 116);
    for (let x = 70; x < 434; x += 32) rect('#df8a4c', x, 271, 28, 106);
    for (const x of [85,395]) rect('#ffc370', x, 134, 19, 135);
    for (let i = 0; i < 11; i++) {
      const x = 120 + i * 25;
      const color = ['#ff9474','#69dbb0','#f6cc55'][i % 3];
      rect(color, x, 231, 14, 24);
      rect(color, x + 4, 222, 6, 10);
    }
    rect('#ffdb92', 45, 254, 420, 19);
    poly('#99493d', 8,151, 122,43, 376,43, 504,151, 487,177, 27,177);
    poly('#ffbb4d', 8,151, 122,28, 380,28, 504,151);
    for (let i = 0; i < 12; i++) {
      const x = 12 + i * 41;
      poly(i % 2 ? '#ed8e40' : '#ffd46a', 122 + i*21,29, x,151, x+28,167, x+41,151);
    }
    rect('#277577', 146, 49, 220, 66);
    ctx.fillStyle = '#fff6cd';
    ctx.font = '900 43px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('JUICE', 256, 97);
    for (let i = 0; i < 9; i++) {
      const x = 68 + i * 46;
      poly(i % 2 ? '#ff6f62' : '#56d8b9',x,177,x+34,177,x+16,205);
    }
    for (const x of [140,340]) {
      rect('#814b46', x - 7, 325, 14, 59);
      rect('#3f6263', x - 34, 311, 68, 17);
      rect('#5fd5bd', x - 34, 304, 68, 12);
    }
  });
  sprite('chair', 1040, 1024, 240, 384, () => {
    for (const x of [64,176]) {
      const end = x < 120 ? 15 : 225;
      poly('#a65e43', x-12,115,x+8,115,end+9,382,end-9,382);
      poly('#ffe8b0', x-9,115,x,115,end,382,end-7,382);
    }
    for (let i=0; i<5; i++) rect('#fbe7b9',52-i*6,195+i*39,136+i*12,9);
    rect('#b34743',47,55,146,116);
    rect('#fc7551',54,55,132,101);
    rect('#ffefd0',107,68,26,74);
    rect('#ffefd0',83,92,74,26);
    rect('#fff2c7',17,154,206,19);
    for (const x of [22,203]) rect('#ffdb9b',x,110,15,44);
  });
  sprite('board', 1290, 1024, 400, 300, () => {
    for (const x of [50,320]) rect('#7b4034',x,32,30,268);
    rect('#753838', 0, 16, 400, 195);
    for (let i = 0; i < 4; i++) rect('#ba693b', 5, 17+i*46, 390, 42);
    for (const x of [31,214]) {
      rect('#302941',x,43,155,138);
      rect(x === 31 ? '#ff806f' : '#58d6bf',x,36,155,15);
    }
    for (const x of [15,385]) for (const y of [31,191]) oval('#ffd980',x,y,6,6);
  });
  sprite('sun', 1700, 1024, 340, 340, () => {
    const glow = ctx.createRadialGradient(170,170,60,170,170,170);
    glow.addColorStop(0,'#ffe28a99');
    glow.addColorStop(1,'#ffb95100');
    rect(glow,0,0,340,340);
    oval('#fff1ab',170,170,88,88);
  });
  for (const [i,name] of ['umbrella','parasol'].entries()) {
    sprite(name, 520 + i * 355, 1416, 348, 280, () => {
      rect('#994e47',166,16,14,264);
      rect('#ffeabe',170,16,7,264);
      for (let j = 0; j < 6; j++) {
        const x = 6 + j * 56;
        const color = j % 2 ? '#fff3ca' : i ? '#2fbcb1' : '#ff665e';
        poly(color,174,9,x,96,x+28,115,x+56,96);
        poly('#64294030',x,96,x+28,115,x+56,96);
      }
      oval('#fff2c9',174,10,8,8);
    });
  }
  sprite('cloud', 1240, 1416, 480, 125, () => {
    poly('#ffdbcaad',5,91,80,68,116,72,162,25,226,16,273,52,326,39,375,73,476,94,330,105,98,102);
    poly('#ffeecac9',80,68,116,72,162,25,226,16,266,48,194,33,130,86);
    poly('#fcbdc595',8,92,211,79,474,94,320,110);
  });
  sprite('wave', 1240, 1550, 640, 64, () => {
    poly('#fffae6bb',0,36,150,15,294,33,427,13,640,36,640,42,427,26,302,52,148,32,0,42);
  });
  sprite('shadow', 1730, 1420, 240, 90, () => oval('#90495443',120,45,120,44));
  sprite('seat', 0, 1624, 240, 80, () => {
    rect('#794435', 25, 12, 190, 35);
    rect('#e7a869', 20, 2, 200, 16);
    for (const x of [38, 180]) rect('#955133', x, 39, 22, 24);
  });
  for (let i = 0; i < 8; i++) {
    sprite('fan' + i, i * 248, 1720, 240, 300, () => {
      ctx.translate(120,263);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-120,-263,240,224);
      ctx.clip();
      drawAvatar(ctx, [4,98,25,136,205,39,180,10][i], i%2, true, 1);
      ctx.restore();
      for (const x of [-22,22]) {
        oval('#4e405f',x,-40,20,16);
        oval('#f4ba8d',x,-25,12,15);
        oval('#fff1d4',x,-12,18,13);
        oval('#edb076',x,-8,13,6);
      }
    });
  }
  return { atlas, sprites };
}
