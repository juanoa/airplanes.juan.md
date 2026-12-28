import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { liveries, wide } from "./fleet";
const assets = new Map();
export async function aircraft({ airline, aircraft: model }) {
  const [name, base, accent] = liveries[airline] || [
    airline,
    "#456187",
    "#ffcc00",
  ];
  if (/RJ145|CRJ/.test(model)) return regional(model, base, accent);
  const iberia = airline === "IBE";
  const type = model.includes("737")
    ? "B737"
    : model.includes("787")
      ? "B787"
      : wide(model)
        ? "A350"
        : "A320";
  if (!assets.has(type))
    assets.set(type, new GLTFLoader().loadAsync("/" + type + ".glb"));
  const group = new T.Group();
  const { scene } = await assets.get(type);
  const mesh = scene.children[0].clone();
  mesh.material = mesh.material.clone();
  const geo = (mesh.geometry = mesh.geometry.clone());
  geo.applyMatrix4(mesh.matrix);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.setScalar(1);
  mesh.position.setScalar(0);
  geo.rotateY(-Math.PI / 2);
  geo.center();
  geo.computeBoundingBox();

  if (wide(model)) {
    const size = geo.boundingBox.getSize(new T.Vector3());
    geo.scale(35.5 / size.x, 11.4 / size.y, 37.6 / size.z);
    geo.computeBoundingBox();
    group.scale.set(
      type === "A350" ? 1.82 : 1.69,
      1.49,
      model.includes("A350") ? 1.78 : 1.68,
    );
  } else if (model.includes("321")) group.scale.z = 1.18;
  else if (model.includes("319")) group.scale.z = 0.9;
  else if (type === "B737") group.scale.z = 1.045;
  const half = geo.boundingBox.max.y;
  mesh.position.y = half + 1.15;
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  const logo = document.createElement("canvas");
  logo.width = 1024;
  logo.height = 128;
  const ctx = logo.getContext("2d");
  ctx.fillStyle = iberia ? "#d71020" : "#122757";
  ctx.font = "900 119px Arial";
  ctx.textAlign = "center";
  ctx.fillText(name.toUpperCase(), 512, 106, 1000);
  const mat = mesh.material;
  mat.roughness = 0.64;
  mat.metalness = 0;
  mat.customProgramCacheKey = () => type;
  mat.onBeforeCompile = (s) => {
    s.uniforms.primary = { value: new T.Color(base) };
    s.uniforms.secondary = { value: new T.Color(accent) };
    s.uniforms.pattern = {
      value: ["IBE", "RYR", "VLG", "VOE", "FPY", "WMT"].indexOf(airline),
    };
    s.uniforms.logo = { value: new T.CanvasTexture(logo) };
    s.vertexShader =
      "varying vec3 localPos;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalPos=position;",
      );
    s.fragmentShader =
      "varying vec3 localPos; uniform sampler2D logo; uniform vec3 primary, secondary; uniform int pattern;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
   #include <map_fragment>
   vec3 p=localPos+vec3(0.,${half.toFixed(3)},0.);
   float x=abs(p.x), y=p.y, z=p.z;
   vec3 c=diffuseColor.rgb;
   bool ib=pattern==0;
   vec3 red=vec3(.82,.006,.02), gold=vec3(1.,.51,.004), blue=vec3(.006,.022,.112);
   float lum=dot(c,vec3(.299,.587,.114));
   if(x<2.1){
     float win=mod(z+.31,.62)-.31;
     bool glass=(z>15.9 && z<17.45 && y>3.1+.19*(z-16.) && y<3.86+.15*(z-16.) && x>.045 && abs(x-.85)>.04) ||
        (abs(z)<13.7 && x>1.55 && length(vec2(win*1.45,y-2.95))<.192);
     c=glass?vec3(.026,.05,.083):vec3(.955,.965,.985);
     if(ib){
       if(z< -10.5-(y-4.)*.88 && y>1.8)c=red;
       if(z< -12.3-(y-4.)*.89 && y>2. && y<7.9)c=gold;
       if(z< -14.1-(y-4.)*.87 && y>2.)c=red;
     }else if(pattern==1){
       float stripe=1.38-.05*z+.002*z*z;
       if(y<stripe && (x<1.6 || abs(z)>5.))c=blue;
       else if(y<stripe+.15 && (x<1.6 || abs(z)>5.))c=gold;
       if(z< -10.8 && y>4.8)c=blue;
       if(y>6.2 && y<9.5 && z< -12.9-(y-6.)*.59 && z> -13.6-(y-6.)*1.12 && fract((z+y*.6)*4.)<.6)c=gold;
     }else{
       if(pattern==4 && !glass)c=primary;
       if(pattern==5 && z>1. && !glass)c=primary;
       if(z< -10.-(y-4.)*.83 && y>1.7){
         c=primary;
         if(mod(z+y*.86,8.)<2.)c=secondary;
         if(pattern==2)c=length(mod(vec2(y,z),.87)-.435)<.26?primary:vec3(.88);
         if(pattern==3)c=mod(floor(y*.95)+floor(z*.95),2.)==0.?primary:secondary;
       }
     }
     vec2 uv=vec2(.5-(z-7.)*sign(p.x)/(ib?16.:13.),(y-3.1)/1.28);
     if(uv.x>0. && uv.x<1. && uv.y>0. && uv.y<1. && x>1.2){
       vec4 mark=texture2D(logo,uv);
       c=mix(c,(pattern==4 || pattern==5)?vec3(1.):primary,mark.a);
     }
   }else{
     c=vec3(.49+.48*lum,.52+.45*lum,.56+.42*lum);
     if(x>16.6)c=primary;
     if(x<6.45 && y<2.3 && z>1.3 && x>3.7){
       c=ib?vec3(.94):pattern==2?secondary:primary;
       float radius=length(vec2(x-(ib?5.5:5.0),y-1.1));
       if(z>(ib?6.45:4.85) && radius<1.)c=vec3(.65);
       if(z>(ib?6.45:4.85) && radius<.87)c=vec3(.025+.05*lum);
     }
   }
   diffuseColor.rgb=c;
   `,
      );
  };
  for (const [x, z] of [
    [0, 14],
    [-3, -2],
    [3, -2],
  ]) {
    const leg = new T.Mesh(
      new T.CylinderGeometry(0.13, 0.13, 1.9),
      new T.MeshStandardMaterial({ color: 0x626568 }),
    );
    leg.position.set(x, 1.3, z);
    group.add(leg);
    for (const offset of [-0.22, 0.22]) {
      const tire = new T.Mesh(
        new T.CylinderGeometry(0.52, 0.52, 0.33, 20),
        new T.MeshStandardMaterial({ color: 0x222326 }),
      );
      tire.rotation.z = Math.PI / 2;
      tire.position.set(x + offset, 0.52, z);
      tire.castShadow = true;
      group.add(tire);
    }
  }
  return group;
}

// Regional jets with rear-mounted engines and a T-tail.
function regional(model, primary, accent) {
  const group = new T.Group();
  const white = "#fbfcff";
  function add(geo, color, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  function body(profile, color, x, y, z) {
    return add(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        32,
      ).rotateX(Math.PI / 2),
      color,
      x,
      y,
      z,
    );
  }
  body(
    [
      [0, -19.5],
      [0.55, -18],
      [1.36, -12],
      [1.36, 14],
      [1.21, 16],
      [0.73, 17.4],
      [0.4, 18.3],
      [0, 18.6],
    ],
    white,
    0,
    2.7,
    0,
  );
  const glass = "#26374d";
  add(new T.SphereGeometry(1, 24, 16), glass, 0, 3.21, 16.3).scale.set(
    1.09,
    0.44,
    1.08,
  );
  function foil(points, depth, color, x, y, z, vertical = false) {
    const shape = new T.Shape(points.map((p) => new T.Vector2(...p)));
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    if (vertical) g.rotateY(-Math.PI / 2);
    else g.rotateX(Math.PI / 2);
    add(g, color, x, y, z);
  }
  foil(
    [
      [-18.7, 0],
      [-13, 0],
      [-16.9, 6.6],
      [-19.3, 6.6],
    ],
    0.32,
    primary,
    0.16,
    3,
    0,
    true,
  );
  foil(
    [
      [-18, 4],
      [-15, 1],
      [-15.7, 2.7],
      [-18, 5.3],
    ],
    0.35,
    accent,
    0.175,
    3,
    0,
    true,
  );
  for (const d of [-1, 1]) {
    foil(
      [
        [0, 2],
        [13 * d, -5],
        [13 * d, -6.3],
        [0, -3],
      ],
      0.26,
      "#d7dbe0",
      0,
      2,
      0,
    );
    foil(
      [
        [0, 1.6],
        [5 * d, -0.6],
        [5 * d, -1.7],
        [0, -1.1],
      ],
      0.16,
      white,
      0,
      9.6,
      -17.8,
    );
    body(
      [
        [0, -14.5],
        [0.5, -14.5],
        [0.88, -13],
        [0.88, -10],
        [0.8, -9.9],
        [0, -9.9],
      ],
      primary,
      2 * d,
      3.3,
      0,
    );
    add(new T.CircleGeometry(0.7, 24), glass, 2 * d, 3.3, -9.88);
    for (let i = 0; i < 34; i++)
      add(
        new T.SphereGeometry(0.15, 8, 6),
        glass,
        d * 1.325,
        2.97,
        13 - i * 0.65,
      );
  }
  for (const x of [0, -2, 2]) {
    add(new T.CylinderGeometry(0.1, 0.1, 1.6), glass, x, 1, x ? -1 : 14);
    add(
      new T.CylinderGeometry(0.42, 0.42, 0.55).rotateZ(Math.PI / 2),
      "#232323",
      x,
      0.42,
      x ? -1 : 14,
    );
  }
  if (model.includes("145")) group.scale.set(0.79, 0.71, 0.79);
  return group;
}
