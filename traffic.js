import { Path } from "three";

export const roadEnd = 192;
export const lane = 1.8;
export const roadCenter = (z, scale) => z - 26.5 * scale;
const turnSpeed = 2.8;
const brake = 2.2;
const random = (min, max) => min + Math.random() * (max - min);
const pick = (items) => items[Math.floor(Math.random() * items.length)];

// Follow the outside of the right wing, loop beside the nose and return
// through the same corridor. Both paths meet at the stop facing -Z.
function serviceRoute(x, z, scale, roadZ) {
  const edge = x + 21.5 * scale;
  const near = roadZ + lane;
  const stop = x + 6.5 * scale;
  const mid = z + 12.5 * scale;
  const r = 3.5 * scale;
  const bend = 5 * scale;
  const half = Math.PI / 2;
  const entry = new Path();
  entry.moveTo(edge - 6, near);
  entry.absarc(edge - 6, near + 6, 6, -half, 0, false);
  entry.lineTo(edge, mid + r - bend);
  entry.absarc(edge - bend, mid + r - bend, bend, 0, half, false);
  entry.lineTo(stop + r, mid + r);
  entry.absarc(stop + r, mid, r, half, Math.PI, false);
  const exit = new Path();
  exit.moveTo(stop, mid);
  exit.absarc(stop + r, mid, r, Math.PI, 3 * half, false);
  exit.lineTo(edge - bend, mid - r);
  exit.absarc(edge - bend, mid - r - bend, bend, half, 0, true);
  exit.lineTo(edge, near + 6);
  exit.absarc(edge + 6, near + 6, 6, Math.PI, 3 * half, false);
  return { entry, exit, start: edge - 6, end: edge + 6, busy: false };
}

function follow(car, path) {
  // Path.getPoint uses distance along the constituent lines and arcs.
  const t = Math.min(1, car.distance / path.getLength());
  const point = path.getPoint(t);
  const tangent = path.getTangent(t);
  car.x = point.x;
  car.z = point.y;
  car.angle = Math.atan2(tangent.x, tangent.y);
  return t === 1;
}

function drive(car, target, dt) {
  const change = Math.max(-brake * dt, Math.min(1.4 * dt, target - car.speed));
  car.speed += change;
  return (car.speed - change / 2) * dt;
}

function spawn(car, direction, x) {
  car.direction = direction;
  car.x = x;
  car.z = car.road.z + lane * direction;
  car.angle = (direction * Math.PI) / 2;
  car.cruise = random(5, 7);
  car.speed = car.cruise;
  car.state = "road";
  car.served = false;
}

function park(car, seconds) {
  car.state = "parked";
  car.speed = 0;
  car.wait = seconds;
  car.distance = 0;
}

function onLane(car) {
  return (
    car.state === "road" ||
    (car.state === "enter" && car.distance < 9) ||
    (car.state === "exit" && car.route.exit.getLength() - car.distance < 10)
  );
}

function advance(car, dt) {
  const { road, direction, route } = car;
  if (car.state === "parked") {
    car.wait -= dt;
    if (car.wait <= 0) car.state = "exit";
    return;
  }
  if (car.state === "enter") {
    const left = route.entry.getLength() - car.distance;
    car.distance += drive(
      car,
      Math.min(turnSpeed, Math.sqrt(2 * brake * left)),
      dt,
    );
    if (follow(car, route.entry)) park(car, random(9, 23));
    return;
  }
  if (car.state === "exit") {
    // Yield before the final bend. Once committed, following traffic brakes.
    const yieldAt = route.exit.getLength() - 10;
    const blocked =
      car.distance <= yieldAt &&
      road.cars.some(
        (other) =>
          other !== car &&
          other.direction === 1 &&
          onLane(other) &&
          other.x > route.end - 38 &&
          other.x < route.end + 6,
      );
    const gap = yieldAt - car.distance;
    const target = blocked ? Math.sqrt(2 * brake * gap) : turnSpeed;
    const step = drive(car, Math.min(turnSpeed, target), dt);
    car.distance += blocked ? Math.min(step, gap) : step;
    if (follow(car, route.exit)) {
      route.busy = false;
      car.route = null;
      car.served = true;
      car.state = "road";
    }
    return;
  }

  if (direction === 1 && !car.served && !route) {
    const options = road.routes.filter((r) => !r.busy && r.start > car.x + 12);
    if (options.length) {
      car.route = pick(options);
      car.route.busy = true;
    }
  }
  const turn = car.route ? car.route.start - car.x : Infinity;
  let target = Math.min(
    car.cruise,
    Math.sqrt(turnSpeed ** 2 + 2 * brake * turn),
  );
  for (const other of road.cars) {
    if (other.direction !== direction || !onLane(other)) continue;
    const gap = (other.x - car.x) * direction;
    if (gap > 0) target = Math.min(target, Math.max(0, (gap - 6) / 1.3));
  }
  car.x += direction * drive(car, target, dt);
  if (car.route && car.x >= car.route.start) {
    car.state = "enter";
    car.distance = car.x - car.route.start;
    follow(car, car.route.entry);
  } else if (car.x * direction >= roadEnd) {
    spawn(car, direction, -direction * roadEnd);
  }
}

export function traffic(stands) {
  const roads = new Map();
  const available = [];
  for (const [x, z, scale] of stands) {
    if (!roads.has(z))
      roads.set(z, { z: roadCenter(z, scale), routes: [], cars: [] });
    const road = roads.get(z);
    const route = serviceRoute(x, z, scale, road.z);
    road.routes.push(route);
    available.push({ road, route });
  }
  for (const road of roads.values()) {
    // Stratified sampling keeps at least 24 m between adjacent starts.
    const through = Math.floor(random(0, 3));
    const span = (2 * roadEnd) / 3;
    for (let i = 0; i < 3; i++) {
      const car = { road };
      spawn(
        car,
        i === through ? -1 : 1,
        -roadEnd + i * span + random(12, span - 12),
      );
      road.cars.push(car);
    }
  }
  for (let i = 0; i < Math.round(stands.length * 0.3); i++) {
    const index = Math.floor(random(0, available.length));
    const [{ road, route }] = available.splice(index, 1);
    route.busy = true;
    const car = {
      road,
      route,
      direction: 1,
      cruise: random(5, 7),
      distance: 0,
    };
    park(car, random(3, 18));
    follow(car, route.exit);
    road.cars.push(car);
  }
  const cars = [...roads.values()].flatMap((road) => road.cars);
  return {
    cars,
    update(seconds) {
      while (seconds > 0) {
        const dt = Math.min(seconds, 1 / 30);
        for (const car of cars) advance(car, dt);
        seconds -= dt;
      }
    },
  };
}
