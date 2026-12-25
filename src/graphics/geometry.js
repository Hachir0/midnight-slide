"use strict";

// Vertex layout per point: position, normal, RGB, UV and material id. makeMesh flushes the batch.
function target(w, h, depth = false, mips = false) {
  const t = gl.createTexture(),
    f = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (let k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  let r;
  if (depth) {
    r = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r);
  }
  return {
    t,
    f,
    w,
    h,
    free() {
      gl.deleteTexture(t);
      gl.deleteFramebuffer(f);
      if (r) gl.deleteRenderbuffer(r);
    },
  };
}
function bind(b) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, b?.f || null);
  gl.viewport(0, 0, b?.w || cv.width, b?.h || cv.height);
}
function full() {
  gl.disable(gl.DEPTH_TEST);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST);
}
function upload(canvas) {
  let t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
function sheet(w, h = w) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
}
function noiseTex(mist = false) {
  let s = mist ? 128 : 512,
    c = sheet(s),
    im = c.createImageData(s, s),
    d = im.data,
    arr = new Float32Array(s * s);
  for (let n = mist ? 4 : 8; n <= s; n *= 2) {
    let grid = Float32Array.from({ length: n * n }, () => rnd(-1, 1)),
      a = (x, y) => grid[(y % n) * n + (x % n)];
    for (let i = 0; i < arr.length; i++) {
      let u = ((i % s) * n) / s,
        v = (floor(i / s) * n) / s,
        x = floor(u),
        y = floor(v);
      u -= x;
      v -= y;
      arr[i] +=
        mix(mix(a(x, y), a(x + 1, y), u), mix(a(x, y + 1), a(x + 1, y + 1), u), v) *
        0.24 *
        pow(n / (mist ? 4 : 8), -0.38);
    }
  }
  for (let i = 0; i < arr.length; i++) {
    d[i * 4] =
      255 *
      (mist
        ? clamp(0.85 + arr[i] * 2) *
          pow(max(0, 1 - hypot((i % s) / s - 0.5, floor(i / s) / s - 0.5) * 2), 1.6)
        : 0.5 + arr[i]);
    for (let j = 1; j < 4; j++) d[i * 4 + j] = rnd(0, 256);
  }
  c.putImageData(im, 0, 0);
  return upload(c.canvas);
}
let noise,
  cloud,
  atlas,
  road,
  env,
  mainRT,
  reflectRT,
  small,
  smallB;
let verts = [],
  local = id;
function vertex(p, n, c, k, u, v) {
  if (local !== id) {
    p = transform(local, p);
    n = transform(local, n, 0);
  }
  verts.push(...p, ...n, ...c, u, v, k);
}
function quad(a, b, c, d, col, k = 0, tex = [0, 0, 1, 1], ns = null) {
  let n = ns ? null : unit(cross(sub(b, a), sub(c, a))),
    cc = co(col),
    [u, v, x, y] = tex;
  for (let i of [0, 1, 2, 0, 2, 3])
    vertex([a, b, c, d][i], ns ? ns[i] : n, cc, k, i == 0 || i == 3 ? u : x, i < 2 ? v : y);
}
function tri(a, b, c, col, k = 0) {
  let n = unit(cross(sub(b, a), sub(c, a)));
  for (let p of [a, b, c]) vertex(p, n, co(col), k, 0, 0);
}
function box(x, y, z, w, h, d, c, k = 0, m = id) {
  let p = (u, v, q) => add([x, y, z], transform(m, [(u * w) / 2, (v * h) / 2, (q * d) / 2], 0)),
    a = p(-1, -1, 1),
    b = p(1, -1, 1),
    e = p(1, 1, 1),
    f = p(-1, 1, 1),
    g = p(-1, -1, -1),
    i = p(1, -1, -1),
    j = p(1, 1, -1),
    l = p(-1, 1, -1);
  quad(a, b, e, f, c, k);
  quad(i, g, l, j, c, k);
  quad(b, i, j, e, c, k);
  quad(g, a, f, l, c, k);
  quad(f, e, j, l, c, k);
  quad(g, i, b, a, c, k);
}
function tube(a, b, r, c, k = 0, sides = 8, r2 = r, caps = true) {
  let dir = unit(sub(b, a)),
    u = unit(cross(dir, abs(dir[1]) > 0.94 ? [1, 0, 0] : up)),
    v = cross(dir, u),
    rad = (i) => add(mul(u, cos((T * i) / sides)), mul(v, sin((T * i) / sides)));
  let n = rad(0),
    x = add(a, mul(n, r)),
    y = add(b, mul(n, r2));
  for (let i = 1; i <= sides; i++) {
    let m = rad(i),
      p = add(a, mul(m, r)),
      q = add(b, mul(m, r2));
    quad(x, p, q, y, c, k, undefined, [n, m, m, n]);
    if (caps) {
      tri(x, p, a, c, k);
      tri(y, b, q, c, k);
    }
    [n, x, y] = [m, p, q];
  }
}
function packMesh() {
  const data = new Float32Array(verts);
  verts = [];
  return data;
}
function uploadMesh(data) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return { b, count: data.length / 12 };
}
function makeMesh() {
  return uploadMesh(packMesh());
}
function attrib(b, n, size = 3) {
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  for (let i = 0; i < 4; i++) {
    if (i < n) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, n * size * 4, i * size * 4);
    } else gl.disableVertexAttribArray(i);
  }
}
function draw(mesh, m = id) {
  world.m("model", m);
  attrib(mesh.b, 4);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}
