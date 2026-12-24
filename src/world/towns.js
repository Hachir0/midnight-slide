"use strict";

// The town atlas has eight 512 x 256 tiles. Each tile contains an upper
// storey, a sign and a ground floor, which can be stacked independently.
function townAtlas(styles) {
  const c = sheet(1024),
    snow = worldId === 1,
    sea = worldId === 2;
  const css = (col) => "#" + col.toString(16).padStart(6, "0");
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  styles.forEach(([name, wall, trim], i) => {
    c.save();
    c.translate((i % 2) * 512, floor(i / 2) * 256);
    rect(0, 0, 512, 256, css(wall));
    if (!sea) {
      // Timber siding and painted corner boards.
      for (let y = 0; y < 256; y += 9) {
        rect(0, y, 512, 1, "#28150d4d");
        rect(0, y + 1, 512, 1, "#ffe4be26");
      }
      for (const x of [2, 493]) rect(x, 0, 17, 256, css(trim));
    }
    function windowPane(cx, y, w, h, lit) {
      const x = cx - w / 2;
      const glass = c.createLinearGradient(0, y, 0, y + h);
      glass.addColorStop(0, lit ? "#ffe39b" : sea ? "#60b8d5" : "#6e8a94");
      glass.addColorStop(0.57, lit ? "#ffb84f" : "#335465");
      glass.addColorStop(1, lit ? "#b9582b" : "#192f40");
      rect(x - 5, y - 5, w + 10, h + 13, "#1a142244");
      rect(x - 4, y - 4, w + 8, h + 8, sea ? "#fff6df" : "#432c28");
      rect(x, y, w, h, glass);
      for (const f of [0.25, 0.5, 0.75]) rect(x + w * f - 2, y, 4, h, "#21303e");
      rect(x, y + h * 0.32, w, 3, "#223244");
      rect(x - 7, y + h + 3, w + 14, 5, "#f5e1bd");
    }
    for (let j = 0; j < 4; j++) {
      const x = 70 + j * 124;
      for (const dx of [-51, 35]) rect(x + dx, 17, 16, 57, css(trim));
      windowPane(x, 20, 54, 51, snow && (j + i) % 3 !== 0);
    }
    for (const x of [119, 393]) windowPane(x, 177, sea ? 150 : 116, 52, snow || (!sea && i % 2));
    rect(210, 165, 92, 91, css(trim));
    rect(217, 171, 78, 85, sea ? "#326b7e" : "#482b29");
    for (const x of [221, 259]) {
      rect(x, 176, 32, 45, snow ? "#ffbf5d" : "#71999b");
      rect(x, 226, 32, 24, css(trim));
    }
    rect(250, 212, 3, 10, "#ffd172");
    rect(0, 0, 512, 8, "#15222a48");
    rect(0, 160, 512, 9, "#15222a48");

    const cream = sea ? "#ffffff" : "#ffe5ae";
    rect(0, 96, 512, 64, css(trim));
    rect(5, 100, 502, 56, cream);
    rect(8, 102, 496, 52, css(trim));
    for (const x of [32, 480]) {
      c.save();
      c.translate(x, 128);
      c.rotate(PI / 4);
      rect(-6, -6, 12, 12, cream);
      c.restore();
    }
    c.fillStyle = cream;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = sea ? "900 44px sans-serif" : 'bold 47px Georgia, serif';
    c.fillText(name, 256, 130, 397);
    c.restore();
  });
  return upload(c.canvas);
}

// Prefer a frontage visible just ahead of the first town fast-travel stop.
function townLandmark(sites) {
  const [, sx, sz, a] = streetPlans[worldId].stops[0];
  function score({ x, z, yaw }) {
    const along = (x - sx) * sin(a) - (z - sz) * cos(a),
      side = (x - sx) * cos(a) + (z - sz) * sin(a);
    return hypot(along - 35, abs(side) - 18) + (side * sin(a - yaw) < -10 ? 0 : 55);
  }
  return sites.slice().sort((a, b) => score(a) - score(b))[0];
}

