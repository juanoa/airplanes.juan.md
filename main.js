import "@fontsource-variable/inter/index.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./style.css";
import * as T from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import {
  createIcons,
  Plane,
  List,
  CircleHelp,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Tags,
  Scan,
  X,
  ArrowRight,
} from "lucide";
import { aircraft } from "./aircraft";
import { apron } from "./apron";
import { buildFleet, layout, airline, count, liveries } from "./fleet";
import rawFlights from "./flights.json";

const $ = (s) => document.querySelector(s);
const flights = rawFlights.map((row) =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => [
      k,
      v
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;"),
    ]),
  ),
);
const fleet = buildFleet(flights);
const stands = layout(fleet);
$("#fleet").textContent = fleet.length + " aviones";
const bounds = new T.Vector3(
  135,
  0,
  Math.max(...stands.map((s) => Math.abs(s[1]))) + 15,
);
const canvas = $("#scene"),
  scene = new T.Scene();
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const sun = new T.DirectionalLight(0xfff4e3, 2.1);
sun.position.set(-175, 290, -130);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -220,
  right: 220,
  top: 220,
  bottom: -220,
  far: 670,
});
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.00015;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 3;
scene.add(sun, new T.HemisphereLight(0xe9f3ff, 0xd4cbbd, 1.52));
apron(scene, stands, renderer);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2400);
const controls = new MapControls(camera, canvas);
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = 1.13;
controls.enableDamping = true;
controls.dampingFactor = 0.15;
controls.minZoom = 1;
controls.maxZoom = 14;
const planes = [],
  markers = [];
const code = (f) =>
  (({
    GTS: "R2",
    IBE: "IB",
    RYR: "FR",
    VLG: "VY",
    AEA: "UX",
    TAP: "TP",
    VOE: "V7",
    CES: "MU",
    CSH: "FM",
    FPY: "OG",
    WMT: "W4",
  })[f.airline] || f.airline) + f.number;
const date = (f) =>
  new Date(f.date + "T12:00").toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const icon = () =>
  createIcons({
    icons: {
      Plane,
      List,
      CircleHelp,
      Minus,
      Plus,
      RotateCcw,
      RotateCw,
      Tags,
      Scan,
      X,
      ArrowRight,
    },
  });
