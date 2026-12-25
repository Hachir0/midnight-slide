"use strict";

// The original practice area, signs, skyline and shared texture atlas.
const neon = 0xcbff2d,
  pink = 0xff1761,
  blue = 0x00caff,
  icy = 0x98faff,
  deep = 0x171c35,
  gray = 0x545e80,
  white = 0xf5ffff,
  lightList = [],
  islands = [
    [-39, 32, 8, blue],
    [39, 32, 8, pink],
    [-39, -38, 8, pink],
    [39, -38, 8, blue],
    [0, -87, 12, neon],
    [0, 89, 10, neon],
    [-80, -3, 5, blue],
    [80, -3, 5, pink],
  ];
let signs = {},
  city,
  track,
  coneMesh;
function glowing(x, y, z, c, size, a = 1) {
  lightList.push([x, y, z, ...co(c), size, a]);
}
function roadMarker(c) {
  return (x, z, a, b, w, col, dash = []) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(x, z);
    c.lineTo(a, b);
    c.stroke();
  };
}
function textures() {
  let c = sheet(2048),
    rect = (x, y, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
  rect(0, 0, 2048, 2048, "#080c1e");
  for (let i = 0; i < 8; i++) {
    let ox = (i % 4) * 512,
      oy = floor(i / 4) * 512;
    let palettes = [
      ["#c4f9ff", "#597cbd", "#4269aa", "#6ea6f2"],
      ["#ffe4be", "#ffab65", "#b0d1ee", "#7584a4"],
      ["#bcb3ee", "#a381c2", "#f87e9e", "#faf1e8"],
      ["#32a3db", "#2bdafe", "#bfc9ff", "#5789cc"],
    ][i % 4];
    let w = i % 2 ? 32 : 16,
      h = i > 3 ? 16 : 32;
    for (let y = oy; y < oy + 512; y += h) {
      let chance = rnd(0.03, 0.61),
        row = rnd();
      for (let x = ox; x < ox + 512; x += w) {
        let lit = rnd() < chance;
        c.globalAlpha = lit ? rnd(0.28, 1) : rnd(0.016, 0.095);
        rect(x + 2, y + 2, w - (i > 3 ? 5 : 3), h * (i > 3 ? 0.55 : 0.68), palettes[floor(rnd(0, 4))]);
        if (row > 0.72 && lit) {
          c.globalAlpha = 0.4;
          rect(x + w * 0.6, y + 2, 2, h * 0.67, "#101427");
        }
      }
      c.globalAlpha = 1;
    }
  }
  let labels = [
    ["MIDNIGHT   ///", "#d5ff3b"],
    ["東京湾岸", "#f82577"],
    ["SLIDE   01", "#44ecff"],
    [">>>", "#e9ffbb"],
    ["ドリフト", "#55dfff"],
    ["N   /   S", "#ff3972"],
    ["BAY  09", "#ffffff"],
    ["夜 間 走 行", "#ff96e8"],
    [">>>", "#48edff"],
    ["<<<", "#ff2672"],
    ["//   APEX", "#fff"],
    ["港 区", "#35f1ff"],
    [">>>", "#ceff26"],
    ["S L I D E", "#ffffff"],
    ["NS  //  09", "#caff32"],
    ["東 京", "#ff3074"],
  ];
  labels.forEach(([s, color], i) => {
    let x = (i % 4) * 512,
      y = 1024 + floor(i / 4) * 256;
    rect(x, y, 512, 256, "#080e23");
    rect(x + 6, y + 9, 500, 6, color);
    rect(x + 6, y + 241, 500, 6, color);
    c.save();
    c.translate(x + 256, y + 134);
    c.transform(1, 0, -0.16, 1, 0, 0);
    c.font = '900 177px "Impact","Yu Gothic",sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 14;
    c.fillText(s, 0, 0, 458);
    c.restore();
    signs[i] = [(x + 3) / 2048, (y + 3) / 2048, (x + 509) / 2048, (y + 253) / 2048];
  });
  atlas = upload(c.canvas);
  c = sheet(4096, 4096);
  c.fillStyle = "#000";
  c.fillRect(0, 0, 4096, 4096);
  c.translate(2048, 2048);
  c.scale(4096 / 216, 4096 / 266);
  const line = roadMarker(c);
  const yel = "#f2a83c",
    wh = "#becce0";
  for (let s of [-1, 1]) {
    line(s * 103, -128, s * 103, 128, 0.25, yel);
    line(-103, s * 128, 103, s * 128, 0.25, yel);
    line(6 * s, 66, 6 * s, -65, 0.19, wh, [4, 4]);
    line(62 * s, -122, 62 * s, 122, 0.14, wh, [3, 4]);
    line(-99, 61 * s, 99, 61 * s, 0.14, wh, [3, 4]);
    for (let i = -120; i <= 120; i += 4) {
      line(102 * s, i, 95 * s, i, 0.135, wh);
      line(95 * s, i, 95 * s, i + 0.45, 0.15, wh);
    }
    for (let i = -80; i < 90; i += 4) line(i, s * 127, i, s * 119, 0.16, wh);
    for (let i = -7; i < 8; i++) {
      line(10 * s, i * 7, 10 * s, i * 7 + 3.4, 0.15, wh);
      line(10 * s, i * 7, 13 * s, i * 7, 0.16, wh);
      line(10 * s, i * 7 + 3.4, 13 * s, i * 7 + 3.4, 0.16, wh);
    }
  }
  for (let [x, z, r] of islands) {
    for (let [a, w, col, g] of [
      [0.7, 0.32, yel, []],
      [3, 0.18, wh, [1.8, 1.8]],
      [17, 0.18, wh, [4, 5]],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.setLineDash(g);
      c.beginPath();
      c.arc(x, z, r + a, 0, T);
      c.stroke();
    }
    c.setLineDash([]);
    for (let i = 0; i < 22; i++) {
      let angle = rnd(0, T),
        rad = rnd(r + 5, r + 15);
      c.strokeStyle = "rgba(75,90,120,0.12)";
      c.lineWidth = rnd(0.17, 0.38);
      c.beginPath();
      c.arc(x + rnd(-3, 3), z + rnd(-3, 3), rad, angle, angle + rnd(0.6, 3));
      c.stroke();
    }
  }
  for (let i of [35, 55, -32, 5]) {
    line(-5.9, i, 5.9, i, 0.28, wh);
    for (let s of [-1, 1]) {
      line(s * 5.9, i, s * 5.9, i + 4, 0.22, wh);
      line(s * 5.9, i + 4, s * 4.6, i + 4, 0.22, wh);
    }
  }
  for (let s of [-1, 1]) {
    line(s * 3.1, 42, s * 3.1, 49, 0.16, yel);
    line(s * 3.45, 42, s * 3.45, 49, 0.08, yel);
  }
  c.font = "6px Impact";
  c.textAlign = "center";
  c.fillStyle = "#abb7d1";
  c.fillText("09", 0, 34);
  road = upload(c.canvas);
}
function sign(x, y, z, w, h, ang, i, br = 1) {
  let p = (a, b) => [x + cos(ang) * a * w, y + b * h, z - sin(ang) * a * w];
  quad(p(-0.5, 0.5), p(0.5, 0.5), p(0.5, -0.5), p(-0.5, -0.5), [br, br, br], 2, signs[i]);
}
function tower(x, z, w, h, d) {
  let i = floor(rnd(0, 8)),
    u = (i % 4) * 0.25 + 0.002,
    v = floor(i / 4) * 0.25 + 0.002,
    br = rnd(0.47, 1.05),
    b = [br, br, br];
  for (let s of [-1, 1]) {
    let a = x + (w * s) / 2,
      q = z + (d * s) / 2;
    for (let y = h; y > -25; y -= 51) {
      quad([x - w / 2, y, q], [x + w / 2, y, q], [x + w / 2, y - 51, q], [x - w / 2, y - 51, q], b, 3, [
        u,
        v,
        u + min(0.246, w * 0.006),
        v + 0.246,
      ]);
      quad([a, y, z - d / 2], [a, y, z + d / 2], [a, y - 51, z + d / 2], [a, y - 51, z - d / 2], b, 3, [
        u,
        v,
        u + min(0.246, d * 0.006),
        v + 0.246,
      ]);
    }
  }
  let c = [blue, pink, 0x9284fc, 0x3e79ff, 0xff415d][floor(rnd(0, 5))];
  if (rnd() < 0.42) {
    for (let s of [-1, 1])
      box(x + (s * w) / 2, h * 0.65, z + (Math.sign(-z) * d) / 2, 0.32, h * 0.7, 0.32, c, 1);
    box(x, h, z, w + 0.2, 0.37, d + 0.2, c, 1);
  }
  box(x, h + 1, z, w * 0.77, 2.1, d * 0.78, deep);
  if (rnd() < 0.5) {
    box(x, h + 4, z, 0.3, 7, 0.3, gray);
    box(x, h + 7.6, z, 0.62, 0.65, 0.62, 0xff1244, 1);
    glowing(x, h + 7.8, z, pink, 6, 0.86);
  }
  if (rnd() < 0.33)
    sign(
      x,
      h - 6,
      z + Math.sign(-z) * (d * 0.5 + 0.15),
      w * 0.9,
      9,
      z > 0 ? PI : 0,
      [0, 13, 7, 5, 11, 15, 6, 10][floor(rnd(0, 8))],
      1.2,
    );
}
function cityscape() {
  for (let j = 0; j < 3; j++) {
    let radius = [792, 855, 925][j];
    for (let i = 0; i < [37, 48, 57][j]; i++) {
      let a = (i * T) / [37, 48, 57][j] + j * 0.38,
        r = radius + rnd(-23, 25);
      let h = rnd(70, 210) + j * rnd(8, 39);
      if (i % 8 === 1) h *= 1.53;
      let x = sin(a) * r,
        z = cos(a) * r;
      if (x < -84 && z < -45 && x > -182 && j == 0) h *= 0.36;
      if (z < 0 && x < 8 && x > -150) h *= 0.68;
      tower(x, z, rnd(12, 31) + 4 * j, h, rnd(14, 32));
    }
  }
  city = makeMesh();
  local = mat(tr(-192, 46, -192), ry(0.82));
  for (let r of [43, 45, 38, 9]) {
    let pt = (i) => [r * cos((i * T) / 80), r * sin((i * T) / 80), 0];
    for (let i = 0; i < 80; i++) {
      tube(pt(i), pt(i + 1), 0.245, r == 45 ? pink : r == 38 ? blue : 0xd683ff, 1, 4, 0.19, false);
      if (r == 43 && i % 2 == 0) {
        tube([0, 0, 0], pt(i), 0.103, 0x923c89, 1, 3, 0.103, false);
        box(...pt(i), 2.1, 1.4, 1.6, 0xff71b3, 1);
      }
    }
  }
  for (let s of [-1, 1]) tube([0, 0, 0], [s * 22, -45.9, 0], 0.85, gray);
  local = tr(0, 0, -410);
  for (let i of [-1, 1]) {
    let x = i * 68;
    for (let s of [-1, 1]) {
      tube([x + s * 8, 0, -151], [x + s * 2, 76, -151], 1.45, gray, 0, 6);
      tube([x + s * 8, 0, -149.5], [x + s * 2, 76, -149.5], 0.17, blue, 1, 4);
      for (let j = 1; j <= 12; j++)
        tube([x, 74 - j * 2, -150], [x + s * (j * 4 + 7), 9, -150], 0.12, 0x95abee, 1, 3, 0.12, false);
    }
    box(x, 71, -151, 5, 4, 2, gray);
    box(x, 77, -151, 6, 0.45, 3, pink, 1);
  }
  box(0, 8, -151, 340, 3, 7, deep);
  box(0, 9, -147.45, 340, 0.27, 0.15, 0xddd4ff, 1);
  local = id;
  landmarks = makeMesh();
}
function lamp(x, z, a, c = icy, height = 11) {
  let dx = sin(a),
    dz = cos(a),
    h = height;
  tube([x, 0, z], [x, h, z], 0.145, 0x35384c, 0, 8, 0.075);
  box(x, h, z, 4.2, 0.23, 0.55, deep, 0, ry(a));
  for (let i of [-1.6, -0.6, 0.6, 1.6]) {
    let u = x + i * dz,
      v = z - i * dx;
    box(u, h - 0.14, v, 0.83, 0.3, 0.56, c, 1, ry(a));
    glowing(u, h - 0.24, v, c, 6, 1.24);
  }
  box(x, 2, z, 0.24, 3.8, 0.24, c, 1);
}
function arena() {
  for (let [x, z, r, c] of islands) {
    let pt = (i, h, e = 0) => [x + (r + e) * sin((i * T) / 48), h, z + (r + e) * cos((i * T) / 48)];
    tube([x, 0, z], [x, 0.67, z], r, 0x3c415a, 0, 48, r - 0.18);
    for (let i = 0; i < 48; i++) {
      quad(pt(i, 0.58), pt(i + 1, 0.58), pt(i + 1, 0.38), pt(i, 0.38), i % 4 ? c : deep, 1);
      if (i % 6 == 0) {
        let a = (i * T) / 48;
        box(...pt(i, 1, -1.29), 0.15, 1.35, 0.15, gray);
        sign(...pt(i, 1.43, -1.13), 3.7, 1.39, a, c == pink ? 9 : c == blue ? 8 : 12, 1.45);
      }
    }
    lamp(x, z, 0, c, 10);
    for (let s of [-1, 1]) {
      box(x + 2 * s, 3, z, 0.15, 5, 0.15, gray);
      sign(x, 4.75, z + s * 0.24, 7, 2.9, s == 1 ? 0 : PI, c == pink ? 1 : c == blue ? 4 : 0, 1.35);
    }
  }
  track = makeMesh();
  box(0, 0.044, 0, 0.49, 0.088, 0.49, 0x282735);
  tube([0, 0.086, 0], [0, 0.72, 0], 0.2, 0xff4c11, 8, 12, 0.046);
  tube([0, 0.35, 0], [0, 0.473, 0], 0.14, 0xfff5dc, 1, 12, 0.112);
  coneMesh = makeMesh();
}
