"use strict";

// Shared math, seeded scenery generator and column-major transforms.
const {
    sin,
    cos,
    tan,
    atan2,
    abs,
    max,
    min,
    sqrt,
    hypot,
    exp,
    pow,
    PI,
    floor,
    round,
    random,
  } = Math,
  T = 2 * PI,
  D = PI / 180,
  clamp = (x, l = 0, h = 1) => max(l, min(x, h)),
  mix = (a, b, t) => a + (b - a) * t,
  damp = (x, y, k, dt) => mix(x, y, 1 - exp(-k * dt)),
  wrap = (a) => atan2(sin(a), cos(a));
let seed = 5277;
function rnd(l = 0, h = 1) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return mix(l, h, seed / 4294967296);
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul = (a, f) => [a[0] * f, a[1] * f, a[2] * f],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = (a) => mul(a, 1 / (hypot(a[0], a[1], a[2]) || 1)),
  cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u],
  up = [0, 1, 0],
  zero = [0, 0, 0],
  rgb = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255],
  co = (c) => (typeof c === "number" ? rgb(c) : c);
// A reusable output must be distinct from both inputs.
function mat(a, b, v = []) {
  for (let i = 0; i < 16; i++) {
    let x = i % 4,
      y = i - x;
    v[i] = a[x] * b[y] + a[4 + x] * b[y + 1] + a[8 + x] * b[y + 2] + a[12 + x] * b[y + 3];
  }
  return v;
}
const tr = (x = 0, y = 0, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  id = tr(),
  ry = (a) => [cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1],
  rx = (a) => [1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1],
  rz = (a) => [cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  transform = (m, p, w = 1) => transformPoint(m, p[0], p[1], p[2], [0, 0, 0], w);
function transformPoint(m, x, y, z, out, w = 1) {
  for (let i = 0; i < 3; i++) out[i] = m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i] * w;
  return out;
}
function camera(eye, dir, top, fy, aspect, shift = 0, landscapeView = false) {
  // Keep enough depth precision to separate signs from distant facades.
  // Landscapes need the longer range for the outer mountain ring.
  const near = 0.2,
    far = landscapeView ? 2000 : 875,
    depth = (far + near) / (near - far),
    offset = (2 * far * near) / (near - far);
  let f = unit(dir),
    r = unit(cross(f, top)),
    u = cross(r, f),
    s = 1 / tan(fy / 2),
    v = [
      r[0],
      u[0],
      -f[0],
      0,
      r[1],
      u[1],
      -f[1],
      0,
      r[2],
      u[2],
      -f[2],
      0,
      -dot(r, eye),
      -dot(u, eye),
      dot(f, eye),
      1,
    ];
  return {
    eye,
    f,
    r,
    u,
    sy: 1 / s,
    sx: aspect / s,
    shift,
    vp: mat([s / aspect, 0, 0, 0, 0, s, 0, 0, -shift, 0, depth, -1, 0, 0, offset, 0], v),
  };
}
