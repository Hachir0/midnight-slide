"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function driver() {
  const context = vm.createContext({
    performance: { now: () => 500 },
    read: () => 0,
    storeSetting() {},
    netUp: false,
    netRole: 0,
    ac: null,
    mode: "pause",
    car: {},
    keys: {},
    dialog: null,
    remoteSeq: -1,
    rxAt: 0,
    lastPeerState: 0,
    latest: null,
    paints: [0xff0000],
    otherCar: null,
    peerModel: null,
  });
  for (const file of ["math", "fleet", "world/routes", "network/sync", "race", "horns", "navigation"]) {
    const filename = path.join(__dirname, "..", "src", file + ".js");
    vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  }
  return (code) => vm.runInContext(code, context);
}

test("all four circuits require ordered, forward gate crossings and one return to the start", () => {
  const run = driver();
  for (let i = 0; i < 4; i++) {
    run("worldId=" + i);
    const count = run("routes[worldId].gates.length");
    assert.equal(count, [21, 20, 18, 20][i]);
    run("race=newRace(10,3,false)");
    // The car is 5 metres to the right of each gate centre, inside both posts.
    run(`function crossGate(index,side,dir=1) {
 const [x,z,a]=routes[worldId].gates[index];
 race.lastX=x+cos(a)*side-dir*sin(a);
 race.lastZ=z+sin(a)*side+dir*cos(a);
 car.x=x+cos(a)*side+dir*sin(a);
 car.z=z+sin(a)*side-dir*cos(a);
 testGate(123456);
 }`);
    run("crossGate(2,0);crossGate(1,30);crossGate(1,5,-1)");
    assert.equal(run("race.index"), 0);
    for (let j = 1; j <= count; j++) {
      run("crossGate(" + (j % count) + ",5)");
      assert.equal(run("race.index"), j);
    }
    assert.equal(run("race.result"), 123456);
    assert.equal(run("race.phase"), 4);
  }
});

test("sync ignores invalid map, body, progress and outdated packets", () => {
  const run = driver();
  const packet = [1, 1, 1, 0, 0, 70, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 118, 0, 0, 0, 0, 0, 500, 0, 0];
  const send = (p) => run("receive(" + JSON.stringify(JSON.stringify(p)) + ")");
  for (let [index, value] of [
    [15, 4],
    [16, 243],
    [24, 14],
    [19, 22],
    [17, -1],
    [18, 8],
  ]) {
    const bad = packet.slice();
    bad[index] = value;
    send(bad);
    assert.equal(run("remoteSeq"), -1);
  }
  send(packet);
  assert.equal(run("latest.style"), 118);
  assert.equal(run("latest.vx"), 70);
  packet[2] = 8;
  send(packet);
  assert.equal(run("latest.x"), 1);
});

test("countdown locks driving before the start and a finished car remains stopped", () => {
  const run = driver();
  run("race=newRace(7,3,true); race.started=510");
  assert.equal(run("raceLocked()"), true);
  run("race.started=499");
  assert.equal(run("raceLocked()"), false);
  run("race.phase=4");
  assert.equal(run("raceLocked()"), true);
});

test("repeated horn packets play once with the selected voice and distance falloff", () => {
  const run = driver();
  run(
    "mode='play';car={x:0,z:0,yaw:0};let camMode=0,camYaw=0,lookYaw=0,now=1000;performance.now=()=>now;const played=[];playSignal=(id,vol,pan)=>played.push({id,vol,pan})",
  );
  const packet = Array(25).fill(0);
  packet[1] = 1;
  packet[2] = 6;
  packet[16] = 237;
  const send = (n, event) => {
    packet[0] = n;
    packet[24] = event;
    run("receive(" + JSON.stringify(JSON.stringify(packet)) + ")");
  };
  send(1, 11);
  run("now+=250");
  send(2, 11);
  assert.equal(run("played.length"), 1);
  assert.equal(run("played[0].id"), 3);
  assert.equal(run("latest.style"), 237);
  assert.ok(run("played[0].pan>0"));
  run("now+=300");
  packet[2] = -90;
  send(3, 19);
  assert.equal(run("played.length"), 2);
  assert.ok(run("played[1].pan<0 && played[1].vol<played[0].vol"));
  packet[1] = 2;
  run("now+=500");
  send(4, 27);
  assert.equal(run("played.length"), 2);
});
test("opening and closing navigation preserves held controls and active driving", () => {
  const run = driver();
  run(
    "const panel={hidden:true,classList:{add(){},remove(){}}},document={};function $(id){return panel}function renderMap(){};mode='play';keys.KeyW=true;car.speed=18;toggleMap()",
  );
  assert.ok(run("mapOpen && !panel.hidden && !dialog && mode==='play' && keys.KeyW && car.speed===18"));
  run("keys.KeyD=true;toggleMap()");
  assert.ok(
    run("!mapOpen && panel.hidden && mode==='play' && keys.KeyW && keys.KeyD && car.speed===18"),
  );
});

test("remote steering preserves a drift rack's full range and clamps to the model limit", () => {
  const run = driver();
  const packet = Array(25).fill(0);
  packet[0] = packet[1] = 1;
  packet[8] = 0.9;
  packet[16] = 3 * 27;
  run("receive(" + JSON.stringify(JSON.stringify(packet)) + ")");
  assert.equal(run("latest.turn"), 0.9);
  packet[0]++;
  packet[8] = -5;
  packet[16] = 7 * 27;
  run("receive(" + JSON.stringify(JSON.stringify(packet)) + ")");
  assert.equal(run("latest.turn"), run("-fleet[7].maxSteer * D"));
});
