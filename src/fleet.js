"use strict";
// Arcade targets in km/h and m/s². These are game balancing values, not factory specs.
const fleet = [
  { name: "Bay 09 RS", wing: 2, type: "Купе", v: 221, power: 12.3, grip: 1, tone: 1.45, color: 0 },
  { name: "BMW M8", type: "Гран-туризмо", v: 258, power: 13.9, grip: 1.065, tone: 1.23, color: 4 },
  {
    name: "Nissan Skyline GT-R",
    type: "R34 · Купе",
    v: 256,
    power: 13.7,
    grip: 1.064,
    tone: 1.62,
    color: 4,
    wing: 2,
    key: "r34",
  },
  {
    name: "Nissan Silvia S15",
    type: "S15 · Дрифт",
    v: 235,
    power: 12.9,
    grip: 0.944,
    tone: 1.92,
    color: 3,
    wing: 1,
    key: "s15",
  },
  {
    name: "Mercedes-Benz AMG GT",
    type: "Спорткупе",
    v: 268,
    power: 14.4,
    grip: 1.04,
    tone: 1.08,
    color: 6,
    wing: 1,
    rim: 2,
  },
  {
    name: "Toyota Supra A80",
    type: "A80 · Турбо",
    v: 271,
    power: 14.2,
    grip: 1.04,
    tone: 1.51,
    color: 6,
    wing: 2,
    rim: 0,
    key: "a80",
  },
  {
    name: "Toyota Mark II",
    type: "JZX100 · Седан",
    v: 240,
    power: 13.12,
    grip: 0.989,
    tone: 1.42,
    color: 0,
    wing: 1,
    rim: 2,
    key: "jzx100",
  },
  {
    name: "Nissan GT-R R35",
    type: "R35 · Турбо",
    v: 289,
    power: 15.9,
    grip: 1.165,
    tone: 1.26,
    color: 5,
    wing: 2,
    rim: 1,
    key: "r35",
  },
  {
    name: "Mazda RX-7 FD3S",
    type: "VeilSide Fortune",
    v: 263,
    power: 14.1,
    grip: 1.017,
    tone: 2.33,
    color: 8,
    wing: 2,
    rim: 1,
    key: "fd3s",
  },
];
let modelId = 0,
  worldId = 0,
  raceGrip = false;
const setup = fleet.map((v) => [0, 1, v.wing || 0, v.rim || 0, 0]);
// Local visual settings in millimetres and degrees. The body style sent over
// the network only identifies meshes, so it stays independent of these.
const stance = fleet.map(() => ({ rideHeight: 0, camber: 0 }));
const stanceControls = [
  { id: "rideHeight", label: "Подвеска", min: -40, max: 40, step: 20, unit: " мм" },
  { id: "camber", label: "Развал", min: -10, max: 0, step: 2, unit: "°" },
];
const slotKey = (i) => fleet[i].key || i;
const hornLabels = ["Би-бип", "Утёнок", "Тепловоз", "Аркада", "Клоун", "Фанфары"];
const horns = fleet.map((_, i) => [0, 5, 3, 1, 2, 5, 4, 0, 3][i]);
function performanceSpec(i = modelId) {
  const [boost, tyres] = setup[i],
    car = fleet[i];
  return {
    speed: car.v + boost * 17,
    accel: car.power * (1 + boost * 0.102),
    traction: car.grip * [0.86, 1, 1.19][tyres],
  };
}
function styleCode(i = modelId) {
  const [, , wing, rim, stripe] = setup[i];
  return i * 27 + wing * 9 + rim * 3 + stripe;
}
