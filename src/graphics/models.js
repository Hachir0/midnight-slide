"use strict";
// Each driver owns one GPU mesh pair. Rebuild only on visual part changes.
const vehicleSlots = [null, null];
function vehicleMesh(code, slot = 0) {
  const old = vehicleSlots[slot];
  if (old && old.code === code) return old;
  const obj = buildCar(floor(code / 27), floor(code / 9) % 3, floor(code / 3) % 3, code % 3);
  if (old) {
    gl.deleteBuffer(old.body.b);
    gl.deleteBuffer(old.wheel.b);
  }
  return (vehicleSlots[slot] = { code, ...obj });
}
function carModel() {
  const m = vehicleMesh(styleCode());
  carMesh = m.body;
  wheelMesh = m.wheel;
}
function touringBody(type, shape) {
  const gt = type === 4;
  // Roof stations control the windshield rake, B-pillar and rear glass independently.
  const profile = gt
    ? [
        [-0.772, 0.928, 0.841],
        [-0.55, 1.07, 0.795],
        [0.064, 1.346, 0.682],
        [0.29, 1.383, 0.658],
        [0.584, 1.378, 0.68],
        [0.91, 1.315, 0.73],
        [1.51, 1.047, 0.848],
        [1.81, 0.981, 0.9],
      ]
    : [
        [-1.08, 0.96, 0.845],
        [-0.83, 1.12, 0.811],
        [-0.24, 1.367, 0.714],
        [0.02, 1.408, 0.7],
        [0.49, 1.399, 0.711],
        [0.82, 1.33, 0.74],
        [1.37, 1.122, 0.856],
        [1.74, 1.036, 0.89],
      ];
  for (let s of [-1, 1]) {
    const p = ([z, h, w], t = 1) => [s * w * t, h - 0.044 * t * t, z];
    const base = ([z]) => [s * shape(z, 2) * 0.91, shape(z, 1) - 0.042, z];
    const axleLine = (z, y) => [s * (shape(z, 2) + (y > 0.86 ? -0.019 : 0.006)), y, z];
    for (let j = 1; j < profile.length; j++) {
      const a = profile[j - 1],
        b = profile[j];
      for (let n = 0; n < 4; n++) {
        let l = n / 4,
          r = l + 0.25;
        quad(p(a, l), p(a, r), p(b, r), p(b, l), white, (j < 3 || j > 5) && n < 4 ? 5 : 4);
      }
      quad(base(a), p(a), p(b), base(b), white, j === 7 ? 4 : 5);
      tube(p(a), p(b), 0.028, white, 4, 7);
      tube(base(a), base(b), 0.014, carbon, 8, 6);
    }
    tube(base(profile[0]), p(profile[2]), 0.034, white, 4);
    tube(p(profile[5]), base(profile[6]), 0.057, white, 4);
    const mid = 0.57;
    tube(
      [s * 0.72, profile[4][1] - 0.041, mid],
      [s * 0.89, shape(mid, 1) - 0.035, mid + 0.06],
      0.043,
      black,
      7,
    );
    for (let z of [gt ? -0.69 : -0.868, 0.82]) {
      tube(axleLine(z, 0.279), axleLine(z + 0.018, 0.79), 0.007, black, 7, 5);
      tube(axleLine(z + 0.018, 0.79), base([z + 0.04]), 0.007, black, 7, 5);
    }
    for (let z of [0.564]) {
      box(s * (shape(z, 2) + 0.004), shape(z, 1) - 0.181, z, 0.024, 0.038, 0.181, chrome, 8);
    }
    {
      box(s * 0.969, 0.618, -0.885, 0.045, 0.244, 0.14, carbon, 7, rz(0.07));
      for (let k = 0; k < 3; k++)
        box(s * 0.996, 0.552 + k * 0.064, -0.878, 0.012, 0.014, 0.187, chrome, 6);
    }
    // A sill, the lower door crease and the shoulder above the rear wheel.
    const lower = (z, h) => [s * (shape(z, 2) - 0.005), h, z];

    quad(lower(-0.847, 0.268), lower(0.844, 0.273), lower(0.81, 0.359), lower(-0.624, 0.302), carbon, 8);
    for (let j = 1; j < 12; j++) {
      const path = (k) => {
        const z = -0.883 + k * 0.155;
        return [s * (shape(z, 2) + 0.002), shape(z, 1) - 0.132 + 0.008 * sin(k * 0.5), z];
      };
      tube(path(j - 1), path(j), 0.009, white, 4, 5);
    }
    if (gt) {
      for (let k = 0; k < 4; k++)
        box(s * 1.004, 0.523 + 0.042 * k, -0.73, 0.019, 0.016, 0.22 + 0.02 * k, chrome, 6);
    }
    // Character lines on the bonnet.
    for (let j = 2; j <= 5; j++) {
      const u = [-2.27, -2.16, -1.97, -1.56, -1.26, -0.99];
      const point = (z) => [s * (0.55 + (z + 2) * 0.086), shape(z, 1) - 0.009, z];
      tube(point(u[j - 1]), point(u[j]), 0.013, white, 4, 5);
    }
  }
  // Form the bumpers from tapered sections matching the body at each end.
  for (let end of [-1, 1]) {
    const z = end < 0 ? -2.35 : 2.31;
    const h = shape(z, 1),
      w = shape(z, 2);
    for (let s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const corner = (k, lower) => [
          s * w * sin((k * PI) / 8),
          lower ? 0.16 : h - 0.135 * (k / 4) ** 4,
          z + end * 0.031 * cos((k * PI) / 8),
        ];
        quad(corner(j, true), corner(j, false), corner(j + 1, false), corner(j + 1, true), white, 4);
      }
    }
  }
  const front = -2.398;
  box(0, 0.154, -2.283, 1.893, 0.094, 0.291, carbon, 8);
  for (let s of [-1, 1]) {
    box(s * 0.9, 0.177, -2.243, 0.135, 0.093, 0.422, carbon, 8, ry(s * 0.208));
    // Painted returns close the corners between the curved fenders and fascia.
    const pt = (x, y, z) => [x * s, y, z];
    quad(
      pt(0.793, 0.169, -2.393),
      pt(0.921, 0.177, -2.274),
      pt(0.917, 0.68, -2.27),
      pt(0.803, 0.628, -2.392),
      white,
      4,
    );
    quad(
      pt(0.82, 0.18, 2.371),
      pt(0.961, 0.18, 2.243),
      pt(0.964, 0.733, 2.24),
      pt(0.827, 0.71, 2.362),
      white,
      4,
    );
  }
  box(0, 0.286, front, gt ? 1.69 : 1.027, 0.172, 0.042, black, 7);
  if (gt) {
    // Oval grille and vertical fins on the long-nose GT.
    for (let j = 0; j < 27; j++) {
      const x = (j - 13) / 22;
      const h = 0.419 * sqrt(max(0.01, 1 - (x / 0.61) ** 2));
      box(x, 0.465, front - 0.031, 0.055, h, 0.046, black, 7);
      if (j % 2 === 0) box(x, 0.465, front - 0.063, 0.014, h, 0.018, chrome, 6);
    }
  } else {
    for (let s of [-1, 1]) {
      box(s * 0.231, 0.546, front, 0.421, 0.287, 0.061, chrome, 6);
      box(s * 0.231, 0.546, front - 0.022, 0.389, 0.254, 0.055, black, 7);
      for (let j = 0; j < 7; j++)
        box(s * (0.063 + j * 0.054), 0.546, front - 0.054, 0.011, 0.246, 0.015, 0x41404a, 8);
    }
  }
  for (let s of [-1, 1]) {
    let x = gt ? 0.753 : 0.677,
      y = gt ? 0.622 : 0.649;
    const w = gt ? 0.31 : 0.418;
    {
      const startX = gt ? 0.816 : 0.83;
      quad(
        [s * startX, y + 0.063, front - 0.023],
        [s * startX, y - 0.048, front - 0.023],
        [s * 0.974, y + 0.011, -2.207],
        [s * 0.965, y + 0.108, -2.197],
        black,
        5,
      );
      tube([s * startX, y + 0.006, front - 0.045], [s * 0.971, y + 0.061, -2.223], 0.014, icy, 1, 7);
    }
    box(x * s, y, front, w, 0.127, 0.088, black, 5, rz(s * 0.1));
    {
      tube(
        [s * (x - w * 0.44), y - 0.03, front - 0.055],
        [s * (x + w * 0.48), y + 0.008, front - 0.055],
        0.013,
        icy,
        1,
        6,
      );
      for (let a of [-1, 1])
        box(s * (x + a * 0.072), y + 0.008, front - 0.057, 0.038, 0.059, 0.013, white, 1, rz(-s * 0.44));
      box(s * 0.728, 0.322, front, 0.256, 0.208, 0.037, black, 7);
      if (!gt)
        for (let k = 0; k < 3; k++)
          box(
            s * (0.261 + k * 0.037),
            0.531,
            front - 0.061,
            0.022,
            0.051,
            0.009,
            [0x57aeff, 0x293dff, 0xfb0028][k],
            1,
          );

      for (let i = 0; i < 3; i++)
        box(s * 0.728, 0.271 + i * 0.051, front - 0.027, 0.222, 0.011, 0.013, 0x475161, 8);
    }
  }
  // Lighting signatures and diffusers.
  let y = gt ? 0.749 : 0.808;
  for (let s of [-1, 1]) {
    {
      const long = gt ? 0.61 : 0.65;
      box(s * 0.63, y, 2.353, long, 0.116, 0.055, 0x430a16, 8, rz(s * 0.05));
      const u = 0.63 - long / 2 + 0.033,
        v = 0.63 + long / 2 - 0.022;
      for (let h of [0, -0.035]) {
        tube([s * u, y + h + 0.006, 2.393], [s * v, y + h + 0.04, 2.393], 0.014, 0xff1739, 1, 7);
        tube([s * v, y + h + 0.04, 2.393], [s * 0.998, y + h + 0.056, 2.106], 0.018, 0xff1036, 1);
      }
      if (!gt) {
        tube([s * v, y + 0.037, 2.395], [s * (v - 0.065), y - 0.044, 2.395], 0.028, lampRed, 1);
        tube([s * 0.97, y + 0.034, 2.302], [s * 1.032, y + 0.042, 2.034], 0.024, 0xef1125, 1);
      } else
        for (let j = 0; j < 11; j++)
          box(s * (u + j * 0.054), y - 0.026 + j * 0.002, 2.399, 0.024, 0.044, 0.007, 0xf9474b, 1);
    }
    box(0.77 * s, 0.411, 2.355, 0.239, 0.028, 0.031, lampRed, 1);
    for (let k of [-1, 1]) {
      let x = s * (0.692 + k * 0.102);
      if (gt) {
        box(x, 0.25, 2.392, 0.196, 0.146, 0.094, chrome, 6);
        box(x, 0.25, 2.446, 0.156, 0.114, 0.021, black, 7);
      } else {
        tube([x, 0.253, 2.24], [x, 0.253, 2.451], 0.091, chrome, 6, 16);
        tube([x, 0.253, 2.45], [x, 0.253, 2.46], 0.073, 0x080916, 7, 16);
      }
    }
  }
  box(0, 0.242, 2.311, 1.8, 0.235, 0.129, carbon, 7);
  for (let k = -2; k <= 2; k++) box(k * 0.208, 0.169, 2.392, 0.027, 0.136, 0.185, black, 8);
  box(0, y - 0.244, 2.355, 0.686, 0.224, 0.036, black, 8);
  quad(
    [-0.247, y - 0.158, 2.381],
    [0.247, y - 0.158, 2.381],
    [0.247, y - 0.33, 2.381],
    [-0.247, y - 0.33, 2.381],
    white,
    2,
    signs[14],
  );
  for (let k = -1; k <= 1; k++)
    box(0.046 * k, y + 0.005, 2.375, 0.027, 0.064, 0.017, chrome, 6, rz(0.39));
}