const route = (f) => `${f.origin}<i data-lucide="arrow-right"></i>${f.dest}`;
const aside = $("aside");
function panel(html) {
  $("section").innerHTML = html;
  aside.hidden = false;
  aside.scrollTop = 0;
  icon();
}
function detail(f, back = showList) {
  const group = fleet.find((g) => g.rows.includes(f));
  const data = {
    Aerolínea: airline(f),
    Avión: f.aircraft || "Sin identificar",
    Matrícula: f.tail,
    Puerta: f.gate,
    Despegue: f.takeoff,
    Aterrizaje: f.landing,
  };
  panel(`<h2>${code(f)}</h2><h1>${route(f)}</h1>${date(f)}${f.planned ? " · Previsto" : ""}
  <dl>${Object.entries(data)
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
    .join("")}</dl>
  <small>${f.inferred ? "Modelo identificado por matrícula · " : ""}Horas locales · Flighty</small>
  ${group ? '<button class="back" id="related">Ver ' + count(group.rows.length) + " de este avión</button>" : ""}
  <button class="back" id="return">Volver a la lista</button>`);
  if (group) $("#related").onclick = () => openGroup(group, true);
  $("#return").onclick = () => back();
}
function renderRows(rows, group) {
  $("#rows").innerHTML =
    rows
      .map(
        (f) =>
          `<button class="row"><strong>${route(f)}</strong><span>${code(f)}</span><small>${date(f)}</small><small>${group ? f.tail || "Sin matrícula" : f.planned ? "Previsto" : f.aircraft || "Sin modelo"}</small></button>`,
      )
      .join("") || "Sin resultados";
  document.querySelectorAll(".row").forEach(
    (el, i) =>
      (el.onclick = () => {
        const scroll = aside.scrollTop,
          query = $("input")?.value;
        detail(rows[i], () => {
          if (group) openGroup(group);
          else showList(query);
          aside.scrollTop = scroll;
        });
      }),
  );
  icon();
}
function showList(query = "") {
  panel(
    '<h2>Mis vuelos</h2><input placeholder="Vuelo, matrícula, aerolínea o avión" aria-label="Buscar vuelos"><div id="rows"></div>',
  );
  const input = $("input");
  input.value = query;
  input.oninput = () =>
    renderRows(
      flights
        .filter((f) =>
          [...Object.values(f), code(f), airline(f)]
            .join(" ")
            .toLowerCase()
            .includes(input.value.trim().toLowerCase()),
        )
        .reverse(),
    );
  input.oninput();
}
function badge(g) {
  const [name, base, accent] = liveries[g.airline] || [
    g.airline,
    "#444",
    "#888",
  ];
  return `<em style="background:linear-gradient(145deg,${base} 56%,${accent} 57%)"></em>${name}`;
}
function openGroup(g, locate = false) {
  if (locate) focusGroup(g);
  panel(
    `<h2>${g.aircraft}</h2><div class="summary">${badge(g)} · ${count(g.rows.length)}</div><div id="rows"></div><button class="back">Ver todos los aviones</button>`,
  );
  renderRows(g.rows, g);
  $(".back").onclick = showFleet;
}
function showFleet() {
  panel(
    `<h2>${fleet.length} aviones</h2><button class="back" id="all">Vista de conjunto</button>${fleet.map((g) => `<button class="row group"><strong>${badge(g)}</strong><small>${count(g.rows.length)}</small><small>${g.aircraft}</small></button>`).join("")}`,
  );
  $("#all").onclick = () => {
    aside.hidden = true;
    overview();
  };
  document
    .querySelectorAll(".group")
    .forEach((el, i) => (el.onclick = () => openGroup(fleet[i], true)));
}
$("#fleet").onclick = showFleet;
$("#list").onclick = () => showList();
$("#help").onclick = () =>
  panel(
    `<h2>Explorar el hangar</h2><p>Arrastra para desplazarte. Gira con el botón derecho o con dos dedos. Usa la rueda o pellizca para acercarte.</p><p>Pulsa un avión o su etiqueta para ver todos los vuelos de ese modelo y aerolínea. En Mis vuelos puedes buscar el resto del historial.</p><small>Modelos A320, B737, A350 y B787 de <a href="https://github.com/amvlab/aircraft-models">amvlab</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Pintura y tren de aterrizaje adaptados. Representaciones aproximadas.</small>`,
  );