function makeTowns(flush, shade) {
  const snow = worldId === 1,
    sea = worldId === 2,
    wood = 0x653c2d,
    frost = 0xf6faff;
  const styles = snow
    ? [
        ["ALPENHOF", 0xf1dfbb, 0x962d30],
        ["SKI CLUB", 0xb27146, 0x194d4d],
        ["BÄCKEREI", 0xfcebd6, 0x754236],
        ["CHALET", 0xa9603f, 0x893033],
        ["PENSION", 0xf2cc9c, 0x35635b],
        ["SKI RENT", 0xbb8254, 0x25445d],
        ["EDELWEISS", 0xf5ebd6, 0x994535],
        ["KAMIN", 0x905637, 0x43332e],
      ]
    : sea
      ? [
          ["GRAND AZUR", 0xfff8ea, 0x166794],
          ["GELATO", 0xffcbba, 0xde5d5a],
          ["MARINA", 0xf3edcf, 0x0b8291],
          ["BISTRO", 0xfcd673, 0x26737d],
          ["VILLA LUNA", 0xf8ece7, 0x5c70a9],
          ["CAFFÈ", 0xa5dfd1, 0x197788],
          ["PIZZERIA", 0xf4cb8d, 0xc8443b],
          ["RIVIERA", 0xfcf5e6, 0x20618d],
        ]
      : [
          ["RODEO", 0xc97843, 0x903b28],
          ["SALOON", 0xcf7950, 0x712e24],
          ["SHERIFF", 0xffd18c, 0x37302e],
          ["HOTEL", 0xb34a37, 0x672a23],
          ["GENERAL STORE", 0xe7bc84, 0x245359],
          ["STABLES", 0x9f4b35, 0x512826],
          ["BANK", 0x88af9c, 0x23484a],
          ["BLACKSMITH", 0xb5845f, 0x443336],
        ];

  // Buildings use the same local transform for rendering and physical bounds.
  function solid(x, z, w, d, color) {
    const [cx, , cz] = transform(local, [x, 0, z]),
      a = abs(local[0]),
      b = abs(local[2]);
    blocks.push([cx, cz, (a * w + b * d) / 2, (b * w + a * d) / 2, color]);
  }
  function panel(i, band, x1, z1, x2, z2, y, h, tint = 0xffffff) {
    const u = (i % 2) * 512,
      v = floor(i / 2) * 256,
      top = [0, 96, 160][band],
      bottom = [96, 160, 256][band];
    quad([x1, y + h, z1], [x2, y + h, z2], [x2, y, z2], [x1, y, z1], tint, 9, [
      (u + 2) / 1024, (v + top + 2) / 1024, (u + 510) / 1024, (v + bottom - 2) / 1024,
    ]);
  }
  function storey(i, w, y, height, ground) {
    // Surface quads meet at the corners, without a second face under the texture.
    const r = w / 2;
    panel(i, ground ? 2 : 0, -r, 4.5, r, 4.5, y, height);
    panel(i, 0, r, -5.5, -r, -5.5, y, height, 0xcdc9cd);
    for (const s of [-1, 1])
      panel(i, 0, s * r, -5.5, s * r, 4.5, y, height, 0xd8d5de);
  }
  function signboard(i, w, y, z) {
    const h = w / 8;
    panel(i, 1, -w / 2, z, w / 2, z, y, h);
    box(0, y + h / 2, z - 0.17, w + 0.18, h + 0.16, 0.31, styles[i][2]);
  }
  function gable(w, y, rise, wall, roof) {
    const half = w / 2 + 0.72,
      angle = atan2(rise, w / 2);
    for (const s of [-1, 1]) {
      const z = 5 * s - 0.5;
      tri([-w / 2, y, z], [w / 2, y, z], [0, y + rise, z], wall);
      box(half * s / 2, y + rise - half * tan(angle) / 2, -0.5,
        half / cos(angle) + 0.14, snow ? 0.55 : 0.3, 11.6, roof, 0, rz(-s * angle));
    }
  }
  function balcony(w, y, color) {
    box(0, y, 5.42, w, 0.23, 2.04, color);
    box(0, y + 0.54, 6.35, w, 0.8, 0.15, sea ? 0x5dabb8 : wood);
    box(0, y + 1, 6.35, w + 0.11, 0.15, 0.22, snow ? frost : color);
    for (const s of [-1, 1]) box((w / 2 - 0.1) * s, y + 0.56, 5.43, 0.2, 0.91, 2, color);
  }
  function clockTower() {
    const base = local;
    for (let j = 0; j < 4; j++) {
      local = mat(base, mat(tr(0, 0, -1.5), ry(j * PI / 2)));
      const h = 17.55;
      for (const angle of [-1.03, 0.89])
        tube([0, h, 2.92], [sin(angle) * 1.23, h + cos(angle) * 1.23, 2.92], 0.09, 0x293d54, 1, 5);
      tube([0, h, 2.67], [0, h, 2.8], 1.58, 0xffe6a3, 1, 16);
      tube([0, h, 2.52], [0, h, 2.67], 1.85, 0x244255, 1, 16);
      tri([-3, 20.2, 3], [3, 20.2, 3], [0, 27, 0], frost);
    }
    local = base;
    box(0, 10, -1.5, 5, 20, 5, 0xf8e8cb);
    box(0, 15, -1.5, 5.45, 0.48, 5.45, wood);
    box(0, 20, -1.5, 5.75, 0.45, 5.75, 0x405067);
    tube([0, 26.8, -1.5], [0, 29, -1.5], 0.13, 0x624333, 0, 6);
    tri([0, 29, -1.5], [2, 28.5, -1.5], [0, 28, -1.5], 0xe43e2d);
  }
  function chalet(i, w, n, hero) {
    const [, wall, trim] = styles[i],
      h = 3.6 + 3.25 * n;
    if (hero || n > 1) signboard(i, w * 0.78, 3.56, 6.59);
    balcony(w + 0.42, 3.56, wood);
    for (const s of [-1, 1]) {
      box(s * (w / 2 - 0.46), 1.83, 6.23, 0.38, 3.66, 0.38, wood);
      box(s * (w / 2 - 0.1), h / 2, 4.56, 0.25, h, 0.24, trim);
    }
    if (n > 1) balcony(w * 0.72, 6.8, wood);
    gable(w, h, 3.9, wall, frost);
    const chimney = w * 0.31;
    box(chimney, h + 2, -2.4, 1, 4.3, 1, 0x814636);
    box(chimney, h + 4.2, -2.4, 1.17, 0.35, 1.17, frost);
    if (hero) clockTower();
  }
  function resort(i, w, n, hero) {
    const [, wall, trim] = styles[i],
      h = 3.6 + 3.25 * n;
    if (n !== 2) signboard(i, w * 0.82, 3.44, 6.59);
    for (let j = 0; j < n; j++) balcony(w + 0.52, 3.6 + j * 3.25, 0xfff8ea);
    // Striped, projecting sunshade over the promenade.
    for (let j = 0; j < 11; j++)
      box(((j - 5) * w) / 11, 3.01, 5.45, w / 11, 0.16, 2.13,
        j % 2 ? 0xfff5dc : trim, 0, rx(0.23));
    if (n === 1) gable(w, h, 2.8, wall, 0xd86541);
    else {
      box(0, h, -0.35, w + 0.68, 0.48, 11.24, frost);
      box(-1.3, h + 1.17, -1.5, w * 0.47, 2.1, 5, wall);
      box(-1.3, h + 2.3, -1.5, w * 0.5, 0.25, 5.25, trim);
      if (hero) {
        box(3.2, h + 3.1, 1, 0.13, 6.2, 0.13, 0x365568);
        tri([3.2, h + 6, 1], [6.8, h + 5.2, 1], [3.2, h + 4.4, 1], trim);
      }
    }
  }
  function western(i, w, n, tank) {
    const [, wall, trim] = styles[i],
      h = 3.6 + 3.25 * n;
    // Raised false fronts above a shaded boardwalk.
    signboard(i, w * 0.88, h + 0.14, 5.01);
    box(0, h + 0.84, 4.45, w + 0.2, 1.88, 0.53, wall);
    box(0, h + 1.84, 4.45, w + 0.64, 0.22, 0.86, trim);
    if (i % 2) box(0, h + 2.14, 4.45, w * 0.51, 0.4, 0.58, wall);
    box(0, h, -0.6, w + 0.28, 0.26, 10.36, 0x663827);
    if (n) balcony(w, 3.54, wood);
    else box(0, 3.36, 5.45, w + 0.45, 0.26, 2.43, trim, 0, rx(0.16));
    for (const f of [-0.46, -0.19, 0.19, 0.46])
      box(w * f, 1.73, 6.32, 0.24, 3.46, 0.24, wood);
    box(0, 0.23, 5.57, w, 0.46, 2.37, 0xad693e);
    if (tank) {
      // A stilted water tank gives the stables a distinctive skyline.
      for (const x of [-1.9, 1.9])
        for (const z of [-3.6, 0.2]) box(x, h + 2.3, z, 0.33, 4.6, 0.33, wood);
      box(0, h + 4.55, -1.7, 5.7, 0.35, 5.7, wood);
      tube([0, h + 4.7, -1.7], [0, h + 9.3, -1.7], 2.8, 0xb37448, 0, 12);
      for (const y of [5.4, 8.6])
        tube([0, h + y, -1.7], [0, h + y + 0.29, -1.7], 2.9, 0x423e39, 0, 12, 2.9, false);
      tube([0, h + 9.3, -1.7], [0, h + 10.8, -1.7], 3.15, 0x854331, 0, 12, 0.12);
    }
  }
  function corral() {
    // The gate is wide enough to drive through. Only the rails are solid.
    signboard(0, 11.9, 4.25, 6.83);
    for (const side of [-1, 1]) {
      const x = side * 7.5;
      box(4.5 * side, 3.17, 6.5, 0.55, 6.34, 0.55, wood);
      for (let j = -2; j <= 2; j++) box(x, 1.14, j * 3.25, 0.4, 2.28, 0.4, wood);
      for (const y of [0.55, 1.17, 1.79]) {
        box(x, y, 0, 0.23, 0.3, 13, 0xd19156);
        box(side * 6, y, 6.5, 3, 0.31, 0.21, 0xd19156);
      }
      solid(x, 0, 0.42, 13.42, wood);
      solid(side * 6, 6.5, 3.55, 0.55, wood);
    }
    for (const x of [-3.75, 0, 3.75]) box(x, 1.14, -6.5, 0.4, 2.28, 0.4, wood);
    for (const y of [0.55, 1.17, 1.79]) box(0, y, -6.5, 15, 0.31, 0.21, 0xd19156);
    solid(0, -6.5, 15, 0.42, wood);
  }

  // Keep the doorway and the first few metres beyond the kerb clear.
  function frontageProp(x, variant) {
    const z = 7.68,
      iron = 0x263645;
    function place(offset, radius, height, color) {
      const [u, , v] = transform(local, [offset, 0, z]);
      if (streetDistance(u, v) < 10 || (!snow && !sea && hypot(u - landmark.x, v - landmark.z) < 20))
        return false;
      islands.push([u, v, radius, color]);
      shade(u, v, radius * 1.4, radius, height);
      return true;
    }
    if (snow && place(x, 0.24, 4.5, iron)) {
      box(x, 0.35, z, 0.46, 0.7, 0.46, iron);
      box(x, 2.15, z, 0.16, 3.5, 0.16, iron);
      box(x, 3.9, z, 0.67, 0.15, 0.67, iron);
      for (const dx of [-0.29, 0.29])
        box(x + dx, 4.31, z, 0.06, 0.78, 0.62, iron);
      box(x, 4.31, z, 0.55, 0.72, 0.58, variant ? 0xffc15d : 0xffdb8b, 1);
      box(x, 4.74, z, 0.86, 0.12, 0.86, iron);
      tube([x, 4.8, z], [x, 5.13, z], 0.58, frost, 0, 4, 0.08);
    } else if (sea && place(x, 0.51, 2.5, 0x16859a)) {
      tube([x, 0, z], [x, 0.77, z], 0.36, variant ? 0xd7734f : 0x16859a, 0, 8, 0.51);
      tube([x, 0.72, z], [x, 0.84, z], 0.56, 0xfff0cc, 0, 8);
      tube([x, 0.84, z], [x, 2.17, z], 0.12, wood, 0, 5, 0.075);
      tube([x, 1.77, z], [x, 2.43, z], 0.32, 0x187852, 0, 7, 0.96, false);
      tube([x, 2.43, z], [x, 3.21, z], 0.96, 0x62ad52, 0, 7, 0.16);
    } else if (!snow && !sea) {
      for (const dx of [-0.57, 0.57]) {
        const u = x + dx;
        if (!place(u, 0.48, 1.15, wood)) continue;
        if (variant && dx > 0) {
          box(u, 0.46, z, 0.94, 0.92, 0.9, 0xb47742);
          for (const y of [0.09, 0.83]) box(u, y, z, 1, 0.15, 0.98, wood);
          box(u, 0.46, z + 0.47, 1.03, 0.14, 0.1, 0xe7a25e, 0, rz(0.6));
        } else {
          for (const y of [0.16, 0.95])
            tube([u, y, z], [u, y + 0.09, z], 0.45, iron, 0, 8, 0.45, false);
          tube([u, 0, z], [u, 0.6, z], 0.39, 0xa35731, 0, 8, 0.47, false);
          tube([u, 0.6, z], [u, 1.2, z], 0.47, 0xbc7842, 0, 8, 0.39);
        }
      }
    }
  }

  const sites = townSites(),
    landmark = townLandmark(sites),
    groups = new Map();
  sites.forEach((site, index) => {
    const x = floor(site.x / 96) * 96 + 48,
      z = floor(site.z / 96) * 96 + 48,
      key = x + "," + z;
    if (!groups.has(key)) groups.set(key, { x, z, lots: [] });
    groups.get(key).lots.push({ site, index });
  });
  for (const group of groups.values()) {
    for (const { site, index } of group.lots) {
      const { x, z, yaw } = site,
        hero = site === landmark;
      local = mat(tr(x, 0, z), ry(-yaw));
      if (!sea && !snow && hero) {
        corral();
        shade(x + 2 * sin(yaw), z - 2 * cos(yaw), 4, 3, 3);
      } else {
        const i = hero ? 0 : 1 + (index % 7),
          w = hero ? 14.2 : 10.8 + (index % 5) * 0.82,
          n = snow ? 1 + (index % 2) : sea ? (hero ? 7 : 1 + (index % 4)) : i % 2;
        if (snow) chalet(i, w, n, hero);
        else if (sea) resort(i, w, n, hero);
        else western(i, w, n, i === 5 && index % 4 === 0);
        for (let j = 0; j <= n; j++) storey(i, w, 0.35 + j * 3.25, 3.25, j === 0);
        box(0, 0.19, 0.44, w + 0.56, 0.38, 12.63, snow ? frost : sea ? 0xf3dfcb : 0xb87a4f);
        solid(0, 0.44, w + 0.56, 12.63, styles[i][1]);
        shade(x, z, w * 0.62, 6.4, 5 + n * 3.25);
        if (index % 3 === 2 || hypot(x - landmark.x, z - landmark.z) < 38)
          frontageProp((index % 2 ? 1 : -1) * w * 0.34, index % 4 < 2);
      }
      local = id;
    }
    flush(group.x, group.z, 88);
  }
  return townAtlas(styles);
}
