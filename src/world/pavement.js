"use strict";

// A repeating 48 m tile. Red stores cracks, green stores patched asphalt.
function canyonWear() {
  const c = sheet(1024),
    span = 48;
  // Keep the map's scenery and the vehicle effects on their own random stream.
  let state = 58117;
  function pick(a, b) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return a + (b - a) * (state / 4294967296);
  }
  c.scale(1024 / span, 1024 / span);
  c.fillStyle = "#000";
  c.fillRect(0, 0, span, span);
  c.globalCompositeOperation = "lighter";
  c.lineCap = c.lineJoin = "round";

  // Repeat the exact path across the borders, including the corners.
  function trace(points) {
    c.beginPath();
    for (const dx of [-span, 0, span])
      for (const dz of [-span, 0, span]) {
        c.moveTo(points[0][0] + dx, points[0][1] + dz);
        for (let i = 1; i < points.length; i++) c.lineTo(points[i][0] + dx, points[i][1] + dz);
      }
  }
  function fracture(x, z, angle, length, width, branch = true) {
    const points = [[x, z]];
    let heading = angle;
    for (let s = 0; s < length; ) {
      const step = pick(0.09, 0.25);
      heading += (angle - heading) * 0.16 + pick(-0.3, 0.3);
      const turn = heading + pick(-0.58, 0.58);
      x += cos(turn) * step;
      z += sin(turn) * step;
      s += step;
      points.push([x, z]);
      if (branch && s < length * 0.9 && pick(0, 1) < 0.1) {
        const fork = heading + (pick(0, 1) < 0.5 ? -1 : 1) * pick(0.55, 1.4);
        fracture(x, z, fork, pick(0.35, 1.9), width * 0.62, false);
      }
    }
    trace(points);
    c.lineWidth = width * 2.4;
    c.strokeStyle = "#1b0000";
    c.stroke();
    c.lineWidth = width;
    c.strokeStyle = "#dc0000";
    c.stroke();
  }
  fracture(34, 20, -0.25, 13, 0.069);
  fracture(11, 42, 1.35, 10, 0.063);
  for (let i = 0; i < 27; i++)
    fracture(pick(0, span), pick(0, span), pick(0, T), pick(2, 6), pick(0.039, 0.059));
  for (let i = 0; i < 36; i++)
    fracture(pick(0, span), pick(0, span), pick(0, T), pick(0.6, 2.3), pick(0.025, 0.04), false);

  // Worn edges and a few small chips scattered around each repair.
  for (let i = 0; i < 11; i++) {
    const x = pick(0, span), z = pick(0, span), angle = pick(0, T);
    for (let j = 0; j < 6; j++) {
      const cx = x + pick(-0.8, 0.8), cz = z + pick(-0.8, 0.8),
        radius = j ? pick(0.045, 0.19) : pick(0.38, 1.08),
        points = [];
      for (let k = 0; k < 24; k++) {
        const a = (k * T) / 24,
          r = radius * pick(0.65, 1.15),
          u = r * cos(a), v = r * sin(a) * 0.55;
        points.push([cx + u * cos(angle) - v * sin(angle), cz + u * sin(angle) + v * cos(angle)]);
      }
      trace(points);
      c.fillStyle = "rgb(0," + floor(pick(85, 180)) + ",0)";
      c.fill();
    }
  }
  return c.canvas;
}
