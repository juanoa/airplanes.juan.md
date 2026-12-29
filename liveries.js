import * as T from "three";

// Side elevations at 20 units/metre. The origin of the mesh is at (720,350).
// Keep the nose on the left while drawing both sides, reversing only the
// individual glyphs or labels that must read left-to-right on starboard.
function elevation(ctx, starboard, type, title, bird) {
  const eastern = type === "A350";
  const short = type === "738";
  const navy = eastern ? "#101b51" : "#161527";
  const red = "#db0927";
  function shape(color, path) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  function readable(x, draw) {
    ctx.save();
    ctx.translate(x, 0);
    if (starboard) ctx.scale(-1, 1);
    draw();
    ctx.restore();
  }
  function label(text, x, y, width, size, color = navy) {
    readable(x, () => {
      ctx.font = `italic bold ${size}px Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = color;
      ctx.scale(width / ctx.measureText(text).width, 1);
      ctx.fillText(text, 0, y);
    });
  }

  function crane(x, y, scaleX, scaleY) {
    // White crane and its narrow red feather on the fin.
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-1150, -70);
    shape("#fff", "M1152 147 Q1178 147 1187 134 L1235 79 Q1243 69 1275 70 L1222 136 Q1217 145 1246 143 L1251 139 L1249 146 L1150 150Z");
    shape(red, "M1202 139 L1250 81 Q1256 74 1271 71 Q1258 75 1253 82Z");
    ctx.restore();
  }

  if (eastern) {
    ctx.drawImage(bird, 1229, 43, 119, 119);
    label("CHINA EASTERN", 543, 218, 179, 20);
    label("B-30CW", 1013, 218, 65, 16);
    label("AIRBUS A350-900", 1160, 221, 78, 8);
  } else if (short) {
    // B-7396. The stripe rises under the first windows and widens aft.
    shape("#560f20", "M315 305 Q412 256 583 284 Q705 302 816 289 L816 304 Q677 319 580 296 Q420 268 315 317Z");
    shape(red, "M315 307 Q412 258 583 286 Q705 304 816 291 L816 304 Q677 319 580 296 Q420 268 315 317Z");
    shape(red, "M963 80 H1120 V309 L810 347 H596 V289 C802 310 921 263 984 204Z");
    shape("#570f20", "M790 293 Q930 285 1075 246 Q940 291 790 293");
    shape("#fff", "M790 293 Q925 282 1075 241 L1075 246 Q930 285 790 293");
    crane(1006, 155, .66, .59);
    label("SHANGHAI AIRLINES", 598, 265, 109, 10);
    label("B-7396", 869, 263, 29, 8);
    label("BOEING 737-800", 890, 298, 43, 5, "#fff");

    // Separate winglet panel, offset from the fuselage in the atlas.
    shape(red, "M1160 200 H1270 V290 H1160Z");
    crane(1215, 241, .15, .15);
  } else {
    // B-1111. The thin dark trim follows the red stripe below the doors.
    shape("#4e1021", "M88 306 C250 218 362 257 573 270 S950 299 1300 205 L1300 221 Q922 324 573 286 C360 269 255 237 88 320Z");
    shape(red, "M88 309 C250 221 362 260 573 273 S950 302 1300 208 L1300 221 Q922 324 573 286 C360 269 255 237 88 320Z");
    shape(red, "M1120 0 H1410 V350 H535 V274 C872 289 1127 207 1080 181 L1120 165Z");
    shape("#fff", "M713 284 Q1020 266 1245 194 Q1045 269 713 284");
    shape("#711329", "M713 284 Q1045 269 1245 194 Q1095 262 713 284");
    crane(1164, 70, 1, 1);
    label("SHANGHAI AIRLINES", 552, 222, 146, 14);
    label("B-1111", 1003, 220, 42, 12);
    label("DREAMLINER", 1020, 269, 68, 9, "#fff");
  }

  // Extract only the Chinese characters from the existing stacked logos.
  const count = eastern ? 6 : 4;
  for (let i = 0; i < count; i++) {
    const x = eastern ? 231 + i * 23 : short ? 445 + i * 27 : 258 + i * 44;
    readable(x, () => {
      if (eastern)
        ctx.drawImage(title, 88 + 23 * i, 9, 23, 24, -11, 199, 22, 20);
      else if (short)
        ctx.drawImage(title, 33 * i, 0, 33, 30, -10, 250, 20, 17);
      else
        ctx.drawImage(title, 33 * i, 0, 33, 30, -14, 199, 28, 25);
    });
  }
}

// The Shanghai artwork has a white background. Use the green channel as
// an inverse ink mask so the red calligraphy can be printed in dark blue.
function shanghaiTitle(image) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, image.width, image.height);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    data[i + 3] *= 1 - data[i + 1] / 255;
    data[i] = 22;
    data[i + 1] = 21;
    data[i + 2] = 39;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

export function applyLivery(mat, type, title, bird) {
  const eastern = type === "A350";
  const canvas = document.createElement("canvas");
  canvas.width = 2880;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const characters = eastern ? title.image : shanghaiTitle(title.image);
  for (const side of [false, true]) {
    elevation(ctx, side, type, characters, bird?.image);
    ctx.translate(0, 360);
  }
  const paint = new T.CanvasTexture(canvas);
  paint.colorSpace = T.SRGBColorSpace;
  paint.anisotropy = 8;
  mat.customProgramCacheKey = () => "livery-" + type;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.paint = { value: paint };
    shader.vertexShader = "varying vec3 pos;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\npos=position;",
    );
    shader.fragmentShader = "varying vec3 pos; uniform sampler2D paint;\n" +
      shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        ${eastern ? `
        // Reuse the fin emblem on both upturned wingtips.
        if(abs(pos.x)>31. && pos.y>7.8){
          vec2 offset=vec2(-pos.z-11.65,pos.y-8.55);
          vec2 uv=vec2(1288.5/1440.,1.-102.5/720.)+offset/vec2(14.4,7.2);
          vec4 badge=texture2D(paint,uv);
          if(max(abs(offset.x),abs(offset.y))<.55)
            diffuseColor.rgb=mix(diffuseColor.rgb,badge.rgb,badge.a);
        }
        ` : ""}
        ${type === "738" ? `
        bool winglet=abs(pos.x)>17.25;
        if(winglet || (abs(pos.x)<2.07 && pos.y>1.3)){
        ` : "if(abs(pos.x)<3.05 && pos.y>2. && pos.y<17.5){"}
          vec2 uv=vec2(.5-pos.z/72., (pos.y+.5)/36.+(pos.x>0.? .5:0.));
          ${type === "738" ? "if(winglet) uv.x+=400./1440.;" : ""}
          vec4 ink=texture2D(paint,uv);
          vec3 base=diffuseColor.rgb;
          // Preserve the texture's windows and panel shading under the paint.
          diffuseColor.rgb=mix(base,ink.rgb*min(base*1.25,vec3(1.)),ink.a);
        }
      `);
  };
}
