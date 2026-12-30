import * as T from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { createIcons, ArrowRight } from "lucide";
import { aircraft } from "./aircraft";
import { lampPower, themeProgress, themeDuration } from "./lighting";
import { apron } from "./apron";
import { buildFleet, layout, airline, count } from "./fleet";
import { aircraftSpecs } from "./aircraft-specs";
import rawFlights from "./flights.json";
import aircraftPhotos from "./aircraft-photos.json";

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
const sky = new T.HemisphereLight();
scene.add(sun, sky);
const { resizeGround, updateTraffic, nightLights, refreshLights } = apron(scene, stands, renderer);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2400);
let orbitDistance = 900;
const controls = new MapControls(camera, canvas);
const interfaceSurfaces = ".label, header > *, nav, aside";
function preventInterfaceZoom(e) {
  if (e.type === "wheel" && !e.ctrlKey) return;
  const surface = e.target.closest?.(interfaceSurfaces);
  // Safari's gesture event can target the document instead of the hovered control.
  const underGesture =
    !surface && Number.isFinite(e.clientX) && Number.isFinite(e.clientY)
      ? document.elementFromPoint(e.clientX, e.clientY)?.closest(interfaceSurfaces)
      : null;
  if (surface || underGesture) e.preventDefault();
}
for (const type of ["wheel", "gesturestart", "gesturechange"]) {
  document.addEventListener(type, preventInterfaceZoom, { passive: false });
}
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = 1.38;
controls.enableDamping = true;
controls.dampingFactor = 0.15;
controls.minZoom = 1;
controls.maxZoom = 14;
const planes = [],
  markers = [];
const code = (f, separator = " ") =>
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
  })[f.airline] || f.airline) + separator + f.number;
