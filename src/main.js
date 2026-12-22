"use strict";

// Initialize persistent meshes once, then advance physics at 120 Hz independently of rendering.
function animate(now) {
  let dt = clamp((now - last) / 1000, 0, 0.088);
  last = now;
  if (mode !== "pause") {
    time += dt;
    if (mode === "play") {
      rideTime += dt;
      let x = clamp(rideTime / 0.96);
      entry = camMode === 2 ? 0 : 1 - x * x * (3 - 2 * x);
      acc += dt;
      while (acc >= 1 / 120) {
        step(1 / 120);
        acc -= 1 / 120;
      }
      hud();
    }
    transforms();
    updatePeer(dt, now);
    if (mode === "play") effects(dt);
    audio();
    render();
    frame++;
  } else {
    if (now - txAt > 460) {
      sendState();
      txAt = now;
    }
    if (dialog === "cityMap") {
      otherCar = latest && netUp && now - rxAt < 4000 ? { ...latest, spin: 0, rear: 0 } : null;
      renderMap();
    }
  }
  requestAnimationFrame(animate);
}
textures();
cityscape();
arena();
town();
carModel();
resize();
makeEnv();
settings();
initNet();
initNavigator();
transforms();
render();
last = performance.now();
requestAnimationFrame(animate);
