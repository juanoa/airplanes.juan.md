import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function apron(scene, stands, renderer) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 4096;
  const c = canvas.getContext("2d");
  const span = Math.max(384, ...stands.map(([, z]) => Math.abs(z) * 2 + 142));
  c.scale(4096 / span, 4096 / span);
  c.translate(span / 2, span / 2);
  let seed = 21;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let x = -span / 2; x < span / 2; x += 6)
    for (let y = -span / 2; y < span / 2; y += 6) {
      let v = Math.floor(184 + rand() * 12);
      c.fillStyle = "rgb(" + v + "," + v + "," + (v - 3) + ")";
      c.fillRect(x, y, 6, 6);
      c.strokeStyle = "#59585580";
      c.lineWidth = 0.055;
      c.strokeRect(x, y, 6, 6);
      c.strokeStyle = "#ffffff60";
      c.lineWidth = 0.036;
      c.strokeRect(x + 0.06, y + 0.06, 5.88, 5.88);
    }
  const white = "#fbfaf3",
    yellow = "#ffbd13",
    black = "#383939";
  function line(color, w, ...pts) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
  }
  function taxi(...pts) {
    line(black, 0.48, ...pts);
    line(yellow, 0.29, ...pts);
  }
  function road() {
    c.fillStyle = "#777b7b";
    c.fillRect(-span / 2, -4, span, 8);
    for (let i of [-3.6, 3.6]) line(white, 0.16, -span / 2, i, span / 2, i);
    c.setLineDash([2, 2]);
    line(white, 0.13, -span / 2, 0, span / 2, 0);
    c.setLineDash([]);
    for (let x = -span / 2; x < span / 2; x += 24)
      for (let d of [-1, 1]) {
        c.save();
        c.translate(x, d * 1.8);
        c.scale(d, d);
        line(white, 0.21, -2, 0, 2, 0, 1, -0.65);
        line(white, 0.21, 2, 0, 1, 0.65);
        c.restore();
      }
  }
  const rows = new Set();
  for (const [i, [x, z, scale]] of stands.entries()) {
    if (!rows.has(z)) {
      rows.add(z);
      c.save();
      c.translate(0, z - 26.5 * scale);
      road();
      c.restore();
      taxi(-span / 2, z + 29 * scale, span / 2, z + 29 * scale);
    }
    c.save();
    c.translate(x, z);
    c.scale(scale, scale);
    line(white, 0.22, -20, 17, -20, -22, 20, -22, 20, 17);
    line("#c74b37", 0.18, -19.7, 17, -19.7, -21.7, 19.7, -21.7, 19.7, 17);
    for (let d of [-1, 1]) {
      c.save();
      c.scale(d, 1);
      line(white, 0.18, 4, 19, 10, 19, 10, 11, 19.8, 11);
      for (let k = 0; k < 8; k++) line(white, 0.13, 11 + k, 11, 10 + k, 12);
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
  const data = c.getImageData(0, 0, 4096, 4096);
  for (let i = 0; i < data.data.length; i += 4) {
    let n = (rand() + rand() - 1) * 21;
    for (let j = 0; j < 3; j++) data.data[i + j] += n;
  }
  c.putImageData(data, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  map.repeat.setScalar(3000 / span);
  map.offset.setScalar((1 - map.repeat.x) / 2);
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  const floor = new T.Mesh(
    new T.PlaneGeometry(3000, 3000),
    new T.MeshStandardMaterial({ map }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const pieces = {};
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
    truck(x - 13 * scale, z + 15 * scale);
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
  for (const z of rows)
    truck(-39, z - 26.5 * stands.find((s) => s[1] === z)[2]);
  for (const [color, geos] of Object.entries(pieces)) {
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ color }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