const date = (f) =>
  new Date(f.date + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const icon = () => createIcons({ icons: { ArrowRight } });
const route = (f) => `${f.origin}<i data-lucide="arrow-right"></i>${f.dest}`;
const aside = $("aside");
const mobile = matchMedia("(width < 651px)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const stack = [];
function createSheet() {
  const sheet = $("#sheet-template").content.firstElementChild.cloneNode(true);
  sheet.querySelector(".sheet-close").onclick = closePanel;
  aside.append(sheet);
  return sheet;
}
let section = createSheet();
let selectedGroup = null;

function clearPanelTrigger() {
  $('header button[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
}
function clearStack() {
  for (const entry of stack) entry.section.remove();
  stack.length = 0;
}
mobile.addEventListener("change", () => {
  if (stack.length) clearPanelTrigger();
  clearStack();
  section.getAnimations().forEach((animation) => animation.cancel());
});
function positionStack() {
  stack.forEach((entry, i) => {
    entry.section.style.setProperty("--depth", Math.min(stack.length - i, 2));
  });
}
function slideSheet(sheet, closing = false) {
  if (reducedMotion.matches) return;
  return sheet.animate(
    [{ transform: "translateY(105%)" }, { transform: "translateY(0)" }],
    {
      duration: closing ? 210 : 320,
      direction: closing ? "reverse" : "normal",
      easing: closing ? "cubic-bezier(.64, 0, .78, 0)" : "cubic-bezier(.22, 1, .36, 1)",
    },
  );
}
function closePanel(event) {
  if (aside.inert) return;
  if (mobile.matches && event.currentTarget !== section.querySelector(".sheet-close")) return;
  if (stack.length) {
    const leaving = section;
    leaving.inert = true;
    leaving.classList.add("leaving");
    const animation = slideSheet(leaving, true);
    if (animation) animation.onfinish = animation.oncancel = () => leaving.remove();
    else leaving.remove();

    const previous = stack.pop();
    section = previous.section;
    section.inert = false;
    section.style.removeProperty("--depth");
    positionStack();
    selectedGroup = previous.selection;
    frameSheet();
    updateMarkers();
    previous.focus?.focus({ preventScroll: true });
    return;
  }
  clearPanelTrigger();
  aside.classList.toggle("animate", event.detail > 0);
  aside.inert = true;
  selectedGroup = null;
  frameSheet();
  updateMarkers();
}
function panel(html, selection = null, nested = false) {
  if (mobile.matches && nested && !aside.inert) {
    stack.push({
      section,
      selection: selectedGroup,
      focus: document.activeElement,
    });
    section.inert = true;
    positionStack();
    section = createSheet();
  } else {
    clearStack();
    clearPanelTrigger();
  }
  selectedGroup = selection;
  updateMarkers();
  const content = section.querySelector(".sheet-content");
  content.innerHTML = html;
  aside.inert = false;
  aside.scrollTop = content.scrollTop = 0;
  icon();
  // Measure after the caller has added the photo and flight rows.
  queueMicrotask(frameSheet);
  if (mobile.matches && nested) {
    slideSheet(section);
    section.querySelector(".sheet-close").focus({ preventScroll: true });
  }
}
function detail(f, back = showList) {
  const group = fleet.find((g) => g.rows.includes(f));
  const data = {
    Airline: airline(f),
    Aircraft: f.aircraft || "Unknown",
    Registration: f.tail,
    Gate: f.gate,
    Takeoff: f.takeoff,
    Landing: f.landing,
  };
  panel(
    `<h2>${code(f)}</h2><h1 class="flex items-center justify-between text-[36px] font-bold">${route(f)}</h1>${date(f)}
  <canvas class="route-map pointer-events-none mt-3 h-auto w-full rounded-[10px] bg-tint" width="640" height="300" role="img" aria-label="Route map from ${f.origin} to ${f.dest}"></canvas>
  <dl class="my-[1em] [&>div]:flex [&>div]:justify-between [&>div]:border-t [&>div]:border-divider [&>div]:py-2.5 [&_dt]:text-muted [&_dd]:font-semibold">${Object.entries(data)
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
    .join("")}</dl>
  ${f.inferred ? "<small>Model identified by registration</small>" : ""}
  ${group ? '<button class="back mt-[15px] h-[46px] w-full cursor-pointer rounded-[10px] bg-tint p-3 text-accent" data-related>View ' + count(group.rows.length) + " for this aircraft</button>" : ""}
  <button class="back mt-[15px] h-[46px] w-full cursor-pointer rounded-[10px] border border-outline bg-surface p-3 [&:hover]:bg-hover" data-return>Back to list</button>`,
    selectedGroup,
    true,
  );
  const map = section.querySelector(".route-map");
  import("./route-map.js")
    .then(({ drawRouteMap }) => {
      if (!map.isConnected) return;
      const draw = () => drawRouteMap(map, f.origin, f.dest, darkMode.checked);
      map.addEventListener("themechange", draw);
      draw();
    })
    .catch(() => map.remove());
  if (group) {
    const related = section.querySelector("[data-related]");
    related.onclick = () => openGroup(group, true, null, true);
    if (stack.at(-1)?.selection === group) related.classList.add("mobile-hidden");
  }
  section.querySelector("[data-return]").onclick = () => back();
}
function renderRows(rows, group) {
  section.querySelector(".rows").innerHTML =
    rows
      .map(
        (f) =>
          `<button class="row grid w-full cursor-pointer bg-surface grid-cols-[1fr_auto] items-center border-t border-divider px-2 py-2.5 text-right font-semibold [line-height:normal] [&:hover]:bg-hover gap-[9px]"><strong class="flex items-center gap-[5px] font-mono text-[13px] font-medium [&_svg]:w-[15px] [&_svg]:text-muted">${route(f)}</strong><span class="justify-self-end">${code(f)}</span><small class="text-left">${date(f)}</small><small>${group ? f.tail || "No registration" : f.aircraft || "Unknown aircraft"}</small></button>`,
      )
      .join("") || "No results";
  section.querySelectorAll(".row").forEach(
    (el, i) =>
      (el.onclick = () => {
        const scroll = aside.scrollTop,
          query = section.querySelector("input")?.value;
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
    '<h2>Flights</h2><input class="mb-[15px] w-full rounded-[10px] border border-outline bg-surface p-3 placeholder:text-muted" placeholder="Flight, registration, airline or aircraft" aria-label="Search flights"><div class="rows"></div>',
  );
  const input = section.querySelector("input");
  input.value = query;
  input.oninput = () =>
    renderRows(
      flights
        .filter((f) =>
          [...Object.values(f), code(f), code(f, ""), airline(f)]
            .join(" ")
            .toLowerCase()
            .includes(input.value.trim().toLowerCase()),
        )
        .reverse(),
    );
  input.oninput();
}
function badge(g) {
  return `<img class="mark dark:rounded-sm dark:bg-white dark:p-px row-span-2 size-[21px] object-contain" alt="" src="/marks/${g.airline}.png">${airline(g)}`;
}
const formatRange = new Intl.NumberFormat("en-GB");
function renderAircraftSpecs(model) {
  const specs = aircraftSpecs.get(model);
  if (!specs) return "";

  const fields = [
    ["Length", `${specs.length.toFixed(1)} m`],
    ["Typical seats", specs.seats],
    ["Advertised range", `${formatRange.format(specs.range)} km`],
    ["Entry into service", specs.debut],
  ];
  return `<dl class="aircraft-specs mb-4 grid grid-cols-2 gap-x-3 gap-y-2 rounded-[10px] border border-divider px-3 py-2.5">
    ${fields.map(([label, value]) => `<div>
      <dt class="text-[11px] leading-tight text-muted">${label}</dt>
      <dd class="font-mono text-[13px] font-medium tabular-nums">${value}</dd>
    </div>`).join("")}
  </dl>`;
}
function addAircraftPhoto(g) {
  const photo = aircraftPhotos[`${g.airline}|${g.aircraft}`];
  if (!photo) return;

  const title = section.querySelector("h2");
  const figure = document.createElement("figure");
  figure.className = "aircraft-photo mb-3";
  figure.innerHTML = `
    <div class="aircraft-photo-cover relative -mx-6 -mt-6 aspect-video overflow-hidden rounded-t-[15px] bg-divider [&_h2]:absolute [&_h2]:inset-x-0 [&_h2]:bottom-0 [&_h2]:mb-0! [&_h2]:bg-linear-to-b [&_h2]:from-transparent [&_h2]:to-black [&_h2]:px-6 [&_h2]:pt-7 [&_h2]:pb-2.5 [&_h2]:leading-tight [&_h2]:text-white"><img class="size-full object-cover"></div>
    <figcaption class="aircraft-photo-credit mt-1 text-[11px] text-muted"><a></a> · <a></a></figcaption>`;

  const [credit, license] = figure.querySelectorAll("a");
  credit.href = photo.source;
  credit.textContent = photo.author;
  license.href = photo.licenseUrl;
  license.textContent = photo.license;

  title.replaceWith(figure);
  figure.firstElementChild.append(title);
  const image = figure.querySelector("img");
  image.alt = `${airline(g)} ${g.aircraft}`;
  image.addEventListener("error", () => figure.replaceWith(title), { once: true });
  image.src = `/aircraft-photos/${photo.file}`;
}
function openGroup(g, locate = false, event, nested = false) {
  if (aside.inert) {
    aside.style.removeProperty("--trigger-x");
    aside.classList.toggle("animate", event?.detail > 0);
  }
  panel(
    `<h2>${g.aircraft}</h2><div class="summary mb-4 flex items-center gap-2">${badge(g)} · ${count(g.rows.length)}</div>${renderAircraftSpecs(g.aircraft)}<div class="rows"></div><button class="back mt-[15px] h-[46px] w-full cursor-pointer rounded-[10px] border border-outline bg-surface p-3 [&:hover]:bg-hover">View all aircraft</button>`,
    g,
    nested,
  );
  addAircraftPhoto(g);
  renderRows(g.rows, g);
  if (locate) focusGroup(g);
  const all = section.querySelector(".back");
  all.onclick = () => showFleet(true);
  if (stack.some((entry) => entry.section.querySelector(".group")))
    all.classList.add("mobile-hidden");
}
function showFleet(nested = false) {
  panel(
    `<h2>${fleet.length} ${fleet.length === 1 ? "airplane" : "airplanes"}</h2>${fleet.map((g) => `<button class="row group grid w-full cursor-pointer bg-surface grid-cols-[1fr_auto] items-center border-t border-divider px-2 py-2.5 text-right font-semibold [line-height:normal] [&:hover]:bg-hover gap-0.5"><strong class="flex items-center gap-[5px] font-semibold">${badge(g)}</strong><small>${count(g.rows.length)}</small><small class="col-span-full pl-[25px] text-left">${g.aircraft}</small></button>`).join("")}`,
    null,
    nested,
  );
  section
    .querySelectorAll(".group")
    .forEach((el, i) => (el.onclick = () => openGroup(fleet[i], true, null, true)));
}
function showHelp() {
  panel(
    `<h2>Explore the Hangar</h2><p>Drag to pan. Right-drag or drag with two fingers to rotate. Scroll or pinch to zoom.</p><p>Select an aircraft or its label to see flights for that model and airline. Open Flights to search your full flight history.</p><small>Models and textures from <a class="text-[#0000ee] visited:text-[#551a8b] dark:text-accent dark:visited:text-purple-300" href="https://gitlab.com/flightgear/fgdata/-/tree/next/AI/Aircraft">FlightGear</a> · <a class="text-[#0000ee] visited:text-[#551a8b] dark:text-accent dark:visited:text-purple-300" href="/flightgear/LICENSE.md">GPL v2</a>. Logos from <a class="text-[#0000ee] visited:text-[#551a8b] dark:text-accent dark:visited:text-purple-300" href="https://github.com/Jxck-S/airline-logos">Airline Logos</a>. Some aircraft variants and liveries have been adapted.</small>`,
  );
}
for (const [button, show] of [
  [$("#fleet"), showFleet],
  [$("#list"), showList],
  [$("#help"), showHelp],
]) {
  button.onclick = (event) => {
    if (button.getAttribute("aria-expanded") === "true") return closePanel(event);
    if (aside.inert) {
      const trigger = button.getBoundingClientRect();
      const center = trigger.left + trigger.width / 2;
      aside.style.setProperty("--trigger-x", center - aside.offsetLeft + "px");
      aside.classList.toggle("animate", event.detail > 0);
    }
    show();
    button.setAttribute("aria-expanded", "true");
  };
}
let dirty = true;
let transition = null;
function cancelTransition() {
  transition = null;
  canvas.removeAttribute("data-moving");
}
controls.addEventListener("start", cancelTransition);

function view(x, z, azimuth, elevation, width, animate = false) {
  const target = new T.Vector3(x, 0, z).clamp(bounds.clone().negate(), bounds);
  const zoom = T.MathUtils.clamp(
    (camera.right * 2) / width,
    1,
    controls.maxZoom,
  );
  const duration = animate
    ? 540 + Math.min(300, controls.target.distanceTo(target) * 2)
    : 0;
  moveCameraTo(target, azimuth, elevation, zoom, { duration });
}

function moveCameraTo(
  target,
  azimuth,
  elevation,
  zoom,
  { duration, fromButtons = false },
) {
  cancelTransition();
  if (duration && !reducedMotion.matches) {
    const from = controls.target.clone();
    const angle = controls.getAzimuthalAngle();
    // Take the shortest path even when the orbit crosses ±π.
    const delta = azimuth - angle;
    transition = {
      start: performance.now(),
      duration,
      fromButtons,
      from,
      target,
      angle,
      turn: Math.atan2(Math.sin(delta), Math.cos(delta)),
      polar: controls.getPolarAngle(),
      elevation,
      initialZoom: camera.zoom,
      zoom,
    };
    canvas.dataset.moving = "true";
    // Clear residual damping from a previous drag before the next frame.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    return;
  }
  controls.target.copy(target);
  setCamera(azimuth, elevation, zoom);
  controls.update();
}
function setCamera(azimuth, elevation, zoom) {
  camera.position
    .setFromSphericalCoords(orbitDistance, elevation, azimuth)
    .add(controls.target);
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
  dirty = true;
}
function advanceTransition(now) {
  const t = transition;
  const progress = reducedMotion.matches
    ? 1
    : T.MathUtils.clamp((now - t.start) / t.duration, 0, 1);
  const eased = T.MathUtils.smoothstep(progress, 0, 1);
  controls.target.lerpVectors(t.from, t.target, eased);
  setCamera(
    t.angle + t.turn * eased,
    T.MathUtils.lerp(t.polar, t.elevation, eased),
    t.initialZoom * (t.zoom / t.initialZoom) ** eased,
  );
  if (progress === 1) cancelTransition();
}
// Shift the projection, not the orbit target, so edge stands stay centered.
let framing = null;
const header = $("header");
function visibleFrame() {
  const top = header.getBoundingClientRect().bottom;
  const bottom = innerHeight - aside.offsetHeight - Math.min(stack.length, 2) * 10;
  return { center: (top + bottom) / 2, height: Math.max(1, bottom - top) };
}
function frameSheet() {
  let offset = 0;
  if (mobile.matches && selectedGroup) {
    const { center, height } = visibleFrame();
    // Aim above the wheels, near the fuselage.
    offset = innerHeight / 2 - center - 5 * innerWidth / mobileFocusWidth(height);
  }
  const from = camera.view?.enabled ? camera.view.offsetY : 0;
  if (offset === (framing?.offset ?? from)) return;
  framing = { from, offset, start: performance.now() };
  if (reducedMotion.matches) advanceFraming(framing.start);
}
function advanceFraming(now) {
  const { from, offset, start } = framing;
  const t = reducedMotion.matches
    ? 1
    : T.MathUtils.smoothstep(now - start, 0, 320);
  const y = T.MathUtils.lerp(from, offset, t);
  if (y) camera.setViewOffset(innerWidth, innerHeight, 0, y, innerWidth, innerHeight);
  else camera.clearViewOffset();
  if (t === 1) framing = null;
  dirty = true;
}
new ResizeObserver(frameSheet).observe(aside);
function mobileFocusWidth(height) {
  return Math.max(55, 26 * innerWidth / height);
}
function focusGroup(g, animate = true) {
  const [x, z, scale] = stands[fleet.indexOf(g)];
  if (mobile.matches) {
    const width = mobileFocusWidth(visibleFrame().height) * scale;
    view(x, z, 1.12, 1.24, width, animate);
    return;
  }
  const width = Math.max(
    55,
    (innerWidth / innerHeight) * 38,
    (49 * innerWidth) / (innerWidth - 370),
  ) * scale;
  const offset = (width * 180) / innerWidth;
  view(x + offset * 0.44, z - offset * 0.9, 1.12, 1.24, width, animate);
}
function overview() {
  view(0, 0, 0, 0.49, camera.right * 2, true);
}
function reset(animate = false) {
  const aspect = innerWidth / innerHeight;
  const width = aspect < 0.9 ? 85 : Math.max(154, 118 * aspect);
  view(-23, 16, 0.31, 0.64, width, animate);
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
  // At maximum tilt and minimum zoom, the ground spans beyond the frustum height.
  const maxTilt = controls.maxPolarAngle;
  const depth = camera.top * Math.tan(maxTilt);
  orbitDistance = Math.max(900, depth + 100);
  camera.far = Math.max(2400, orbitDistance + depth + 100);
  resizeGround(
    bounds.length() + Math.hypot(camera.right, camera.top / Math.cos(maxTilt)),
  );
  controls.maxZoom = w / Math.max(24, 19 * a);
  if (mobile.matches && selectedGroup) focusGroup(selectedGroup, false);
  else reset();
  frameSheet();
}
window.onresize = resize;
resize();
const settings = $("#settings");
const cameraSettings = $("#camera-settings");
const tags = $("#tags");
const darkMode = $("#dark-mode");
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
// One reversible timeline: daylight at 0 ms, full night at 150 ms.
const root = document.documentElement;
const lightingColors = [
  [sun.color, new T.Color(0xfff4e3), new T.Color(0xb5ceff)],
  [sky.color, new T.Color(0xe9f3ff), new T.Color(0x9ab5eb)],
  [sky.groundColor, new T.Color(0xd4cbbd), new T.Color(0x8089aa)],
];
let themeTime = systemTheme.matches ? themeDuration : 0;
let themeFade = null;

function applyLighting(time) {
  themeTime = time;
  const t = themeProgress(time);
  for (const [color, day, night] of lightingColors)
    color.lerpColors(day, night, t);
  sun.intensity = T.MathUtils.lerp(2.1, 0.44, t);
  sky.intensity = T.MathUtils.lerp(1.52, 0.86, t);
  lampPower.value = t;
  const visible = time > 0;
  if (visible !== nightLights.visible) {
    nightLights.visible = visible;
    if (visible) refreshLights();
    for (const plane of planes) plane.userData.navLights.visible = visible;
  }
}

function advanceTheme(now) {
  const { start, from, to } = themeFade;
  const elapsed = Math.max(0, now - start);
  if (reducedMotion.matches || elapsed >= Math.abs(to - from)) {
    applyLighting(to);
    themeFade = null;
    root.classList.remove("theme-changing");
  } else {
    applyLighting(from + Math.sign(to - from) * elapsed);
  }
}

// The override lasts only for this visit. A reload follows the OS again.
function setNight(night) {
  darkMode.checked = night;
  const start = performance.now();
  if (themeFade) advanceTheme(start);
  const to = night ? themeDuration : 0;
  themeFade = { start, from: themeTime, to };
  advanceTheme(start);
  root.classList.toggle("theme-changing", !!themeFade);
  root.classList.toggle("dark", night);
  aside.querySelectorAll(".route-map").forEach((map) => map.dispatchEvent(new Event("themechange")));
  dirty = true;
}
const followSystem = () => setNight(systemTheme.matches);
systemTheme.addEventListener("change", followSystem);
darkMode.onchange = () => {
  systemTheme.removeEventListener("change", followSystem);
  setNight(darkMode.checked);
};
followSystem();
function setSettingsOpen(open, event) {
  cameraSettings.classList.toggle("animate", event.detail > 0);
  cameraSettings.inert = !open;
  settings.setAttribute("aria-expanded", String(open));
}
settings.onclick = (e) => setSettingsOpen(cameraSettings.inert, e);
function updateLabelVisibility() {
  $("#markers").hidden = !tags.checked;
}
tags.addEventListener("change", updateLabelVisibility);
updateLabelVisibility();
document.addEventListener("click", (e) => {
  if (
    !cameraSettings.inert &&
    !settings.contains(e.target) &&
    !cameraSettings.contains(e.target)
  )
    setSettingsOpen(false, e);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (cameraSettings.inert) closePanel(e);
  else {
    setSettingsOpen(false, e);
    settings.focus();
  }
});
$("#reset").onclick = (e) => {
  reset(true);
  setSettingsOpen(false, e);
  settings.focus();
};
$("#overview").onclick = (e) => {
  closePanel(e);
  overview();
  setSettingsOpen(false, e);
  settings.focus();
};
for (const [id, d] of [
  ["plus", 1],
  ["minus", -1],
  ["left", 1],
  ["right", -1],
]) {
  $("#" + id).onclick = () => {
    const pending = transition?.fromButtons ? transition : null;
    const angle = pending
      ? pending.angle + pending.turn
      : controls.getAzimuthalAngle();
    const zoom = pending?.zoom ?? camera.zoom;
    const zoomButton = id === "plus" || id === "minus";
    const nextZoom = T.MathUtils.clamp(
      zoomButton ? zoom * 1.3 ** d : zoom,
      controls.minZoom,
      controls.maxZoom,
    );
    if (zoomButton && nextZoom === zoom) return;
    moveCameraTo(
      controls.target.clone(),
      zoomButton ? angle : angle + (d * Math.PI) / 8,
      controls.getPolarAngle(),
      nextZoom,
      { duration: 240, fromButtons: true },
    );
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
  if (f) openGroup(f, true, e);
  else closePanel(e);
};
Promise.all(fleet.map((g, i) => aircraft(g, stands[i][2]))).then((models) => {
  models.forEach((plane, i) => {
    const [x, z] = stands[i],
      f = fleet[i];
    plane.position.set(x, 0, z);
    plane.userData.flight = f;
    plane.userData.navLights.visible = nightLights.visible;
    scene.add(plane);
    planes.push(plane);
    const el = document.createElement("button");
    el.className = `label absolute flex h-[51px] touch-pan-y cursor-pointer items-center gap-3 rounded-[11px] bg-surface px-2.5 font-semibold tracking-[-0.3px] whitespace-nowrap shadow-panel select-none [&:hover]:bg-hover
      transform-[translate(-50%,calc(-100%-25px))] max-[651px]:origin-top-left max-[651px]:scale-88
      before:absolute before:top-full before:left-1/2 before:h-[25px] before:w-0.5 before:-translate-x-1/2 before:bg-surface before:shadow-[0_1px_3px_#0002]
      after:absolute after:top-full after:left-1/2 after:mt-5 after:box-content after:size-2 after:-translate-x-1/2 after:rounded-full after:border-2 after:border-surface after:bg-[#2465ee] after:shadow-[0_1px_3px_#0002]`;
    el.innerHTML = `<div class="grid grid-cols-[22px_auto] items-center gap-x-1.5 gap-y-0.5 text-left">${badge(f)}<small class="text-[11px] font-medium tracking-normal text-muted">${f.aircraft}</small></div><span class="rounded-[7px] bg-tint px-1.5 py-1 font-mono text-[13px] font-medium text-accent">${f.rows.length}</span>`;
    el.title = count(f.rows.length);
    el.onclick = (e) => openGroup(f, true, e);
    $("#markers").append(el);
    markers.push(el);
  });
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  render();
});

controls.addEventListener("change", () => (dirty = true));
let lastTrafficFrame = 0;
function render(now = performance.now()) {
  requestAnimationFrame(render);
  if (transition) advanceTransition(now);
  if (framing) advanceFraming(now);
  controls.update();
  const old = controls.target.clone();
  controls.target.clamp(bounds.clone().negate(), bounds);
  camera.position.add(controls.target).sub(old);
  const elapsed = now - lastTrafficFrame;
  const moving = !reducedMotion.matches && elapsed >= 1000 / 60 - 0.5;
  if (moving) {
    updateTraffic(Math.min(elapsed / 1000, 0.25));
    lastTrafficFrame = now;
  }
  if (!dirty && !moving && !themeFade) return;
  if (themeFade) advanceTheme(now);
  renderer.render(scene, camera);
  if (dirty) updateMarkers();
  dirty = false;
}
function updateMarkers() {
  const used = [];
  const pixels = (innerWidth * camera.zoom) / (2 * camera.right);
  markers.forEach((el, i) => {
    if (selectedGroup && fleet[i] !== selectedGroup) {
      el.hidden = true;
      return;
    }
    const p = planes[i].position
      .clone()
      .add(new T.Vector3(0, 5, 0))
      .project(camera);
    const x = ((1 + p.x) * innerWidth) / 2,
      y = ((1 - p.y) * innerHeight) / 2;
    el.hidden =
      pixels * stands[i][2] < 3.9 ||
      pixels * stands[i][2] > 11 ||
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
