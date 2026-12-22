"use strict";

// Procedural coupe model in local space. The front of the car points towards negative Z.
let carMesh, wheelMesh;
const rubber = 0x141521,
  black = 0x101220,
  carbon = 0x252837,
  chrome = 0xc6cbde,
  lampRed = 0xff0529,
  axles = [-1.42, 1.39],
  hub = 0.363;
function buildCar(type, wing, rim, stripe) {
  const profile = [
    [-2.35, 0.725, 0.876],
    [-2.25, 0.84, 0.963],
    [-1.97, 0.905, 1.016],
    [-1.56, 0.942, 1.04],
    [-1.26, 0.953, 1.032],
    [-0.99, 0.96, 0.985],
    [-0.75, 0.978, 0.969],
    [0.34, 1.006, 0.982],
    [0.85, 1.025, 1.008],
    [1.28, 1.058, 1.062],
    [1.57, 1.057, 1.063],
    [1.95, 1.04, 1.038],
    [2.21, 1.022, 1.016],
    [2.31, 0.993, 0.94],
  ];
  if (jdm[type]) japaneseProfile(type, profile);
  else if (type === 1 || type === 4)
    for (const row of profile) {
      const z = row[0];
      if (type === 4) {
        row[1] -= 0.024;
        if (z < -1.95) {
          row[1] -= 0.04;
          row[2] += 0.14 * (z + 1.95);
        }
        if (z > 1.8) row[2] -= 0.17 * (z - 1.8);
        if (z < -0.99) row[1] += 0.042;
        row[2] += 0.022;
      }
      if (z > 1.55) row[1] -= (z - 1.55) * (type === 4 ? 0.135 : 0.07);
    }
  function shape(z, j) {
    let i = 1;
    while (i < profile.length - 1 && profile[i][0] < z) i++;
    let a = profile[i - 1],
      b = profile[i];
    return mix(a[j], b[j], clamp((z - a[0]) / (b[0] - a[0])));
  }
  let zs = profile.map((p) => p[0]);
  for (let z of axles) {
    zs.push(z - 0.4232, z + 0.4232);
    for (let i = 0; i <= 26; i++) zs.push(z - 0.423 * cos((PI * i) / 26));
  }
  zs.sort((a, b) => a - b);
  function slice(z, s) {
    let h = shape(z, 1),
      w = shape(z, 2),
      d = min(...axles.map((a) => abs(a - z))),
      arch = d <= 0.42301 ? hub + sqrt(max(0, 0.423 ** 2 - d * d)) : 0.171;
    let y = h - 0.152;
    return [
      [0, h, z],
      [w * 0.67 * s, h - 0.01, z],
      [w * 0.835 * s, h - 0.029, z],
      [w * 0.944 * s, h - 0.069, z],
      [w * 0.99 * s, h - 0.119, z],
      [w * s, y, z],
      [(w + 0.004) * s, max(arch + 0.004, y - 0.052), z],
      [(w - 0.026) * s, mix(arch, y, 0.32), z],
      [(w - 0.016) * s, arch, z],
    ];
  }
  for (let s of [-1, 1]) {
    let rows = zs.map((z) => slice(z, s)),
      ns = rows.map((row, i) =>
        row.map((p, j) =>
          unit(
            cross(
              sub(rows[min(i + 1, rows.length - 1)][j], rows[max(0, i - 1)][j]),
              sub(row[min(8, j + 1)], row[max(0, j - 1)]),
            ),
          ),
        ),
      );
    for (let i = 0; i < rows.length - 1; i++) {
      let p = rows[i],
        q = rows[i + 1];
      for (let j = 0; j < 8; j++)
        quad(p[j], p[j + 1], q[j + 1], q[j], white, 4, undefined, [
          ns[i][j],
          ns[i][j + 1],
          ns[i + 1][j + 1],
          ns[i + 1][j],
        ]);
      quad(p[8], q[8], add(q[8], [-s * 0.16, 0, 0]), add(p[8], [-s * 0.16, 0, 0]), carbon, 7);
    }
    for (let z of axles) {
      let arch = (i, r, offset = 0) => {
        let zz = z - r * cos((i * PI) / 32);
        return [(shape(zz, 2) + offset) * s, hub + r * sin((i * PI) / 32), zz];
      };
      for (let i = 0; i < 32; i++) {
        quad(
          arch(i, 0.412, 0.018),
          arch(i + 1, 0.412, 0.018),
          arch(i + 1, 0.459, 0.013),
          arch(i, 0.459, 0.013),
          white,
          4,
        );
        quad(
          arch(i, 0.412, 0.018),
          arch(i + 1, 0.412, 0.018),
          arch(i + 1, 0.412, -0.08),
          arch(i, 0.412, -0.08),
          black,
          7,
        );
      }
      for (let i of [0, 32]) {
        let a = arch(i, 0.413, 0.016);
        box(a[0], 0.265, a[2], 0.067, 0.21, 0.045, white, 4);
      }
    }
    box(s * 0.976, 0.203, -0.02, 0.089, 0.15, 1.96, white, 4);
    box(s * 0.988, 0.13, -0.02, 0.113, 0.053, 2.01, carbon, 8);
    if (!type) box(s * 1.042, 0.159, 0.05, 0.009, 0.018, 1.81, neon, 1);
    if (!type) {
      for (let z of [-0.88, 0.654]) {
        let p = [s * (shape(z, 2) - 0.005), 0.28, z];
        for (let h of [0.46, 0.63, 0.78, 0.9]) {
          let b = [s * (shape(z, 2) + (h > 0.8 ? -0.024 : 0.006)), h, z + (h - 0.28) * 0.083];
          tube(p, b, 0.006, carbon, 7, 5);
          p = b;
        }
      }
      box(s * 0.995, 0.827, 0.449, 0.024, 0.044, 0.186, black, 8);
      box(s * 1.009, 0.832, 0.449, 0.011, 0.014, 0.15, chrome, 6);
      for (let j = 0; j < 3; j++) {
        let z = 0.22 + j * 0.171;
        quad(
          [s * 1.001, 0.28, z],
          [s * 1.001, 0.28, z + 0.115],
          [s * 1.006, 0.69, z + 0.38],
          [s * 1.002, 0.69, z + 0.265],
          j == 2 ? neon : carbon,
          j == 2 ? 1 : 7,
        );
      }
    }
    for (let z of [-2.034, 2.02]) {
      box(s * (shape(z, 2) - 0.002), 0.621, z, 0.018, 0.054, 0.16, z < 0 ? 0xff8024 : lampRed, 1);
    }
    tube([s * 0.851, 1, -0.733], [s * 1.048, 1.063, -0.653], 0.029, carbon, 8);
    box(s * 1.088, 1.092, -0.682, 0.239, 0.116, 0.147, black, 8, ry(s * 0.26));
    box(s * 1.096, 1.103, -0.691, 0.245, 0.09, 0.135, white, 4, ry(s * 0.26));
    box(s * 1.1, 1.082, -0.61, 0.192, 0.075, 0.014, chrome, 6, ry(s * 0.26));
    if (!type)
      for (let z of [-1.6]) {
        box(s * 0.41, 0.942, z, 0.38, 0.023, 0.47, carbon, 7, rx(-0.09));
        for (let j = 0; j < 5; j++)
          box(s * 0.41, 0.955 + j * 0.006, z - 0.15 + j * 0.075, 0.35, 0.024, 0.028, black, 8);
      }
  }
  box(0, 0.277, 0, 1.65, 0.365, 4.52, black, 7);
  if (jdm[type]) japaneseBody(type, shape, wing);
  else if (type) touringBody(type, shape);
  else {
    // greenhouse
    let stations = [
      [-1.02, 0.963, 0.851],
      [-0.91, 1.048, 0.834],
      [-0.278, 1.422, 0.712],
      [-0.174, 1.454, 0.694],
      [0.269, 1.466, 0.694],
      [0.575, 1.454, 0.705],
      [0.74, 1.412, 0.722],
      [1.524, 1.073, 0.872],
      [1.65, 1.033, 0.896],
    ];
    for (let s of [-1, 1]) {
      function roof([z, h, w]) {
        return [
          [0, h, z],
          [s * w * 0.86, h - 0.014, z],
          [s * w, h - 0.045, z],
          [s * (w + 0.038), h - 0.096, z],
        ];
      }
      for (let i = 0; i < stations.length - 1; i++) {
        let a = roof(stations[i]),
          b = roof(stations[i + 1]);
        for (let j = 0; j < 3; j++)
          quad(a[j], a[j + 1], b[j + 1], b[j], white, (i <= 1 || i >= 6) && j < 2 ? 5 : 4);
        let base = (p) => [s * (shape(p[2], 2) * 0.874), shape(p[2], 1) - 0.047, p[2]];
        let u = a[2],
          v = b[2],
          k = base(u),
          l = base(v);
        quad(k, l, v, u, white, i === 0 || i > 5 ? 4 : 5);
        tube(k, l, 0.021, carbon, 8, 6);
        tube(u, v, 0.018, carbon, 8, 6);
      }
      let p = (x, y, z) => [x * s, y, z];
      tube(p(0.745, 1.42, -0.22), p(0.87, 0.94, -0.986), 0.036, white, 4);
      tube(p(0.705, 1.43, 0.34), p(0.882, 0.978, 0.416), 0.042, black, 7);
      quad(
        p(0.724, 1.39, 0.586),
        p(0.752, 1.397, 0.714),
        p(0.923, 1.003, 1.62),
        p(0.897, 0.977, 1.138),
        white,
        4,
      );
      tube(p(0.731, 1.393, 0.583), p(0.894, 0.99, 1.135), 0.022, black, 7);
      for (let j = 0; j < 8; j++) {
        let t = j / 8;
        tube(
          [0, 1.396 - 0.328 * t, 0.79 + 0.749 * t],
          p(0.69 + 0.16 * t, 1.36 - 0.335 * t, 0.79 + 0.749 * t),
          0.004,
          0x44475a,
          8,
          4,
        );
      }
    }
    box(0, 1.468, 0.07, 0.29, 0.012, 0.39, black, 5);
    // nose and splitter
    box(0, 0.425, -2.324, 1.773, 0.53, 0.075, white, 4);
    box(0, 0.121, -2.299, 1.923, 0.077, 0.246, black, 8);
    box(0, 0.355, -2.372, 1.02, 0.309, 0.075, black, 7);
    for (let j = 0; j < 5; j++) box(0, 0.251 + j * 0.049, -2.415, 0.94, 0.018, 0.018, gray, 6);
    for (let s of [-1, 1]) {
      box(s * 0.684, 0.626, -2.373, 0.424, 0.146, 0.039, black, 5);
      box(s * 0.684, 0.637, -2.402, 0.392, 0.05, 0.014, white, 1);
      box(s * 0.707, 0.328, -2.37, 0.251, 0.178, 0.04, black, 7);
      box(s * 0.707, 0.312, -2.397, 0.195, 0.024, 0.016, icy, 1);
      box(s * 0.911, 0.444, -2.31, 0.078, 0.512, 0.125, white, 4, ry(s * 0.41));
      box(s * 0.971, 0.164, -2.106, 0.094, 0.069, 0.407, carbon, 8, ry(-s * 0.132));
    }
    // sculpted tail
    box(0, 0.547, 2.291, 1.9, 0.762, 0.058, white, 4);
    box(0, 0.934, 2.299, 1.861, 0.105, 0.07, white, 4);
    box(0, 0.988, 2.306, 1.89, 0.038, 0.128, carbon, 8);
    box(0, 0.783, 2.342, 1.882, 0.253, 0.061, 0x200f22, 8);
    box(0, 0.901, 2.373, 1.881, 0.019, 0.016, black, 7);
    box(0, 0.645, 2.349, 1.858, 0.023, 0.031, black, 7);
    box(0, 0.603, 2.308, 1.923, 0.077, 0.097, white, 4);
    box(0, 0.271, 2.323, 1.829, 0.19, 0.085, carbon, 7);
    box(0, 0.156, 2.341, 1.937, 0.077, 0.176, black, 8);
    box(0, 0.47, 2.36, 0.71, 0.265, 0.045, black, 8);
    box(0, 0.47, 2.392, 0.516, 0.184, 0.022, 0xd1e4fe, 7);
    quad(
      [-0.245, 0.557, 2.406],
      [0.245, 0.557, 2.406],
      [0.245, 0.383, 2.406],
      [-0.245, 0.383, 2.406],
      0xffffff,
      2,
      signs[14],
    );
    for (let i = -2; i <= 2; i++) box(i * 0.19, 0.199, 2.434, 0.023, 0.168, 0.161, carbon, 8, rx(0.14));
    for (let s of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        let x = s * (0.492 + 0.267 * j),
          y = 0.785;
        tube([x, y, 2.34], [x, y, 2.396], 0.124, 0x31091b, 8, 32);
        for (let [rad, col, z] of [
          [0.11, 0xfe0023, 2.399],
          [0.101, 0xff4551, 2.4],
          [0.093, 0xff001e, 2.401],
          [0.076, 0x600318, 2.402],
          [0.057, 0x1d0c20, 2.403],
          [0.038, 0xff1a24, 2.404],
        ])
          tube([x, y, z - 0.001], [x, y, z], rad, col, 1, 32);
        for (let i = 0; i < 18; i++)
          box(
            x + 0.09 * cos((i * T) / 18),
            y + 0.09 * sin((i * T) / 18),
            2.405,
            0.009,
            0.009,
            0.005,
            0xffb899,
            1,
          );
      }
      box(s * 0.306, 0.783, 2.388, 0.076, 0.061, 0.021, 0xe03139, 1);
      box(s * 0.794, 0.474, 2.34, 0.235, 0.047, 0.03, lampRed, 1);
      for (let j = 0; j < 2; j++) {
        let x = s * (0.628 + j * 0.174);
        tube([x, 0.253, 2.278], [x, 0.253, 2.496], 0.087, chrome, 6, 24);
        tube([x, 0.253, 2.497], [x, 0.253, 2.5], 0.072, 0x080916, 7, 24);
      }
      // aero
      if (wing === 2) {
        box(s * 0.68, 1.201, 2.111, 0.048, 0.367, 0.121, black, 8, rx(0.34));
        box(s * 0.68, 1.066, 2.06, 0.115, 0.045, 0.268, carbon, 8);
        box(s * 1.022, 1.376, 2.168, 0.034, 0.17, 0.367, carbon, 8, rx(-0.13));
        box(s * 1.041, 1.386, 2.21, 0.009, 0.028, 0.157, neon, 1, rx(-0.13));
      }
      box(s * 0.972, 0.155, 2.063, 0.107, 0.079, 0.465, black, 7);
      box(s * 0.952, 0.344, 2.275, 0.071, 0.362, 0.084, white, 4, ry(-s * 0.5));
    }
    if (wing === 2) {
      box(0, 1.372, 2.164, 2.05, 0.049, 0.289, carbon, 8, rx(-0.083));
      box(0, 1.395, 2.309, 2.044, 0.034, 0.018, black, 7);
    }
    box(0, 1.049, 1.921, 0.51, 0.027, 0.039, lampRed, 1);
    for (let i = -1; i <= 1; i++) box(0.046 * i, 0.781, 2.39, 0.026, 0.067, 0.017, chrome, 6, rz(0.39));
  }
  if (wing === 1) box(0, shape(2.21, 1) + 0.038, 2.218, 1.81, 0.076, 0.193, black, 8, rx(-0.15));
  if (wing === 2 && type && !jdm[type]) {
    for (let s of [-1, 1]) {
      box(s * 0.629, 1.128, 2.078, 0.048, 0.444, 0.12, black, 8, rx(0.28));
      box(s * 1.013, 1.328, 2.198, 0.042, 0.176, 0.363, carbon, 8);
    }
    box(0, 1.323, 2.156, 2.06, 0.062, 0.312, carbon, 8, rx(-0.086));
    box(0, 1.351, 2.322, 2.06, 0.024, 0.024, black, 7);
  }
  if (stripe)
    for (let s of [-1, 1]) {
      for (let i = 1; i < profile.length; i++) {
        let a = profile[i - 1][0],
          b = profile[i][0];
        if (a > -0.98 && a < 1.6) continue;
        const v = (z, u) => [s * u, shape(z, 1) + 0.005, z];
        quad(v(a, 0.037), v(a, 0.184), v(b, 0.184), v(b, 0.037), stripe === 1 ? 0x101521 : 0xe9f3ff, 7);
      }
      for (let j = 0; j < 2; j++)
        box(
          s * 1.022,
          0.222 + j * 0.05,
          -0.02,
          0.014,
          j ? 0.01 : 0.043,
          1.86,
          stripe === 1 ? 0x101521 : 0xe9f3ff,
          7,
        );
    }
  const body = makeMesh();
  // tire, recessed rim, drilled disc, spokes and lug nuts
  let ring = (x, r, X, R, c, k) => {
    let p = (x, r, i) => [x, r * sin((i * T) / 48), r * cos((i * T) / 48)];
    for (let i = 0; i < 48; i++) quad(p(x, r, i), p(x, r, i + 1), p(X, R, i + 1), p(X, R, i), c, k);
  };
  for (let [x, r, X, R] of [
    [-0.157, 0.31, -0.128, 0.36],
    [-0.128, 0.36, 0.115, 0.36],
    [0.115, 0.36, 0.15, 0.336],
    [0.15, 0.336, 0.151, 0.285],
  ])
    ring(x, r, X, R, rubber, 7);
  ring(0.151, 0.29, 0.155, 0.265, chrome, 6);
  ring(0.155, 0.265, 0.06, 0.265, carbon, 8);
  tube([0.02, 0, 0], [0.052, 0, 0], 0.232, 0x535360, 7, 36);
  const spokes = [10, 5, 15][rim];
  for (let i = 0; i < spokes; i++) {
    let a = (T * i) / spokes;
    box(
      0.113,
      0.162 * sin(a),
      0.162 * cos(a),
      0.047,
      [0.031, 0.076, 0.021][rim],
      0.217,
      [0xafafc5, 0x191b21, 0xf5a435][rim],
      rim ? 8 : 6,
      rx(-a + (rim === 2 ? 0.19 : 0)),
    );
    if (i % 2 == 0)
      tube(
        [0.142, 0.043 * sin(a), 0.043 * cos(a)],
        [0.163, 0.043 * sin(a), 0.043 * cos(a)],
        0.011,
        chrome,
        6,
        6,
      );
  }
  tube([0.076, 0, 0], [0.145, 0, 0], 0.078, carbon, 8, 24);
  tube([0.146, 0, 0], [0.158, 0, 0], 0.029, chrome, 6, 16);
  box(0.071, 0, 0.183, 0.039, 0.185, 0.073, pink, 1);
  return { body, wheel: makeMesh() };
}
