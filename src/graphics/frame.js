"use strict";

// Frame targets, camera, wheel transforms, tire marks and compositing.
function resize() {
  let scale = Math.min(
      window.devicePixelRatio * (quality === 2 ? 1.38 : 1),
      1.85,
      [1250, 1920, 2600][quality] / max(innerWidth, innerHeight),
    ),
    w = (cv.width = max(2, round(innerWidth * scale))),
    h = (cv.height = max(2, round(innerHeight * scale)));
  for (let t of [mainRT, reflectRT, small, smallB]) if (t) t.free();
  mainRT = target(w, h, true);
  let r = [0.39, 0.59, 0.78][quality];
  reflectRT = target(round(w * r), round(h * r), true, true);
  small = target(max(1, w >> 2), max(1, h >> 2));
  smallB = target(small.w, small.h);
}
// Each driver keeps separate output buffers so the peer cannot overwrite our pose.
function makePose() {
  return {
    base: tr(),
    body: tr(),
    tires: [[], []],
    wheels: [tr(), tr(), tr(), tr()],
    lampOrigin: [0, 0, 0],
    lampAxis: [0, 0, 0],
    beam: [0, 0, 0],
    lights: Array.from({ length: 6 }, (_, i) =>
      i % 3 === 2 ? [0, 0, 0, 0.47, 0.84, 1, 0, 0] : [0, 0, 0, 1, 0.015, 0.04, 0, 0],
    ),
  };
}
const localPose = makePose(),
  peerPose = makePose(),
  { body: bodyMat, wheels } = localPose,
  carLights = [],
  coneMatrices = [],
  pivotUp = tr(0, 0.378, 0),
  pivotDown = tr(0, -0.378, 0),
  leftWheel = ry(PI),
  poseA = tr(),
  poseB = tr(),
  poseC = tr(),
  camberMat = tr(),
  tailHeights = [0.79, 0.815, 0, 0, 0.76];
let skidBuffer, skidMesh;
// tr(x,y,z) * ry(yaw) * rx(pitch), written into an existing affine matrix.
function placeModel(x, y, z, yaw, pitch, out) {
  const cy = cos(yaw), sy = sin(yaw), cx = cos(pitch), sx = sin(pitch);
  out[0] = cy;
  out[1] = 0;
  out[2] = -sy;
  out[4] = sy * sx;
  out[5] = cx;
  out[6] = cy * sx;
  out[8] = sy * cx;
  out[9] = -sx;
  out[10] = cy * cx;
  out[12] = x;
  out[13] = y;
  out[14] = z;
}
// Reuse the body orientation and the smoothed steering angle for both cars.
// The middle components carry brake and reverse intensity to the road shader.
function aimLights(p, pose) {
  const { base, body, lampOrigin, lampAxis, beam } = pose;
  lampOrigin[0] = p.x;
  lampOrigin[1] = p.brake;
  lampOrigin[2] = p.z;
  lampAxis[0] = -base[8];
  lampAxis[2] = -base[10];
  const speed = (p.vx || 0) * lampAxis[0] + (p.vz || 0) * lampAxis[2],
    // Peers send motion without a gear. Avoid lighting reverse during a spin.
    backing = p === car ? p.gear === -1 : abs(p.r || 0) < 1.6 && speed > -12,
    reverse = backing ? clamp((-speed - 0.5) / 1.5) : 0,
    fast = clamp((speed - 2) / 36),
    height = body[13] + 0.65 * body[5] - 2.46 * body[9],
    exposure = worldId === 0 ? 1 : worldId === 1 ? 0.18 : worldId === 2 ? 0.08 : 0.24;
  lampAxis[1] = reverse;
  // Steering moves the projected beams about the bumper. Nose dive shortens them.
  beam[0] = clamp(p.turn * (0.63 - 0.18 * fast), -0.28, 0.28);
  beam[1] = 19 + 20 * fast + clamp((height - 0.65) * 32, -6, 5);
  beam[2] = exposure * (0.9 + 0.23 * fast - 0.36 * reverse);
}
function vehiclePose(p, pose) {
  const { base, body, wheels, lights } = pose;
  placeModel(p.x, 0, p.z, -p.yaw, 0, base);
  mat(rz(p.roll), pivotDown, poseA);
  mat(rx(p.pitch), poseA, poseB);
  mat(pivotUp, poseB, poseA);
  mat(base, poseA, body);
  const settings = p === car ? stance[modelId] : null,
    tilt = -(settings?.camber || 0) * D,
    st = sin(tilt), ct = cos(tilt),
    // The inner edge of the tread is 128 mm from the wheel centre.
    wheelY = hub + 0.128 * st + 0.36 * (ct - 1),
    family = p === car ? modelId : floor((p.style || 0) / 27),
    track = jdm[family]?.track || 0,
    tailHeight = jdm[family]?.lights ?? tailHeights[family];
  if (settings) body[13] += settings.rideHeight / 1000;
  aimLights(p, pose);
  let wheel = 0, light = 0;
  for (let s = -1; s <= 1; s += 2) {
    if (tilt) {
      camberMat[0] = camberMat[5] = ct;
      camberMat[1] = s * st;
      camberMat[4] = -camberMat[1];
    }
    for (const z of axles) {
      const x = s * ((z < 0 ? 0.884 : 0.905) + track);
      const steer = z < 0 ? -p.turn : 0, spin = z < 0 ? p.spin : p.rear;
      if (tilt) {
        // Camber belongs between steering and spin so the hub axis cannot wobble.
        placeModel(x, wheelY, z, steer, 0, poseA);
        mat(poseA, camberMat, poseB);
        placeModel(0, 0, 0, 0, spin, poseC);
        mat(poseB, poseC, poseA);
      } else placeModel(x, hub, z, steer, spin, poseA);
      mat(base, poseA, s < 0 ? poseB : wheels[wheel]);
      if (s < 0) mat(poseB, leftWheel, wheels[wheel]);
      wheel++;
    }
    for (let i = 0; i < 2; i++) {
      const tail = lights[light++];
      transformPoint(body, s * (0.49 + i * 0.268), tailHeight, 2.439, tail);
      const reverse = i === 0 ? pose.lampAxis[1] : 0;
      tail[4] = 0.015 + reverse * 0.88;
      tail[5] = 0.04 + reverse * 0.96;
      // A reversing inner lamp has a tighter white glow than the red brake lamps.
      tail[6] = mix((family ? 0.84 : 1.13) + p.brake * 0.48, 0.64, reverse);
      tail[7] = mix((family ? 0.51 : 0.86) + p.brake * 0.57, 1.08, reverse);
    }
    const head = lights[light++];
    transformPoint(body, s * 0.684, 0.65, -2.46, head);
    const level = pose.beam[2] * (1 + s * pose.beam[0]);
    head[6] = (family ? 1.19 : 1.91) * (0.72 + level * 0.32);
    head[7] = (family ? 0.74 : 1.3) * (0.4 + level * 0.7);
  }
  carLights.push(...lights);
}
function transforms() {
  carLights.length = 0;
  vehiclePose(car, localPose);
  coneMatrices.length = cones.length;
  for (let i = 0; i < cones.length; i++) {
    const c = cones[i];
    placeModel(c.x, 0.16 * sin(c.a), c.z, atan2(c.vx, c.vz), c.a, coneMatrices[i] ??= tr());
  }
}
let puff = 0,
  markCount = 0,
  markIndex = 0,
  raised = 0,
  orbit = 0;
