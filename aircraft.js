import { aircraftLights } from "./lighting";
import * as T from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

// Stock FlightGear AI assets are flat AC3D files. Keep the original texture
// coordinates per face corner, including the seams on the two fuselage sides.
function readAC(source, neo) {
  const positions = [],
    uv = [];
  for (const obj of source.split("OBJECT poly").slice(1)) {
    const lines = obj.trim().split(/\r?\n/);
    let loc = [0, 0, 0],
      verts = [];
    const numbers = (line) => line.trim().split(/\s+/).map(Number);
    for (let i = 0; i < lines.length; i++) {
      const [key, value] = lines[i].split(" ");
      if (key === "loc") loc = numbers(lines[i].slice(4));
      if (key === "numvert") {
        for (let n = 0; n < Number(value); n++) {
          const [a, b, c] = numbers(lines[++i]);
          verts.push([c + loc[2], b + loc[1], -a - loc[0]]);
        }
      }
      if (key === "refs") {
        const face = [];
        for (let n = 0; n < Number(value); n++) face.push(numbers(lines[++i]));
        for (let n = 2; n < face.length; n++) {
          for (const [index, u, v] of [face[0], face[n - 1], face[n]]) {
            let [x, y, z] = verts[index];
            if (neo) {
              // Enlarge the nacelles around their axes and sweep the tip fences up.
              if (
                Math.abs(x) > 4.65 &&
                Math.abs(x) < 6.85 &&
                z > 1.7 &&
                y < 2.96
              ) {
                x = Math.sign(x) * (5.745 + (Math.abs(x) - 5.745) * 1.17);
                y = 1.86 + (y - 1.82) * 1.17;
              }
              if (Math.abs(x) > 16.89 && y > 4.55) {
                const lift = (y - 4.55) * 5;
                y += lift;
                x += Math.sign(x) * lift * 0.47;
                z -= lift * 0.53;
              }
            }
            positions.push(x, y, z);
            uv.push(u, v);
          }
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeBoundingBox();
  const center = geo.boundingBox.getCenter(new T.Vector3());
  geo.translate(-center.x, -geo.boundingBox.min.y, -center.z);
  return toCreasedNormals(geo, Math.PI / 3);
}
const geometries = new Map(),
  textures = new Map();
function loadTexture(path) {
  if (!textures.has(path))
    textures.set(
      path,
      new T.TextureLoader().loadAsync(path).then((tex) => {
        tex.colorSpace = T.SRGBColorSpace;
        tex.anisotropy = 8;
        return tex;
      }),
    );
  return textures.get(path);
}
const types = {
  "Airbus A319": "A319",
  "Airbus A320": "A320",
  "Airbus A320neo": "A320",
  "Airbus A321": "A321",
  "Airbus A321neo": "A321",
  "Airbus A350-900": "A350",
  "Boeing 737-800": "738",
  "Boeing 787-9": "787",
  "Airbus A330-900neo": "339",
  "Embraer RJ145": "ERJ145",
  "Bombardier CRJ1000": "CR9",
};
const liveries = {
  IBE: "Iberia",
  VLG: "Vueling",
  TAP: "TAP",
  RYR: "Ryanair",
  AEA: "AirEuropa",
  WMT: "Wizz",
};
export function assetInfo(g) {
  const type = types[g.aircraft];
  const paint = type === "CR9" ? "IberiaRegional" : liveries[g.airline];
  return {
    type,
    paint,
    adapted:
      !paint ||
      (g.aircraft.endsWith("neo") && type !== "339") ||
      type === "CR9",
  };
}

// Markings projected onto both sides of the aircraft.
// Values are in metres relative to the centre of each FlightGear mesh.
const decals = {
  787: [14, 7.12, 12.8, 1.74, -26, 12.5, 8, 7],
  738: [8, 4.76, 8.4, 1.04, -16.3, 9.3, 5.9, 5.3],
  A350: [14, 7.57, 15, 2.38, -27.1, 12.25, 5.35, 5.35],
  ERJ145: [5.69, 2.79, 7.54, 1.12, -12.48, 5.21, 1.83, 0.54],
  A320: [5.8, 4.5, 12, 2.54, -14.9, 8.72, 2.94, 1.0],
};
async function decorate(mat, type, id) {
  const transair = id === "GTS";
  const [title, mark, volotea, registration] = await Promise.all([
    loadTexture(transair ? "/marks/GTS-title.svg" : "/marks/" + id + "-full.png"),
    loadTexture("/marks/" + (id === "FPY" || transair ? id + "-full" : id) + ".png"),
    id === "VOE" ? loadTexture("/flightgear/A319-Volotea.png") : null,
    transair ? loadTexture("/marks/GTS-registration.svg") : null,
  ]);
  const [x, y, w, h, tx, ty, tw, th] =
    id === "VOE" ? [9, 5.34, 8, 1.08, -14, 8, 4, 3] : decals[type];
  mat.customProgramCacheKey = () => id + type;
  mat.onBeforeCompile = (s) => {
    if (registration) s.uniforms.registrationMap = { value: registration };
    if (volotea) s.uniforms.patternMap = { value: volotea };
    s.uniforms.wordmark = { value: title };
    s.uniforms.tailMark = { value: mark };
    s.vertexShader =
      "varying vec3 pos;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npos=position;",
      );
    s.fragmentShader =
      `varying vec3 pos;
  uniform sampler2D wordmark,tailMark,patternMap,registrationMap;
  vec4 decal(sampler2D tex,vec4 rect){
    vec2 p=vec2(-(pos.z-rect.x)*sign(pos.x),pos.y-rect.y)/rect.zw+.5;
    return texture2D(tex,clamp(p,0.,1.))*step(0.,min(p.x,p.y))*step(max(p.x,p.y),1.);
  }
  ` +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
  #include <map_fragment>
  float x=abs(pos.x),y=pos.y,z=pos.z;
  vec3 c=diffuseColor.rgb;
  vec4 titleRect=vec4(${[x, y, w, h]});
  // The ERJ service door sits farther aft on the starboard side.
  ${transair ? "if(pos.x<0.)titleRect.x-=.8;" : ""}
  vec4 letters=decal(wordmark,titleRect);
  vec4 tail=decal(tailMark,vec4(${[tx, ty, tw, th]}));
  if(x < ${type === "A350" || type === "787" ? "3.05" : type === "ERJ145" ? "1.21" : "2.07"}){
    ${
      id === "FPY"
        ? `
     if(y>1.7)c*=vec3(1.05,.006,.029);
     letters.rgb=vec3(1.);
     tail.rgb=vec3(1.);
    `
        : ""
    }
    ${
      id === "CSH"
        ? `
     if(y>${type === "787" ? "8." : "5.8"} && z< -10.){
       c=vec3(.76,.002,.036);
       tail.rgb=vec3(1.);
     }
    `
        : ""
    }
    ${
      id === "VOE"
        ? `
     if(z< -6.)c=texture2D(patternMap,vMapUv).rgb;
     tail.a=0.;
    `
        : ""
    }
    ${
      transair
        ? `
     // 6V-AJB at Faro. The diagonal starts behind the wing.
     float edge=z+2.55+1.42*(y-1.4);
     c*=mix(vec3(.009,.019,.13),vec3(1.),smoothstep(-.02,.02,edge));
     vec4 reg=decal(registrationMap,vec4(-6.34,2.12,2.1,.336));
     c=mix(c,reg.rgb,reg.a);
     tail.rgb=mix(tail.rgb,vec3(1.),.32);
    `
        : ""
    }
    // Multiply coloured ink into the paint so white backgrounds and
    // antialiased edges inherit the fuselage colour. PLAY uses white ink.
    if(x>.62 && max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)>${transair ? ".32" : ".16"}){
      c=mix(c,${id === "FPY" ? "letters.rgb" : "c * letters.rgb"},letters.a);
    }
    c=mix(c,tail.rgb,tail.a);
  }
  ${
    id === "FPY"
      ? `
    if(x>4.3 && x<7.1 && z>2.5 && y<3.1)c*=vec3(1.,.02,.04);
  `
      : ""
  }
  ${
    transair
      ? `
    if(y>6.05 && z< -10. && x>=1.21)c*=vec3(.009,.019,.13);
    if(x>1.3 && x<2.8 && z< -8.97 && y>2.2 && y<4.)c*=vec3(.01,.06,.65);
  `
      : ""
  }
  diffuseColor.rgb=c;
  `,
      );
  };
}
export async function aircraft(g, scale) {
  const { type, paint } = assetInfo(g);
  const neo = g.aircraft.endsWith("neo") && type !== "339";
  const key = type + (neo ? "neo" : "");
  if (!geometries.has(key))
    geometries.set(
      key,
      fetch("/flightgear/" + type + ".ac")
        .then((r) => {
          if (!r.ok) throw Error(type);
          return r.text();
        })
        .then((source) => readAC(source, neo)),
    );
  const texture = type + "-" + (paint || "Default");
  const [geo, map] = await Promise.all([
    geometries.get(key),
    loadTexture("/flightgear/" + texture + ".png"),
  ]);
  const mat = new T.MeshStandardMaterial({
    map,
    side: T.DoubleSide,
    roughness: 0.43,
    metalness: 0.06,
  });
  if (!paint) await decorate(mat, type, g.airline);
  const group = new T.Group();
  const mesh = new T.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  if (type === "CR9") mesh.scale.set(1.07, 1.03, 1.076);
  group.add(mesh);
  group.userData.navLights = aircraftLights(mesh, type, scale);
  return group;
}
