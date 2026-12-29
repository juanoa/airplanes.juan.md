import { standLights, vehicleLights } from "./lighting";
import { lane, roadCenter, roadEnd, traffic } from "./traffic.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function surface(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d");
}

function line(c, color, w, ...pts) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.stroke();
}

export function apron(scene, stands, renderer) {
  let seed = 21;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function texture(c, grain = false) {
    if (grain) {
      const { width, height } = c.canvas;
      const data = c.getImageData(0, 0, width, height);
      for (let i = 0; i < data.data.length; i += 4) {
        const n = (rand() + rand() - 1) * 21;
        for (let j = 0; j < 3; j++) data.data[i + j] += n;
      }
      c.putImageData(data, 0, 0);
    }
    const map = new T.CanvasTexture(c.canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return map;
  }

  const groundPlane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function slab(material, y, z, width, depth) {
    const mesh = new T.Mesh(groundPlane, material);
    mesh.position.set(0, y, z);
    mesh.scale.set(width, 1, depth);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  const concreteSpan = 96;
  const concrete = surface(1024, 1024);
  concrete.scale(1024 / concreteSpan, 1024 / concreteSpan);
  for (let x = 0; x < concreteSpan; x += 6)
    for (let z = 0; z < concreteSpan; z += 6) {
      const v = Math.floor(184 + rand() * 12);
      concrete.fillStyle = `rgb(${v},${v},${v - 3})`;
      concrete.fillRect(x, z, 6, 6);
      concrete.strokeStyle = "#ffffff60";
      concrete.lineWidth = 0.036;
      concrete.strokeRect(x + 0.06, z + 0.06, 5.88, 5.88);
    }
  for (let i = 0; i <= concreteSpan; i += 6) {
    line(concrete, "#59585580", 0.055, i, 0, i, concreteSpan);
    line(concrete, "#59585580", 0.055, 0, i, concreteSpan, i);
  }
  const pavement = texture(concrete, true);
  pavement.wrapS = pavement.wrapT = T.RepeatWrapping;
  const floor = slab(new T.MeshStandardMaterial({ map: pavement }), 0, 0, 1, 1);

  const white = "#fbfaf3",
    yellow = "#ffbd13",
    black = "#383939";
  const roadSpan = 24;
  const road = surface(256, 96);
  road.scale(256 / roadSpan, 96 / 8);
  road.translate(0, 4);
  road.fillStyle = "#777b7b";
  road.fillRect(0, -4, roadSpan, 8);
  for (const z of [-3.6, 3.6]) line(road, white, 0.16, 0, z, roadSpan, z);
  road.setLineDash([2, 2]);
  line(road, white, 0.13, 0, 0, roadSpan, 0);
  road.setLineDash([]);
  for (const d of [-1, 1]) {
    road.save();
    road.translate(roadSpan / 2, d * lane);
    road.scale(d, d);
    line(road, white, 0.21, -2, 0, 2, 0, 1, -0.65);
    line(road, white, 0.21, 2, 0, 1, 0.65);
    road.restore();
  }
  const asphalt = texture(road, true);
  asphalt.wrapS = T.RepeatWrapping;
  const roadMaterial = new T.MeshStandardMaterial({ map: asphalt });
  const taxiWidth = 0.8;
  const taxiLine = surface(1, 64);
  taxiLine.scale(1, 64 / taxiWidth);
  taxiLine.translate(0, taxiWidth / 2);
  line(taxiLine, black, 0.48, 0, 0, 1, 0);
  line(taxiLine, yellow, 0.29, 0, 0, 1, 0);
  const taxiMaterial = new T.MeshStandardMaterial({
    map: texture(taxiLine),
    transparent: true,
    depthWrite: false,
  });
  const strips = [];

  // Only the parking markings and contact shadows belong to the fleet layout.
  const c = surface(4096, 4096);
  const span = Math.max(
    384,
    ...stands.map(
      ([x, z, scale]) => 2 * (Math.max(Math.abs(x), Math.abs(z)) + 32 * scale),
    ),
  );
  c.scale(c.canvas.width / span, c.canvas.height / span);
  c.translate(span / 2, span / 2);
  function taxi(...pts) {
    line(c, black, 0.48, ...pts);
    line(c, yellow, 0.29, ...pts);
  }

  const rows = new Set();
  for (const [i, [x, z, scale]] of stands.entries()) {
    if (!rows.has(z)) {
      rows.add(z);
      slab(roadMaterial, 0.012, roadCenter(z, scale), roadEnd * 2, 8);
      strips.push(slab(taxiMaterial, 0.012, z + 29 * scale, 1, taxiWidth));
    }
    c.save();
    c.translate(x, z);
    c.scale(scale, scale);
    line(c, white, 0.22, -20, 17, -20, -22, 20, -22, 20, 17);
    line(c, "#c74b37", 0.18, -19.7, 17, -19.7, -21.7, 19.7, -21.7, 19.7, 17);
    for (let d of [-1, 1]) {
      c.save();
      c.scale(d, 1);
      line(c, white, 0.18, 4, 19, 10, 19, 10, 11, 19.8, 11);
      for (let k = 0; k < 8; k++) line(c, white, 0.13, 11 + k, 11, 10 + k, 12);
      c.restore();
    }
    taxi(0, -20, 0, 29);
    for (let y of [12, 14, 16]) taxi(-1.5, y, 1.5, y);
    c.fillStyle = black;
    c.fillRect(-2.2, 20, 4.4, 2.7);
    c.font = "bold 2.8px Arial";
    c.fillStyle = yellow;
    c.textAlign = "center";
    c.fillText(String(i + 1).padStart(2, "0"), 0, 22.35);
    c.restore();
  }
  // Soft occlusion beneath the belly and the main landing gear.
  for (const [x, z, size] of stands) {
    for (const [dx, dz, w, h, opacity] of [
      [0, 0, 6, 20, 0.24],
      [0, -1, 12, 5, 0.16],
      [-3, 0, 1.8, 1.4, 0.38],
      [3, 0, 1.8, 1.4, 0.38],
    ]) {
      c.save();
      c.translate(x + dx * size, z + dz * size);
      c.scale(w * size, h * size);
      const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, `rgba(18,23,36,${opacity})`);
      gradient.addColorStop(1, "rgba(18,23,36,0)");
      c.fillStyle = gradient;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
  }
  slab(
    new T.MeshStandardMaterial({
      map: texture(c),
      transparent: true,
      depthWrite: false,
    }),
    0.036,
    0,
    span,
    span,
  );
  let pieces = {};
  function part(g, color, x, y, z) {
    g.translate(x, y, z);
    (pieces[color] ??= []).push(g.index ? g.toNonIndexed() : g);
  }
  function box(color, x, y, z, w, h, d) {
    part(new T.BoxGeometry(w, h, d), color, x, y, z);
  }
  function cone(x, z) {
    box(black, x, 0.055, z, 0.56, 0.11, 0.56);
    part(new T.CylinderGeometry(0.045, 0.23, 0.74, 12), "#fc5405", x, 0.46, z);
    part(new T.CylinderGeometry(0.095, 0.136, 0.16, 12), white, x, 0.58, z);
  }
  function truck(x, z) {
    box(white, x, 0.66, z, 2, 0.8, 3.6);
    box("#283845", x, 1.45, z + 0.3, 1.82, 0.88, 1.8);
    box(white, x, 1.95, z + 0.3, 2, 0.16, 2);
    box(yellow, x, 2.14, z, 0.3, 0.25, 0.3);
    box(black, x, 0.38, z + 1.81, 2, 0.26, 0.15);
    for (let d of [-1, 1]) {
      box(white, x + d * 0.9, 1.46, z - 0.1, 0.12, 0.97, 0.15);
      box(yellow, x + d * 0.99, 0.88, z, 0.04, 0.16, 3.56);
      for (let a of [-1, 1])
        part(
          new T.CylinderGeometry(0.39, 0.39, 0.33, 12).rotateZ(Math.PI / 2),
          "#222428",
          x + d * 0.94,
          0.39,
          z + a * 1.13,
        );
    }
  }
  for (const [x, z, scale] of stands) {
    for (const d of [-1, 1]) {
      cone(x + 18.5 * d * scale, z - 4 * scale);
      cone(x + d * 2.7, z + 17 * scale);
      cone(x + d * 6 * scale, z + 5.6 * scale);
    }

    for (let j = 0; j < 3; j++) {
      box(
        black,
        x - 16 * scale,
        0.38,
        z + 13 * scale + j * 2.6,
        1.55,
        0.48,
        2.36,
      );
      box(
        j === 0 ? "#384f70" : "#eef0ed",
        x - 16 * scale,
        1.1,
        z + 13 * scale + j * 2.6,
        1.6,
        1.07,
        2.13,
      );
    }
  }
  const simulation = traffic(stands);
  const { group: nightLights, update: updateLights } = vehicleLights(simulation.cars);
  standLights(stands, part, nightLights);
  for (const [color, geos] of Object.entries(pieces)) {
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ color }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // The apron shadow map is baked once. Give the moving fleet its own
  // soft contact shadow and share one instance buffer per material.
  pieces = {};
  truck(0, 0);
  const shadow = surface(64, 64);
  const fade = shadow.createRadialGradient(32, 32, 10, 32, 32, 32);
  fade.addColorStop(0, "rgba(20,25,30,0.52)");
  fade.addColorStop(1, "rgba(20,25,30,0)");
  shadow.fillStyle = fade;
  shadow.fillRect(0, 0, 64, 64);
  const batches = [];
  function batch(geometry, material) {
    const mesh = new T.InstancedMesh(
      geometry,
      material,
      simulation.cars.length,
    );
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    batches.push(mesh);
    scene.add(mesh);
  }
  batch(
    new T.PlaneGeometry(4.2, 6).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: texture(shadow),
      transparent: true,
      depthWrite: false,
    }),
  );
  for (const [color, geos] of Object.entries(pieces))
    batch(mergeGeometries(geos), new T.MeshStandardMaterial({ color }));

  scene.add(nightLights);
  const poses = simulation.cars.map(() => new T.Matrix4());
  function updateTraffic(seconds) {
    simulation.update(seconds);
    simulation.cars.forEach(({ x, z, angle }, i) => {
      const pose = poses[i];
      pose.makeRotationY(angle).setPosition(x, 0.05, z);
      for (const mesh of batches) mesh.setMatrixAt(i, pose);
    });
    if (nightLights.visible) updateLights(seconds, poses);
    for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true;
  }
  updateTraffic(0);
  asphalt.repeat.x = (2 * roadEnd) / roadSpan;
  function resizeGround(radius) {
    // Keep an even number of tiles so resizing never shifts their world alignment.
    const width = Math.ceil(radius / concreteSpan) * concreteSpan * 2;
    floor.scale.set(width, 1, width);
    pavement.repeat.setScalar(width / concreteSpan);
    for (const strip of strips) strip.scale.x = width;
  }
  return { resizeGround, updateTraffic, nightLights, refreshLights: () => updateLights(0, poses) };
}
