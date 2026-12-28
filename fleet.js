const names = {
  IBE: "Iberia",
  AEA: "Air Europa",
  RYR: "Ryanair",
  FPY: "PLAY",
  VOE: "Volotea",
  CSH: "Shanghai Airlines",
  CES: "China Eastern",
  WMT: "Wizz Air Malta",
  VLG: "Vueling",
  TAP: "TAP Air Portugal",
  GTS: "Transair",
};
export const airline = (f) => names[f.airline] || f.airline;
export const count = (n) => `${n} ${n === 1 ? "flight" : "flights"}`;
export const wide = (model) => /A350|A330|787/.test(model);
export function buildFleet(flights) {
  const groups = new Map();
  for (const f of flights) {
    if (f.date > "2026-12-28") {
      f.planned = true;
      continue;
    }
    if (!f.aircraft && ["ECLJS", "ECLJT", "ECMLC", "ECMXA"].includes(f.tail)) {
      f.aircraft = "Bombardier CRJ1000";
      f.inferred = true;
    }
    if (!f.aircraft) continue;
    const key = f.airline + "|" + f.aircraft;
    if (!groups.has(key))
      groups.set(key, { airline: f.airline, aircraft: f.aircraft, rows: [] });
    groups.get(key).rows.unshift(f);
  }
  return [...groups.values()].sort((a, b) => b.rows.length - a.rows.length);
}

export function layout(groups) {
  const stands = [];
  let z = 0;
  for (const large of [true, false]) {
    const batch = groups.filter((g) => wide(g.aircraft) === large);
    const size = large ? 3 : 6;
    const scale = large ? 1.72 : 1;
    for (let i = 0; i < batch.length; i += size) {
      const row = batch.slice(i, i + size);
      z += 30 * scale;
      row.forEach((g, j) => {
        stands[groups.indexOf(g)] = [
          (j - (row.length - 1) / 2) * 46 * scale,
          z,
          scale,
        ];
      });
      z += 34 * scale;
    }
  }
  for (const s of stands) s[1] -= z / 2;
  return stands;
}
