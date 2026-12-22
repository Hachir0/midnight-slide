"use strict";
// Beltline heights at the 14 hull stations in coupe.js. Cabin stations are
// [longitudinal position, height, half-width]. Track offsets also move the wheels.
const jdm = {
  2: {
    // Skyline R34
    lights: 0.828,
    track: 0,
    hull: [0.84, 0.889, 0.93, 0.97, 0.98, 0.997, 1, 1.008, 1.036, 1.063, 1.081, 1.082, 1.076, 1.043],
    roof: [
      [-1.02, 1, 0.87],
      [-0.71, 1.21, 0.814],
      [-0.235, 1.494, 0.73],
      [0.04, 1.53, 0.729],
      [0.53, 1.524, 0.739],
      [0.81, 1.473, 0.76],
      [1.408, 1.135, 0.86],
      [1.596, 1.056, 0.86],
    ],
  },
  3: {
    // Silvia S15
    lights: 0.782,
    track: -0.022,
    hull: [0.684, 0.757, 0.844, 0.9, 0.921, 0.94, 0.946, 0.978, 0.993, 1.01, 1.01, 1.012, 0.999, 0.967],
    roof: [
      [-0.98, 0.93, 0.84],
      [-0.62, 1.151, 0.79],
      [-0.14, 1.391, 0.69],
      [0.068, 1.439, 0.671],
      [0.43, 1.45, 0.687],
      [0.668, 1.4, 0.719],
      [1.193, 1.159, 0.788],
      [1.567, 1, 0.87],
    ],
  },
  5: {
    // Supra A80
    lights: 0.775,
    track: 0.021,
    hull: [
      0.676, 0.742, 0.822, 0.91, 0.924, 0.941, 0.96, 0.966, 0.999, 1.04, 1.062, 1.051, 1.032, 0.984,
    ],
    roof: [
      [-0.85, 0.939, 0.85],
      [-0.46, 1.165, 0.77],
      [-0.058, 1.366, 0.685],
      [0.212, 1.432, 0.657],
      [0.48, 1.438, 0.68],
      [0.77, 1.389, 0.71],
      [1.429, 1.159, 0.833],
      [1.91, 1.043, 0.834],
    ],
  },
  6: {
    // Mark II JZX100
    lights: 0.836,
    track: -0.011,
    hull: [0.846, 0.901, 0.937, 0.963, 0.978, 0.99, 1, 1.028, 1.055, 1.085, 1.098, 1.083, 1.055, 1.021],
    roof: [
      [-1.167, 0.982, 0.859],
      [-0.789, 1.232, 0.814],
      [-0.441, 1.49, 0.738],
      [-0.16, 1.561, 0.724],
      [0.666, 1.568, 0.735],
      [0.94, 1.518, 0.768],
      [1.406, 1.208, 0.812],
      [1.64, 1.072, 0.852],
    ],
  },
  7: {
    // GT-R R35
    lights: 0.913,
    track: 0.045,
    hull: [
      0.758, 0.846, 0.918, 0.997, 1.028, 1.048, 1.072, 1.107, 1.168, 1.192, 1.208, 1.199, 1.177, 1.108,
    ],
    roof: [
      [-1.054, 1.032, 0.86],
      [-0.699, 1.276, 0.789],
      [-0.185, 1.515, 0.69],
      [0.149, 1.575, 0.68],
      [0.436, 1.577, 0.706],
      [0.705, 1.519, 0.727],
      [1.418, 1.276, 0.817],
      [1.784, 1.19, 0.86],
    ],
  },
  8: {
    // RX-7 FD3S, Fortune-inspired wide arches
    lights: 0.734,
    track: 0.089,
    hull: [
      0.613, 0.697, 0.826, 0.918, 0.937, 0.915, 0.92, 0.916, 0.97, 1.031, 1.019, 0.972, 0.923, 0.892,
    ],
    roof: [
      [-0.914, 0.91, 0.814],
      [-0.544, 1.089, 0.771],
      [-0.032, 1.322, 0.666],
      [0.177, 1.383, 0.647],
      [0.418, 1.393, 0.653],
      [0.68, 1.346, 0.692],
      [1.324, 1.135, 0.757],
      [1.939, 0.967, 0.811],
    ],
  },
};
function japaneseProfile(type, profile) {
  const { hull, track } = jdm[type];
  profile.forEach((row, i) => {
    const z = row[0];
    row[1] = hull[i];
    const flare = Math.exp(-((Math.abs(z) - 1.4) ** 2) / 0.177);
    const taper = type === 3 || type === 5 || type === 8;
    row[2] += track * (0.13 + flare * 1.1) - (taper ? 0.164 : 0) * Math.max(0, Math.abs(z) - 1.933);
  });
}
function japaneseCabin(type, shape) {
  const { roof } = jdm[type],
    fd = type === 8,
    sedan = type === 6;
  for (const s of [-1, 1]) {
    const p = ([z, h, w], t = 1) => [s * w * t, h - 0.041 * t * t, z];
    const foot = ([z]) => [s * shape(z, 2) * (fd ? 0.85 : 0.912), shape(z, 1) - 0.047, z];
    for (let i = 1; i < roof.length; i++) {
      const a = roof[i - 1],
        b = roof[i],
        glass = i <= 2 || i >= 6;
      for (let j = 0; j < 5; j++) {
        const u = j / 5,
          v = (j + 1) / 5;
        quad(p(a, u), p(a, v), p(b, v), p(b, u), fd ? black : white, glass ? 5 : fd ? 8 : 4);
      }
      const pillar = i === 7 || ((type === 7 || type === 5) && i === 6);
      quad(foot(a), p(a), p(b), foot(b), fd ? black : white, pillar ? (fd ? 8 : 4) : 5);
      tube(p(a), p(b), fd ? 0.023 : 0.03, fd ? black : white, fd ? 8 : 4, 7);
      tube(foot(a), foot(b), 0.016, sedan ? chrome : carbon, sedan ? 6 : 8, 6);
    }
    tube(p(roof[5]), foot(roof[6]), type === 2 ? 0.083 : 0.063, fd ? black : white, fd ? 8 : 4);
    const mid = sedan ? 0.101 : 0.548;
    tube(
      [s * (sedan ? 0.731 : 0.707), roof[4][1] - 0.05, mid],
      foot([mid + 0.055]),
      sedan ? 0.044 : 0.027,
      black,
      8,
    );
    const side = (z, y) => [s * (shape(z, 2) + 0.005), y, z];
    for (const z of sedan ? [-0.935, mid + 0.055, 0.881] : [-0.893, 0.789]) {
      const top = side(z, shape(z, 1) - 0.162);
      tube(side(z - 0.028, 0.271), top, 0.006, black, 7, 5);
      tube(top, foot([z]), 0.006, black, 7, 5);
    }
    if (!fd)
      for (const z of sedan ? [-0.044, 0.679] : [0.605]) {
        box(
          s * (shape(z, 2) + 0.01),
          shape(z, 1) - 0.179,
          z,
          0.025,
          0.039,
          0.159,
          sedan ? chrome : carbon,
          sedan ? 6 : 8,
        );
      }
    // Crease along the doors and a narrow highlight along the bonnet.
    const crease = (z) => [s * (shape(z, 2) - 0.004), shape(z, 1) - 0.135, z];
    for (let j = 0; j < 12; j++)
      tube(crease(-0.9 + j * 0.15), crease(-0.75 + j * 0.15), 0.012, white, 4, 6);
    let edge;
    for (let z of [-2.156, -1.97, -1.56, -1.26, -0.99]) {
      const next = [s * (0.55 + (z + 2) * 0.06), shape(z, 1) - 0.008, z];
      if (edge) tube(edge, next, 0.013, white, 4, 5);
      edge = next;
    }
    if (sedan || type === 2) {
      for (const z of [-2.092, 0, 2.095])
        box(
          s * (shape(z, 2) + 0.001),
          0.509,
          z,
          0.021,
          0.047,
          z ? 0.37 : 1.946,
          sedan ? chrome : carbon,
          sedan ? 6 : 7,
        );
    }
    if (fd || type === 7) {
      // Swept brake ducts cut into the flank with a contrasting leading edge.
      const a = fd ? 0.21 : -0.886,
        b = fd ? 0.906 : -0.64;
      quad(side(a, 0.294), side(b, 0.27), side(b, 0.838), side(a + 0.185, 0.665), black, 8);
      tube(side(a, 0.294), side(a + 0.185, 0.665), 0.027, carbon, 8);
      for (let i = 0; i < 3; i++) {
        const z = fd ? 0.61 + 0.104 * i : -0.885 + 0.063 * i;
        tube(side(z, 0.34), side(z + 0.062, 0.695), 0.019, fd ? carbon : chrome, fd ? 8 : 6);
      }
      if (fd) {
        quad(side(-0.921, 0.29), side(-0.523, 0.3), side(-0.709, 0.799), side(-0.995, 0.812), black, 8);
        tube(side(-0.52, 0.286), side(-0.709, 0.801), 0.026, white, 4);
        box(s * 1.02, 0.16, 0, 0.131, 0.078, 2.034, black, 8);
      }
      for (let j = 0; j < 4; j++) {
        const z = -1.751 + j * 0.117;
        box(s * 0.414, shape(z, 1) + 0.004, z, fd ? 0.381 : 0.23, 0.022, 0.079, black, 8, rx(-0.11));
      }
    }
  }
}
function japaneseWing(type, shape) {
  const fd = type === 8,
    sky = type === 2,
    supra = type === 5,
    gt = type === 7;
  const h = shape(2.07, 1),
    y = h + (supra ? 0.474 : sky ? 0.37 : gt ? 0.218 : fd ? 0.386 : 0.267);
  const width = fd ? 1.103 : sky ? 0.907 : 0.868;
  for (const s of [-1, 1]) {
    if (supra) {
      let last = [s * 0.843, h - 0.02, 1.814];
      for (let i = 0; i < 8; i++) {
        const a = (PI * (i + 1)) / 16;
        const pos = [
          s * (0.843 - 0.135 * (1 - cos(a))),
          h + 0.446 * sin(a),
          1.814 + 0.416 * (1 - cos(a)),
        ];
        tube(last, pos, 0.107 - i * 0.004, white, 4, 10, 0.103 - i * 0.004);
        last = pos;
      }
    } else if (sky || gt) {
      const u = sky ? 0.78 : 0.661;
      box(s * u, h + 0.022, 2.086, 0.164, 0.077, 0.393, white, 4);
      box(s * u, (h + y) / 2, 2.108, 0.104, y - h + 0.026, 0.225, white, 4, rx(0.405));
      if (sky) box(s * 0.856, y - 0.047, 2.201, 0.076, 0.193, 0.36, white, 4, rx(-0.13));
    } else {
      for (let z of [1.971, 2.195])
        tube([s * 0.555, h - 0.027, z], [s * 0.588, y, 2.22], 0.026, carbon, 8, 6);
      box(s * width, y, 2.202, 0.034, 0.166, 0.375, carbon, 8, rx(-0.16));
    }
  }
  box(
    0,
    y,
    2.213,
    supra ? 1.48 : width * 2,
    0.082,
    gt ? 0.301 : 0.262,
    white,
    supra || gt ? 4 : 8,
    rx(-0.108),
  );
  if (fd || sky) box(0, y + 0.045, 2.338, width * 1.984, 0.027, 0.039, white, 4, rx(-0.15));
}

