"use strict";

// Build the worker from the same functions as the offline fallback. This also
// works when scripts are inlined in the portable HTML or loaded via file://.
function landscapeWorkerSource() {
  const helpers = {
    clamp, mix, wrap, rnd, add, sub, mul, unit, cross, rgb, co, mat, tr, rx, ry, rz,
    transform, transformPoint, vertex, quad, tri, box, tube, packMesh,
    atLoop, curvePoint, roadStrip, planStreets, streetDistance, sideStreetMesh,
    townSites, townLandmark, makeTowns, makeRoadside, landscapeGeometry,
  };
  const declarations = Object.entries(helpers)
    .map(([name, fn]) => "const " + name + " = " + fn + ";")
    .join("\n");
  return `"use strict";
    const {sin, cos, tan, atan2, abs, max, min, sqrt, hypot, PI, floor, round} = Math;
    const {T, up, id, black, white, roadWidth} = ${JSON.stringify({ T, up, id, black, white, roadWidth })};
    self.onmessage = ({ data }) => {
      const { index: worldId, locationsData } = data;
      let seed = data.seed, local = id, verts = [];
      const routes = [], streetPlans = [], blocks = [], islands = [];
      ${declarations}
      routes[worldId] = data.route;
      streetPlans[worldId] = planStreets(worldId);
      const result = landscapeGeometry();
      const meshes = [result.data, result.links, result.roadside.mesh];
      for (const chunk of result.chunks) meshes.push(chunk.mesh);
      for (const part of result.roadside.parts) meshes.push(part.mesh);
      self.postMessage({ ...result, blocks, islands }, meshes.map((mesh) => mesh.buffer));
    };
  `;
}

const landscapeSeed = (index) => 1209 + index * 71;
let mapJob = null;

function cancelMapJob() {
  if (mapJob) mapJob.finish(null);
  mapJob = null;
}

// Hold at most one candidate. Hovering another location discards the previous
// meshes. An unsupported or blocked worker falls back to synchronous generation.
function prepareMap(index) {
  if (mapJob?.index === index) return mapJob;
  cancelMapJob();
  const job = { index };
  mapJob = job;
  job.ready = new Promise((resolve) => {
    let worker, url, timer;
    job.finish = (result) => {
      clearTimeout(timer);
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
      job.finish = () => {};
      resolve(result);
    };
    if (typeof Worker === "undefined") return job.finish(null);
    try {
      url = URL.createObjectURL(new Blob([landscapeWorkerSource()], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (e) => job.finish(e.data);
      worker.onerror = worker.onmessageerror = () => job.finish(null);
      timer = setTimeout(() => job.finish(null), 10000);
      worker.postMessage({ index, seed: landscapeSeed(index), locationsData, route: routes[index] });
    } catch {
      job.finish(null);
    }
  });
  return job;
}
