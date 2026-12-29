import * as T from "three";

// Shared by the lamp cores, projected light and aircraft materials.
export const lampPower = new T.Uniform(0);
export const themeDuration = 150;
export function themeProgress(time) {
  return T.MathUtils.clamp(time / themeDuration, 0, 1);
}

// Metres in the centred FlightGear meshes (+Z nose, +X port).
// Forward wingtip, then aft white lamp. Boeing has one aft lamp per wing.
const lamps = {
  A319: [
    [16.92, 4.52, -3.08],
    [0, 5, -17],
  ],
  A320: [
    [16.92, 4.52, -2.82],
    [0, 5, -18.9],
  ],
  A321: [
    [16.92, 4.52, -3.7],
    [0, 5, -22.35],
  ],
  A350: [
    [31.4, 7.42, -9.56],
    [0, 6.5, -31.94],
  ],
  339: [
    [31.4, 7.21, -9.84],
    [0, 7.14, -31.04],
  ],
  738: [
    [17.6, 4.4, -4],
    [17.6, 4.4, -5.38],
  ],
  787: [
    [29.45, 7.43, -10.21],
    [29.5, 7.46, -11.26],
  ],
  CR9: [
    [11.23, 2.04, -3.35],
    [0, 3.2, -15.58],
  ],
  ERJ145: [
    [9.94, 2.05, -2.96],
    [0, 6.55, -15],
  ],
};

// Depth-tested luminous cores with a soft halo. Orthographic camera direction
// is shared by every lamp. Keep a minimum pixel footprint in overview.
function lights(entries) {
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      entries.flatMap((e) => e[0]),
      3,
    ),
  );
  geo.setAttribute(
    "tint",
    new T.Float32BufferAttribute(
      entries.flatMap((e) => e[1]),
      3,
    ),
  );
  geo.setAttribute(
    "sector",
    new T.Float32BufferAttribute(
      entries.flatMap((e) => e[2]),
      2,
    ),
  );
  geo.setAttribute(
    "diameterScale",
    new T.Float32BufferAttribute(entries.map((entry) => entry[3] ?? 1), 1),
  );
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { lampPower, pixels: { value: 1 } },
    vertexShader: `
      uniform float pixels;
      attribute vec3 tint;
      attribute vec2 sector;
      attribute float diameterScale;
      varying vec3 glow;
      void main(){
        vec2 eye = normalize(vec2(viewMatrix[0].z, viewMatrix[2].z));
        float alignment = dot(eye, vec2(sin(sector.x), cos(sector.x)));
        float strength = smoothstep(sector.y-.12, sector.y+.12, alignment);
        // Keep both forward lenses legible from a high, near-nose view.
        float overhead = abs(viewMatrix[1].z);
        float fill = abs(sector.y-.574)<.001 ? .42 + .65*overhead : .35;
        glow = tint * mix(fill, 1.35, strength);
        // Offset the halo slightly so the lens does not clip into its housing.
        vec4 centre = modelViewMatrix * vec4(position,1.);
        centre.z += .22;
        gl_Position = projectionMatrix * centre;
        gl_PointSize = diameterScale * clamp(1.7*pixels, 20., 68.);
      }`,
    fragmentShader: `
      uniform float lampPower;
      varying vec3 glow;
      void main(){
        float r = length(gl_PointCoord-.5)*2.;
        float halo = exp(-5.*r)*(1.-smoothstep(.65,1.,r));
        gl_FragColor = vec4(glow * lampPower, halo + .65*(1.-smoothstep(.08,.2,r)));
      }`,
  });
  const points = new T.Points(geo, material);
  points.raycast = () => {};
  const size = new T.Vector2();
  points.onBeforeRender = (renderer, scene, camera) => {
    material.uniforms.pixels =
      (renderer.getDrawingBufferSize(size).x *
        camera.projectionMatrix.elements[0]) /
      2;
  };
  return points;
}

const red = [1, 0.035, 0.012],
  white = [1, 0.93, 0.78];
