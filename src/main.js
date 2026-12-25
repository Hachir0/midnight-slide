"use strict";

// Initialize persistent meshes once, then advance physics at 120 Hz independently of rendering.
function animate(now) {
  let dt = clamp((now - last) / 1000, 0, 0.088);
  last = now;
  raceFrame(now);
  easeCamera(dt);
  if (mode !== "pause") {
    time += dt;
    if (mode === "play") {
      rideTime += dt;
      let x = clamp(rideTime / 0.96);
      entry = camMode === 2 ? 0 : 1 - x * x * (3 - 2 * x);
      acc += dt;
      while (acc >= 1 / 120) {
        if (!raceLocked()) {
          step(1 / 120);
          if (drivingRace()) testGate(now);
        }
        acc -= 1 / 120;
      }
      hud();
    }
    transforms();
    updatePeer(dt, now);
    if (mode === "play") effects(dt);
    audio();
    render();
  } else {
    if (now - txAt > (race ? 65 : 460)) {
      sendState();
      txAt = now;
    }
  }
  requestAnimationFrame(animate);
}
initBuffers();
textures();
cityscape();
arena();
town();
rememberCity();
carModel();
resize();
makeEnv();
settings();
initGarage();
initRace();
useWorld(clamp(read("world", 0) | 0, 0, 3));
initNet();
initNavigator();
transforms();
render();
last = performance.now();
requestAnimationFrame(animate);
