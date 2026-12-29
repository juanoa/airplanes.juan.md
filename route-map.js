import airports from "./route-airports.json";
import land from "./route-land.json";

const coastline = new Path2D();
for (const polygon of land) {
  for (const ring of polygon) {
    const [[lon, lat], ...points] = ring;
    coastline.moveTo(lon, lat);
    for (const [x, y] of points) coastline.lineTo(x, y);
    coastline.closePath();
  }
}

export function drawRouteMap(canvas, origin, destination, night) {
  const start = airports[origin];
  const end = airports[destination];
  const context = canvas.getContext("2d");
  if (!start || !end || !context) {
    canvas.remove();
    return;
  }

  const [startLon, startLat] = start;
  const [endLon, endLat] = end;
  // Use the nearest copy of the destination for routes crossing the date line.
  const longitudeDelta = ((endLon - startLon + 540) % 360) - 180;
  const latitudeDelta = endLat - startLat;
  const centerLon = startLon + longitudeDelta / 2;
  const centerLat = startLat + latitudeDelta / 2;
  const longitudeScale = Math.cos((centerLat * Math.PI) / 180);
  const { width, height } = canvas;
  const scale = Math.min(
    (width - 100) / Math.max(Math.abs(longitudeDelta) * longitudeScale, 1),
    (height - 100) / Math.max(Math.abs(latitudeDelta), 1),
  );
  const xScale = scale * longitudeScale;

  context.fillStyle = night ? "#121e31" : "#e5edf7";
  context.fillRect(0, 0, width, height);
  context.save();
  context.translate(width / 2, height / 2);
  context.scale(xScale, -scale);
  context.translate(-centerLon, -centerLat);
  context.fillStyle = night ? "#35455c" : "#f8f9f5";
  context.translate(-360, 0);
  for (let copy = 0; copy < 3; copy++) {
    context.fill(coastline, "evenodd");
    context.translate(360, 0);
  }
  context.restore();

  const startX = (width - longitudeDelta * xScale) / 2;
  const endX = width - startX;
  const startY = (height + latitudeDelta * scale) / 2;
  const endY = height - startY;
  const routeColor = night ? "#70baff" : "#2563eb";
  context.beginPath();
  context.moveTo(startX, startY);
  context.lineTo(endX, endY);
  context.strokeStyle = routeColor;
  context.lineWidth = 4;
  context.stroke();

  for (const [x, y, fill, stroke] of [
    [startX, startY, "#fff", routeColor],
    [endX, endY, routeColor, "#fff"],
  ]) {
    context.beginPath();
    context.arc(x, y, 7, 0, 2 * Math.PI);
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = stroke;
    context.lineWidth = 3;
    context.stroke();
  }
}