// Each pair is mirrored across the centreline. Keep the rear pair
// inside the painted boundary at -22, clear of the service road.
const pairs = [
  { fixture: new T.Vector3(8, 0.32, 23), target: new T.Vector3(0, 4, 12) },
  { fixture: new T.Vector3(11, 0.32, -20.5), target: new T.Vector3(0, 6, -12) },
];
const standBeam = `
  float spotlight(vec3 p, vec3 n, vec3 lamp, vec3 target) {
    vec3 axis = normalize(lamp - target);
    vec3 delta = lamp - p;
    vec3 L = normalize(delta);
    float cone = smoothstep(.18, .80, dot(L, axis));
    // Ground lights only strike the underside directly. Approximate diffuse
    // fill where the beams overlap across the wing and centre section.
    float overlap = (1. - smoothstep(5., 15., abs(p.z))) * smoothstep(0., 1., p.y);
    float incidence = max(dot(n,L), 0.);
    float fill = .19 * overlap * (1. - incidence);
    return cone * (incidence + fill) * 462.0 / (290. + dot(delta,delta));
  }
  float standLight(vec3 p, vec3 n) {
    float level = 0.;
    ${pairs
      .map(
        ({ fixture, target }) => `
      level += spotlight(p,n,vec3(${fixture.toArray()}),vec3(${target.toArray()}));
      level += spotlight(p,n,vec3(${fixture.toArray()}) * vec3(-1,1,1),vec3(${target.toArray()}));
    `,
      )
      .join("")}
    return level;
  }
`;

export function standLights(stands, part, nightLights) {
  const sources = [];
  const pools = new T.InstancedMesh(
    new T.PlaneGeometry(36, 48).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { lampPower },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec3 local;
        void main(){
          local = position;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float lampPower;
        varying vec3 local;
        ${standBeam}
        void main(){
          float edge = (1.-smoothstep(21.,24.,abs(local.z))) * (1.-smoothstep(13.,18.,abs(local.x)));
          float level = standLight(local, vec3(0,1,0)) * edge;
          gl_FragColor = vec4(vec3(.95,.86,.7),level * lampPower);
        }`,
    }),
    stands.length,
  );
  stands.forEach(([x, z, scale], i) => {
    pools.setMatrixAt(
      i,
      new T.Matrix4().makeScale(scale, 1, scale).setPosition(x, 0.045, z),
    );
    for (const { fixture, target } of pairs) {
      for (const side of [-1, 1]) {
        const head = fixture.clone();
        head.x *= side;
        const aim = target.clone().sub(head).normalize();
        // Tilt the lens toward the fuselage while keeping its long edge level.
        const orientation = new T.Matrix4().lookAt(
          target,
          head,
          T.Object3D.DEFAULT_UP,
        );
        head.multiplyScalar(scale).add(new T.Vector3(x, 0, z));
        const base = new T.BoxGeometry(1.16, head.y, 0.66).rotateY(
          Math.atan2(aim.x, aim.z),
        );
        part(base, "#434d59", head.x, head.y / 2, head.z);
        const housing = new T.BoxGeometry(1.08, 0.4, 0.4).applyMatrix4(
          orientation,
        );
        part(housing, "#303945", ...head.toArray());
        head.addScaledVector(aim, 0.22);
        part(
          new T.BoxGeometry(0.94, 0.29, 0.05).applyMatrix4(orientation),
          "#f8f6df",
          ...head.toArray(),
        );
        sources.push([
          head.toArray(),
          [1, 0.93, 0.74],
          [Math.atan2(aim.x, aim.z), 0.35],
        ]);
      }
    }
  });
  nightLights.add(pools, lights(sources));
}

export function aircraftLights(mesh, type, scale) {
  const [[x, y, z], [ax, ay, az]] = lamps[type];
  const entries = [];
  for (const side of [-1, 1]) {
    // 110 degrees per side, 140 degrees aft (14 CFR 25.1387).
    entries.push([
      [side * x, y, z],
      side > 0 ? red : [0.01, 1, 0.36],
      [(side * 55 * Math.PI) / 180, 0.574],
      2,
    ]);
    if (ax || side === 1)
      entries.push([[side * ax, ay, az], white, [Math.PI, 0.342], ax ? 2 : 1]);
  }
  const nav = lights(entries);
  mesh.add(nav);

  // Approximate logo floodlights on the fin without adding real-time lights
  // per stand. Preserve the existing livery shader and its program cache key.
  const mat = mesh.material;
  const paint = mat.onBeforeCompile;
  mesh.geometry.computeBoundingBox();
  const height = mesh.geometry.boundingBox.max.y;
  mat.onBeforeCompile = (shader) => {
    paint(shader);
    shader.uniforms.lampPower = lampPower;
    shader.uniforms.standScale = {
      value: mesh.scale.clone().divideScalar(scale),
    };
    shader.uniforms.finHeight = { value: height };
    shader.vertexShader =
      "varying vec3 localPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalPos=position;",
      );
    shader.fragmentShader =
      `varying vec3 localPos; uniform float lampPower, finHeight;
       uniform vec3 standScale;
       ${standBeam}` +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
        #include <emissivemap_fragment>
        vec3 p = localPos / finHeight;
        float fin = smoothstep(.5,.76,p.y) * (1.-smoothstep(.04,.15,abs(p.x))) * step(p.z,-.6);
        if (lampPower > 0.) {
          vec3 worldNormal = normal * mat3(viewMatrix);
          float lit = standLight(localPos * standScale, worldNormal);
          totalEmissiveRadiance += diffuseColor.rgb * lampPower * (.26 * fin + vec3(.79,.73,.63) * lit);
        }
      `,
      );
  };
  return nav;
}