$("#close").onclick = () => (aside.hidden = true);
onkeydown = (e) => {
  if (e.key === "Escape") aside.hidden = true;
};
let dirty = true;
function view(x, z, azimuth, elevation, width) {
  controls.target.set(x, 0, z);
  camera.position
    .setFromSphericalCoords(900, elevation, azimuth)
    .add(controls.target);
  camera.zoom = T.MathUtils.clamp(
    (camera.right * 2) / width,
    1,
    controls.maxZoom,
  );
  camera.updateProjectionMatrix();
  controls.update();
  dirty = true;
}
function focusGroup(g) {
  const [x, z, scale] = stands[fleet.indexOf(g)];
  const width =
    Math.max(70, (innerWidth / innerHeight) * 59, innerWidth > 800 ? 107 : 70) *
    scale;
  const offset = innerWidth > 800 ? (width * 180) / innerWidth : 0;
  const shift =
    innerWidth <= 650 ? ((width * innerHeight) / innerWidth) * 0.22 : 0;
  view(
    x + offset * 0.9 + shift * 0.44,
    z - offset * 0.44 + shift * 0.9,
    0.45,
    0.76,
    width,
  );
}
function overview() {
  view(0, 0, 0, 0.49, camera.right * 2);
}
function reset() {
  const aspect = innerWidth / innerHeight;
  view(-23, 16, 0.31, 0.64, aspect < 0.9 ? 85 : Math.max(154, 118 * aspect));
}
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  const a = innerWidth / innerHeight,
    w = Math.max(310, (bounds.z * 2 + 78) * a);
  Object.assign(camera, {
    left: -w / 2,
    right: w / 2,
    top: w / 2 / a,
    bottom: -w / 2 / a,
  });
  controls.maxZoom = w / Math.max(36, 31 * a);
  reset();
}
window.onresize = resize;
resize();
$("#reset").onclick = reset;
$("#tags").onclick = (e) => {
  const b = e.currentTarget;
  $("#markers").hidden = !$("#markers").hidden;
  b.setAttribute("aria-pressed", String(!$("#markers").hidden));
};
for (const [id, d] of [
  ["plus", 1],
  ["minus", -1],
  ["left", 1],
  ["right", -1],
]) {
  $("#" + id).onclick = () => {
    dirty = true;
    if (id === "plus" || id === "minus") {
      camera.zoom = T.MathUtils.clamp(
        camera.zoom * 1.3 ** d,
        1,
        controls.maxZoom,
      );
      camera.updateProjectionMatrix();
    } else
      camera.position
        .sub(controls.target)
        .applyAxisAngle(new T.Vector3(0, 1, 0), (d * Math.PI) / 8)
        .add(controls.target);
    controls.update();
  };
}
const ray = new T.Raycaster();
function pick(e) {
  ray.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    camera,
  );
  return ray.intersectObjects(planes)[0]?.object.parent.userData.flight;
}
let start;
canvas.onpointerdown = (e) => (start = [e.clientX, e.clientY]);
canvas.onpointermove = (e) =>
  (canvas.style.cursor = e.buttons ? "grabbing" : pick(e) ? "pointer" : "grab");
canvas.onclick = (e) => {
  if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5)
    return;
  const f = pick(e);
  if (f) openGroup(f, e.clientX > innerWidth - 360 || innerWidth <= 650);
  else aside.hidden = true;
};
icon();
Promise.all(fleet.map(aircraft)).then((models) => {
  models.forEach((plane, i) => {
    const [x, z] = stands[i],
      f = fleet[i];
    plane.position.set(x, 0, z);
    plane.userData.flight = f;
    scene.add(plane);
    planes.push(plane);
    const el = document.createElement("button");
    el.className = "label";
    el.innerHTML = `<div>${badge(f)}<small>${f.aircraft}</small></div><span>${f.rows.length}</span>`;
    el.title = count(f.rows.length);
    el.onclick = () =>
      openGroup(
        f,
        innerWidth <= 650 ||
          el.getBoundingClientRect().right > innerWidth - 360,
      );
    $("#markers").append(el);
    markers.push(el);
  });
  icon();
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  render();
});

controls.addEventListener("change", () => (dirty = true));
function render() {
  requestAnimationFrame(render);
  controls.update();
  const old = controls.target.clone();
  controls.target.clamp(bounds.clone().negate(), bounds);
  camera.position.add(controls.target).sub(old);
  if (!dirty) return;
  dirty = false;
  renderer.render(scene, camera);
  const used = [];
  const pixels = (innerWidth * camera.zoom) / (2 * camera.right);
  markers.forEach((el, i) => {
    const p = planes[i].position
      .clone()
      .add(new T.Vector3(0, 5, 0))
      .project(camera);
    const x = ((1 + p.x) * innerWidth) / 2,
      y = ((1 - p.y) * innerHeight) / 2;
    el.hidden =
      pixels * stands[i][2] < 3.9 ||
      x < 70 ||
      x > innerWidth - 70 ||
      y < 103 ||
      y > innerHeight + 18 ||
      used.some(([a, b]) => Math.abs(a - x) < 197 && Math.abs(b - y) < 92);
    if (el.hidden) return;
    used.push([x, y]);
    el.style.left = (1 + p.x) * 50 + "%";
    el.style.top = (1 - p.y) * 50 + "%";
  });
}