// Layered lenses keep the outlines readable with and without bloom.
function lens(x, y, z, r, c, k, side = 1) {
  tube([x, y, z], [x, y, z + side * 0.012], r, c, k, 20);
}
function japaneseNose(type, shape) {
  const sedan = type === 6,
    sky = type === 2,
    fd = type === 8,
    gt = type === 7;
  const w = shape(-2.35, 2),
    h = shape(-2.35, 1),
    y = h - 0.126;
  box(0, 0.5 * h + 0.086, -2.324, w * 2, h - 0.17, 0.096, white, 4);
  box(0, 0.195, -2.323, w * 2 + 0.179, 0.104, 0.18, white, 4);
  box(0, 0.132, -2.328, w * 2 + 0.21, 0.047, 0.236, carbon, 8);
  for (const s of [-1, 1]) {
    const corner = (x, y, z) => [x * s, y, z];
    quad(
      corner(w - 0.02, 0.169, -2.394),
      corner(w - 0.02, h - 0.069, -2.385),
      corner(shape(-2.218, 2), h - 0.05, -2.218),
      corner(shape(-2.218, 2), 0.16, -2.218),
      white,
      4,
    );
  }
  if (gt) {
    quad(
      [-0.484, 0.234, -2.388],
      [0.484, 0.234, -2.388],
      [0.329, 0.771, -2.388],
      [-0.329, 0.771, -2.388],
      black,
      8,
    );
    box(0, 0.487, -2.402, 0.895, 0.114, 0.043, carbon, 8);
    for (let j = 0; j < 4; j++) box(0, 0.268 + j * 0.047, -2.396, 0.848, 0.012, 0.014, carbon, 7);
  } else {
    const width = fd ? 1.071 : sky ? 0.989 : sedan ? 1.16 : 0.896;
    box(0, 0.373, -2.381, width, 0.243, 0.047, black, 7);
    for (let j = 0; j < 5; j++)
      box(0, 0.281 + j * 0.044, -2.411, width - 0.056, 0.012, 0.014, j % 2 ? carbon : 0x5c697d, 7);
    if (sedan || sky) {
      box(0, y, -2.383, 0.735, 0.209, 0.029, black, 8);
      if (sedan)
        for (let i = 0; i < 5; i++)
          box(0, y - 0.088 + i * 0.045, -2.408, 0.706, 0.014, 0.021, chrome, 6);
      else box(0, y + 0.016, -2.403, 0.672, 0.016, 0.018, carbon, 7);
    }
  }
  for (const s of [-1, 1]) {
    const front = ([x, h, z]) => [s * x, h, z];
    const inner = sky || sedan ? 0.383 : fd ? 0.48 : gt ? 0.42 : 0.324;
    if (sky || sedan) {
      box(s * 0.629, y, -2.382, 0.484, 0.171, 0.037, black, 7);
      box(s * 0.619, y, -2.409, 0.438, 0.116, 0.028, 0xaecae1, 6);
      for (let j = 0; j < 2; j++) box(s * (0.483 + j * 0.154), y, -2.426, 0.125, 0.082, 0.014, icy, 1);
      box(s * 0.809, y, -2.426, 0.039, 0.096, 0.014, sedan ? 0xffab29 : icy, 1);
    } else {
      const tip = gt ? -1.85 : fd ? -2.014 : -2.119;
      const a = front([inner, y - 0.036, -2.401]),
        b = front([w - 0.026, y + 0.031, -2.4]);
      const c = front([w - 0.033, h + 0.01, -2.389]),
        d = front([inner + 0.06, h + 0.012, -2.391]);
      quad(a, b, c, d, black, 8);
      let u = d,
        v = c;
      for (let j = 1; j <= 5; j++) {
        const t = j / 5,
          z = -2.379 + (tip + 2.379) * t;
        const edge = shape(z, 2) * 0.888,
          inside = mix(inner + 0.06, edge - 0.054, t);
        const q = front([edge, shape(z, 1) - 0.017, z]),
          p = front([inside, shape(z, 1) + 0.012, z]);
        quad(u, v, q, p, black, 8);
        tube(v, q, gt ? 0.021 : 0.012, icy, 1);
        u = p;
        v = q;
      }
      tube(a, b, fd ? 0.019 : 0.024, icy, 1);
      for (let j = 0; j < 2; j++) {
        const x = s * (inner + 0.106 + j * 0.118),
          u = y + 0.041 + j * 0.017;
        lens(x, u, -2.391, 0.069, black, 8, -1);
        lens(x, u, -2.407, fd ? 0.031 : 0.047, icy, 1, -1);
      }
    }
    const duct = fd ? 0.729 : sedan ? 0.759 : 0.69;
    box(duct * s, 0.376, -2.377, fd ? 0.216 : 0.255, 0.18, 0.042, black, 7);
    if (gt || fd) box(s * (duct + 0.103), 0.386, -2.409, 0.022, 0.146, 0.017, icy, 1, rz(-s * 0.141));
    else if (type === 5 || sedan) lens(s * duct, 0.373, -2.409, 0.059, 0xffdb94, 1, -1);
    else
      for (let j = 0; j < 3; j++)
        box(s * duct, 0.318 + j * 0.054, -2.407, 0.227, 0.012, 0.012, carbon, 8);
    if (sky) box(s * 0.678, 0.543, -2.382, 0.281, 0.038, 0.045, black, 7);
    if (fd) box(s * 0.837, 0.15, -2.35, 0.13, 0.076, 0.294, black, 8, rx(0.094));
  }
  if (sky || gt) box(0.197, y, -2.424, 0.063, 0.061, 0.023, lampRed, 7);
}
function japaneseTail(type, shape) {
  const { lights: y } = jdm[type],
    h = shape(2.31, 1),
    w = shape(2.31, 2);
  const sky = type === 2,
    silvia = type === 3,
    supra = type === 5,
    sedan = type === 6,
    gt = type === 7,
    fd = type === 8;
  box(0, (h + 0.161) / 2, 2.311, 2 * w, h - 0.161, 0.092, white, 4);
  box(0, 0.369, 2.305, 2 * w + 0.018, 0.283, 0.158, white, 4);
  box(0, 0.166, 2.307, w * 2 + 0.035, 0.081, 0.187, black, 8);
  box(0, 0.277, 2.355, gt ? 1.8 : 1.602, gt ? 0.259 : 0.186, 0.116, carbon, 8);
  if (gt || fd)
    for (let j = -2; j <= 2; j++) box(j * 0.207, 0.237, 2.411, 0.033, 0.219, 0.153, black, 8, rx(0.164));
  if (fd || sedan)
    box(0, y, 2.363, w * 2 - 0.031, sedan ? 0.178 : 0.227, 0.042, fd ? black : 0x690e21, 8);
  if (sky) box(0, y - 0.154, 2.369, 1.796, 0.018, 0.033, carbon, 7);
  const plate = gt ? 0.606 : sky ? 0.481 : 0.506;
  box(0, plate, 2.393, 0.559, 0.221, 0.044, black, 7);
  quad(
    [-0.239, plate + 0.078, 2.419],
    [0.239, plate + 0.078, 2.419],
    [0.239, plate - 0.078, 2.419],
    [-0.239, plate - 0.078, 2.419],
    white,
    2,
    signs[14],
  );
  lens(0, y, 2.395, 0.044, chrome, 6);
  lens(0, y, 2.408, 0.034, black, 8);
  for (const s of [-1, 1]) {
    if (sky || gt) {
      for (const [x, r] of [
        [0.453, gt ? 0.108 : 0.094],
        [0.733, gt ? 0.15 : 0.139],
      ]) {
        lens(x * s, y, 2.365, r + 0.02, black, 8);
        lens(x * s, y, 2.38, r, lampRed, 1);
        lens(x * s, y, 2.397, r * (gt ? 0.748 : 0.611), 0x6a0113, 7);
        lens(x * s, y, 2.412, r * 0.378, gt ? black : 0xda071e, 8);
      }
      if (sky) box(s * 0.467, 0.529, 2.397, 0.163, 0.052, 0.04, chrome, 6);
      else box(s * 0.693, 0.474, 2.397, 0.278, 0.022, 0.032, lampRed, 1);
      if (s > 0) box(0.311, y - 0.165, 2.375, 0.068, 0.046, 0.017, 0xe01229, 7);
    } else if (supra) {
      box(s * 0.566, y, 2.366, 0.499, 0.199, 0.043, black, 8);
      for (let u of [0.316, 0.816]) lens(s * u, y, 2.381, 0.099, black, 8);
      for (let j = 0; j < 4; j++) {
        const x = s * (0.329 + j * 0.156);
        lens(x, y, 2.398, 0.069, j === 0 ? 0xff9023 : lampRed, 1);
        lens(x, y, 2.411, 0.042, j === 0 ? 0x9d3611 : 0x79051a, 7);
      }
    } else if (sedan) {
      box(s * 0.585, y, 2.399, 0.711, 0.191, 0.021, 0x821122, 7);
      for (const dy of [-0.066, 0.071]) box(s * 0.592, y + dy, 2.413, 0.673, 0.031, 0.011, lampRed, 1);
      box(s * 0.548, y, 2.411, 0.44, 0.038, 0.015, chrome, 6);
      box(s * 0.841, y, 2.411, 0.135, 0.038, 0.015, 0xffab35, 1);
      box(s * 0.575, y - 0.122, 2.392, 0.734, 0.022, 0.025, chrome, 6);
      box(s * 0.82, 0.553, 2.389, 0.218, 0.019, 0.02, chrome, 6);
    } else if (silvia) {
      box(s * 0.605, y, 2.382, 0.607, 0.143, 0.059, 0x480916, 8, rz(0.091 * s));
      for (const dy of [-0.017, 0.041]) {
        tube([s * 0.315, y + dy - 0.036, 2.42], [s * 0.901, y + dy + 0.031, 2.42], 0.022, lampRed, 1);
        tube([s * 0.901, y + dy + 0.031, 2.42], [s * 0.997, y + dy + 0.068, 2.064], 0.019, lampRed, 1);
      }
      box(s * 0.751, y - 0.029, 2.439, 0.191, 0.033, 0.011, chrome, 6);
    } else {
      const a = [s * 0.294, y - 0.028, 2.399],
        b = [s * 0.838, y + 0.044, 2.399];
      tube(a, b, 0.038, lampRed, 1);
      tube(b, [s * 1.022, y + 0.101, 2.007], 0.032, lampRed, 1);
      for (let i = 0; i < 3; i++)
        box(s * (0.541 + i * 0.103), y - 0.058, 2.394, 0.072, 0.022, 0.02, 0xff5038, 1, rz(s * 0.109));
      box(s * 0.812, 0.482, 2.404, 0.086, 0.165, 0.045, carbon, 8, rz(-s * 0.271));
    }
    if (s < 0 || fd || gt) {
      const pipes = gt ? [0.622, 0.829] : sedan ? [0.634, 0.774] : [fd ? 0.671 : 0.692];
      for (let x of pipes) {
        const r = sedan ? 0.067 : gt ? 0.094 : 0.113;
        tube([s * x, 0.265, 2.275], [s * x, 0.265, 2.471], r, chrome, 6, 16);
        lens(s * x, 0.265, 2.471, r * 0.825, 0x090c13, 7);
      }
    }
  }
}
function japaneseBody(type, shape, wing) {
  japaneseCabin(type, shape);
  japaneseNose(type, shape);
  japaneseTail(type, shape);
  if (wing === 2) japaneseWing(type, shape);
}