export function vehicleLights(cars) {
  const group = new T.Group();
  const entries = [];
  for (let i = 0; i < cars.length; i++) {
    for (const side of [-1, 1]) {
      entries.push([[side * 0.74, 0.81, 1.84], white, [0, 0.5]]);
      entries.push([[side * 0.74, 0.81, -1.84], red, [Math.PI, 0.3]]);
    }
    entries.push([
      [0, 2.34, 0],
      [1.55, 0.76, 0.035],
      [0, 0.8],
    ]);
  }
  const bulbs = lights(entries);
  bulbs.frustumCulled = false;
  const { position, sector } = bulbs.geometry.attributes;
  // One additive ground projection per vehicle. Two dipped beams widen
  // and overlap, with a much shorter red reflection behind the bumper.
  const spill = new T.InstancedMesh(
    new T.PlaneGeometry(12, 20).rotateX(-Math.PI / 2).translate(0, 0.01, 5),
    new T.ShaderMaterial({
      uniforms: { lampPower },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute float beacon;
        varying vec2 ground, sweep;
        void main(){
          ground = position.xz;
          sweep = vec2(sin(beacon), cos(beacon));
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float lampPower;
        varying vec2 ground, sweep;
        void main(){
          float d = abs(ground.y)-1.8;
          float width = .32 + .24*max(d,0.);
          vec2 offset = (ground.x + vec2(.74,-.74))/width;
          vec2 beams = exp(-offset*offset);
          bool front = ground.y>0.;
          float intensity = (beams.x+beams.y)*smoothstep(0.,1.,d)
            * (1.-smoothstep(1.,front?13.:3.,d))/(1.+.045*d*d);
          vec3 colour = front ? vec3(.39,.34,.24) : vec3(.27,.01,.005);
          float radius = length(ground);
          float alignment = dot(sweep,ground)/max(radius,.01);
          float amber = smoothstep(.72,1.,alignment) * (1.-smoothstep(1.,5.,radius));
          gl_FragColor = vec4(colour*intensity + vec3(.16,.075,.005)*amber,lampPower);
        }`,
    }),
    cars.length,
  );
  const beacon = new T.InstancedBufferAttribute(
    new Float32Array(cars.length),
    1,
  );
  spill.geometry.setAttribute("beacon", beacon);
  spill.frustumCulled = false;
  group.add(bulbs, spill);
  const point = new T.Vector3();
  let phase = 0;
  function update(seconds, poses) {
    phase = (phase + (seconds * 2 * Math.PI * 75) / 60) % (2 * Math.PI);
    cars.forEach((car, i) => {
      const pose = poses[i];
      spill.setMatrixAt(i, pose);
      const rotation = phase + i * 2.4;
      beacon.setX(i, rotation);
      for (let j = i * 5; j < i * 5 + 5; j++) {
        const [local, , [yaw]] = entries[j];
        point.fromArray(local).applyMatrix4(pose);
        position.setXYZ(j, point.x, point.y, point.z);
        sector.setX(j, car.angle + yaw + (j % 5 === 4 ? rotation : 0));
      }
    });
    position.needsUpdate = true;
    sector.needsUpdate = true;
    beacon.needsUpdate = true;
    spill.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}