function addMark(a, b) {
  let w = mul(unit(cross(sub(b, a), up)), 0.124),
    points = [add(a, w), sub(a, w), sub(b, w), add(b, w)];
  // The road uses the full GPU buffer. The minimap only draws recent dots.
  skids.push(points[0]);
  if (skids.length > 86) skids.shift();
  if (!skidBuffer) {
    skidBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, skidBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, 1900 * 288, gl.DYNAMIC_DRAW);
  }
  quad(...points, 0x151932, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, skidBuffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, markIndex * 288, new Float32Array(verts));
  verts = [];
  markIndex = (markIndex + 1) % 1900;
  markCount = min(markCount + 1, 1900);
  skidMesh = { b: skidBuffer, count: markCount * 6 };
}
// Keep the current tire positions separate from the last pair painted on the road.
function tireMarks(pose, previous, spacing, maxGap = Infinity) {
  const [left, right] = pose.tires;
  transformPoint(pose.base, -0.895, 0.022, 1.39, left);
  transformPoint(pose.base, 0.895, 0.022, 1.39, right);
  if (previous) {
    const p = previous[0],
      distance = hypot(p[0] - left[0], p[1] - left[1], p[2] - left[2]);
    if (distance <= spacing) return previous;
    if (distance < maxGap) {
      addMark(p, left);
      addMark(previous[1], right);
    }
  } else previous = [[], []];
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 3; j++) previous[i][j] = pose.tires[i][j];
  return previous;
}