let pointsBuffer, pointData = new Float32Array(0);
function initBuffers() {
  noise = noiseTex();
  cloud = noiseTex(true);
  pointsBuffer = gl.createBuffer();
}
function points(cam, arr, glowing, height, count = arr.length) {
  if (!count) return;
  fx.use();
  fx.m("vp", cam.vp);
  fx.tex("cloud", 0, cloud);
  fx.f("glow", glowing ? 1 : 0);
  const size = (height * 0.5) / cam.sy;
  if (pointData.length < count * 9) pointData = new Float32Array(max(count * 9, pointData.length * 2));
  for (let i = 0; i < count; i++) {
    pointData.set(arr[i], i * 9);
    pointData[i * 9 + 8] = size;
  }
  attrib(pointsBuffer, 3);
  gl.bufferData(gl.ARRAY_BUFFER, pointData, gl.STREAM_DRAW, 0, count * 9);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, glowing ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  gl.drawArrays(gl.POINTS, 0, count);
  gl.depthMask(true);
  gl.disable(gl.BLEND);
}
function setWorld(cam, carPaint) {
  world.use();
  world.m("vp", cam.vp);
  world.v("eye", cam.eye);
  world.f("climate", worldId);
  world.v("paint", carPaint);
  world.tex("atlas", 0, atlas);
  world.tex("shops", 4, shopTex);
  world.tex("env", 1, env || null, gl.TEXTURE_CUBE_MAP);
}
function drawSky(cam) {
  sky.viewRays(cam);
  sky.f("climate", worldId);
  sky.tex("noiseMap", 0, noise);
  full();
}
function makeEnv() {
  let b = target(512, 512, true),
    t = gl.createTexture(),
    k = gl.TEXTURE_CUBE_MAP;
  gl.bindTexture(k, t);
  let faces = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  for (let i = 0; i < 6; i++)
    gl.texImage2D(
      gl.TEXTURE_CUBE_MAP_POSITIVE_X + i,
      0,
      gl.RGBA,
      512,
      512,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
  streetsVisible = lots.filter((l) => hypot(l.x, l.z - 45) < 280);
  bind(b);
  for (let i = 0; i < 6; i++) {
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_CUBE_MAP_POSITIVE_X + i,
      t,
      0,
    );
    let cam = camera(
      [0, 1, 45],
      faces[i],
      i == 2 ? [0, 0, 1] : i == 3 ? [0, 0, -1] : [0, -1, 0],
      PI / 2,
      1,
    );
    gl.clear(gl.DEPTH_BUFFER_BIT);
    drawSky(cam);
    setWorld(cam, zero);
    draw(city);
    blocksPass();
    draw(track);
  }
  gl.bindTexture(k, t);
  gl.generateMipmap(k);
  env = t;
  bind(null);
  b.free();
}