// Active particles occupy the front of the pool. Reuse expired slots in emission order.
const smoke = [], smokeData = [];
function emitSmoke(tires, velocity, intensity) {
  for (const pt of tires) {
    const s = (smoke[smokeCount++] ??= { point: new Array(8) });
    s.point[0] = pt[0];
    s.point[1] = 0.23;
    s.point[2] = pt[2];
    s.vx = rnd(-1, 1) + velocity.vx * 0.12;
    s.vz = rnd(-1, 1) + velocity.vz * 0.12;
    s.life = 0;
    s.f = intensity;
  }
}
function effects(dt) {
  if (car.exhaust || car.sparkCount || car.scrape?.energy) particleLights(dt);
  const f = car.scrub * (1 - 0.28 * car.pan);
  puff += dt;
  if (f > 0.04) {
    if (!skids.length) markCount = markIndex = 0;
    skidPrev = tireMarks(localPose, skidPrev, 0.23);
    if (puff > 1 / 55) {
      puff = 0;
      emitSmoke(localPose.tires, car, f);
    }
  } else skidPrev = null;
  const snow = worldId === 1;
  let alive = 0;
  for (let i = 0; i < smokeCount; i++) {
    const s = smoke[i];
    s.life += dt;
    if (s.life >= 1.53) continue;
    const a = s.life / 1.53, point = s.point;
    point[0] += s.vx * dt;
    point[1] += dt * (0.65 + a * 0.25);
    point[2] += s.vz * dt;
    point[3] = (snow ? 0.93 : 0.73) + 0.22 * exp(-a * 11);
    point[4] = (snow ? 0.97 : 0.75) - 0.25 * exp(-a * 9);
    point[5] = (snow ? 1 : 0.88) - 0.33 * exp(-a * 9);
    point[6] = 1.22 + 3.28 * a;
    point[7] = s.f * (snow ? 1.26 : 0.84) * (1 - a) ** 1.58;
    smoke[i] = smoke[alive];
    smoke[alive] = s;
    smokeData[alive++] = point;
  }
  smokeCount = alive;
}
function worldPass(cam, b, mirror) {
  bind(b);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  drawSky(cam);
  if (!worldId || mirror) setWorld(cam, co(paints[paintIndex]));
  if (!worldId) draw(city);
  if (!mirror) {
    floorShader.viewRays(cam);
    floorShader.m("vp", cam.vp);
    floorShader.v("eye", cam.eye);
    floorShader.f("climate", worldId);
    floorShader.tex("mirrorMap", 0, reflectRT.t);
    floorShader.tex("noiseMap", 1, noise);
    floorShader.tex("road", 2, landscape ? landscape.texture : road);
    floorShader.tex("street", 3, street);
    floorShader.tex("canyonMap", 5, landscape?.wear || noise);
    floorShader.v("car", localPose.lampOrigin);
    floorShader.v("axis", localPose.lampAxis);
    floorShader.v("beam", localPose.beam);
    floorShader.v("buddyBeam", peerModel ? peerPose.beam : zero);
    if (peerModel) {
      floorShader.v("buddy", peerPose.lampOrigin);
      floorShader.v("buddyAxis", peerPose.lampAxis);
    }
    floorShader.f("onTrack", 0);
    full();
    if (landscape) {
      const { b, count, sideCount } = landscape.strip;
      attrib(b, 1, 4);
      gl.disable(gl.DEPTH_TEST);
      floorShader.f("onTrack", 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, count, sideCount);
      floorShader.f("onTrack", 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
      gl.enable(gl.DEPTH_TEST);
    }
    setWorld(cam, co(paints[paintIndex]));
    if (skids.length && skidMesh) {
      gl.depthMask(false);
      draw(skidMesh);
      gl.depthMask(true);
    }
  }
  if (worldId) drawLandscape(cam);
  else {
    blocksPass();
    draw(track);
  }
  drawGates();
  for (let m of coneMatrices) draw(coneMesh, m);
  const worn = car.damaged || car.dirt > 0.001;
  if (worn) {
    world.tex("paintNoise", 6, noise);
    world.v("scuffs[0]", car.scuffs);
    world.f("weathering", 1 + car.dirt);
  }
  draw(carMesh, bodyMat);
  if (worn) world.f("weathering", 0);
  for (let m of wheels) draw(wheelMesh, m);
  drawPeer();
  if (!worldId) points(cam, cityLights, true, b.h);
  points(cam, carLights, true, b.h);
  if (!mirror) {
    points(cam, smokeData, false, b.h, smokeCount);
    snowfall(cam, b.h);
  }
}
function render() {
  let p = car,
    ar = cv.width / cv.height,
    menu = mode === "menu" ? 1 : entry,
    land = ar > 1.08,
    ang = orbit + 0.736 + 0.083 * sin(time * 0.214),
    // On small landscape screens the tuning sheet reaches its 292px minimum width.
    inset = tuning && land ? clamp(292 / innerWidth - 0.38, 0, 0.25) : 0,
    distance = land ? 7.39 / (1 - 1.65 * inset) : 7.8,
    menuY = land ? 1.45 : 1.75;
  let view = (camMode == 2 ? p.yaw : camYaw) + lookYaw,
    rideDist = camMode == 1 ? 10 : camMode == 2 ? -0.72 : 6.96;
  let height = camMode == 1 ? 4.7 : camMode == 2 ? 1.241 : 2.61;
  let dist = rideDist + min(1, p.speed * 0.028) * (camMode == 2 ? 0 : 1);
  const lift = lookPitch;
  if (camMode !== 2) {
    height += p.pan * 1.35;
    dist += p.pan * 1.02;
    height = max(0.64, height * viewZoom + dist * viewZoom * tan(lift));
    dist *= viewZoom;
  }
  let raising = 0;
  if (camMode !== 2 && menu < 1) {
    let x = p.x - sin(view) * dist,
      z = p.z + cos(view) * dist;
    for (let [a, b, r] of islands)
      if (r > 1) raising = max(raising, 2.4 * clamp((r + 5.6 - hypot(a - x, b - z)) * 0.22));
    raising = max(raising, 2.8 * clamp(max(abs(x) - 525, abs(z) - 525) * 0.21));
    for (let [x, z, w, d] of blocks) {
      let a = abs(p.x - sin(view) * dist - x) - w,
        b = abs(p.z + cos(view) * dist - z) - d;
      if (max(a, b) < 0) {
        raising = max(raising, min(3.2, -max(a, b) * 0.77));
        dist -= min(dist - 4.1, -max(a, b) * 0.67);
      }
    }
  }
  raised = mix(raised, raising, 0.17);
  height += raised;
  let v = wrap(ang + view) * menu - view;
  let radius = mix(dist, distance * previewZoom, menu);
  let eye = [
    p.x + sin(v) * radius + kick * (random() - 0.5) * 0.24,
    mix(height, max(0.6, menuY + previewLift), menu) + kick * (random() - 0.5) * 0.24,
    p.z + cos(v) * radius,
  ];
  if (camMode !== 2) {
    eye[0] += p.camX * (1 - menu);
    eye[2] += p.camZ * (1 - menu);
  }
  let pitch = mix(
    (camMode == 2 ? 0.076 : camMode == 1 ? 0.314 + p.pan * 0.085 : 0.159 + p.pan * 0.121) +
      atan2(raised, max(dist, 4)) * 0.82,
    (land ? 0.063 : 0.133) + atan2(previewLift, distance * previewZoom),
    menu,
  );
  pitch +=
    (1 - menu) *
    (camMode === 2
      ? lift
      : atan2(height - raised - 0.95, max(0.1, dist)) -
        atan2(
          (camMode == 1 ? 4.7 : 2.61) + p.pan * 1.35 - 0.95,
          rideDist + min(1, p.speed * 0.028) + p.pan * 1.02,
        ));
  if (camMode === 2 && !menu) {
    eye[0] = p.x + sin(p.yaw) * 0.72;
    eye[2] = p.z - cos(p.yaw) * 0.72;
  }
  let dir = [-sin(v), -tan(pitch), -cos(v)],
    shift = menu * (land ? (tuning ? 0.39 + inset : 0.352) : 0);
  let fovy = mix(
    (camMode == 2 ? 68 * clamp(viewZoom, 0.72, 1.35) : camMode == 1 ? 61 : 56) * D +
      min(1, p.speed / 58) * 0.245 +
      (ar < 1 ? 0.29 : 0),
    2 * Math.atan((land ? 0.691 : 0.519) / ar),
    menu,
  );
  // Frame the wheels above the tuning controls on portrait displays.
  if (tuning && !land) dir[1] = -tan(pitch + Math.atan(0.52 * tan(fovy / 2)));
  const cam = camera(eye, dir, up, fovy, ar, shift, worldId !== 0);
  peerMarker(cam);
  if (!worldId) visibleStreets(cam);
  // The coast still needs the mirror for the sea. The canyon has no reflective ground.
  if (worldId !== 3) {
    const mirror = camera([eye[0], -eye[1], eye[2]], [dir[0], -dir[1], dir[2]], up, fovy, ar, shift, worldId !== 0);
    worldPass(mirror, reflectRT, true);
    gl.bindTexture(gl.TEXTURE_2D, reflectRT.t);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  worldPass(cam, mainRT, false);
  for (let [b, t, x, y, z] of [
    [small, mainRT, 1, 0, 1],
    [smallB, small, 0, 1, 0],
    [small, smallB, 1.62, 0, 0],
    [smallB, small, 0, 1.62, 0],
  ]) {
    bind(b);
    blur.use();
    blur.tex("pic", 0, t.t);
    blur.v("stepSize", [x / small.w, y / small.h, z]);
    full();
  }
  bind(null);
  post.use();
  post.tex("pic", 0, mainRT.t);
  post.tex("bloom", 1, smallB.t);
  post.f("menu", land ? menu : 0);
  post.f("climate", worldId);
  full();
}
