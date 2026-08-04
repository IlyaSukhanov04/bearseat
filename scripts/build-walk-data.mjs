// Rebuilds src/data/walk-data.json from OpenStreetMap.
//
// Outdoor distances are shortest routes over mapped footpaths, measured from
// building centre to building centre. Indoor links are the pedways OSM maps
// between two of our buildings, plus buildings that share a wall.
//
// Map data (c) OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright
import { writeFileSync } from 'node:fs';

// Set OVERPASS_URL to a mirror if the main instance is busy.
const OVERPASS_URL = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
const BBOX = '53.518,-113.534,53.531,-113.517';
const OUT = new URL('../src/data/walk-data.json', import.meta.url);

/** bearseat code -> building name in OSM */
const BUILDINGS = {
  CSC: 'Computing Science Centre',
  ETLC: 'Engineering Teaching and Learning Complex',
  CAB: 'Central Academic Building',
  CCIS: 'Centennial Centre for Interdisciplinary Science',
  TORY: 'HM Tory Building',
  ECHA: 'Edmonton Clinic Health Academy',
  BUS: 'Alberta School of Business',
  SAB: 'South Academic Building',
  NREF: 'Natural Resources Engineering Facility',
  DICE: 'Donadeo Innovation Centre for Engineering',
  HUM: 'Humanities Centre',
  ESB: 'Earth Sciences Building',
  // Not in the course list, but pedway routes pass through them.
  ATH: 'Athabasca Hall',
  SUB: "Students' Union Building",
  AGFOR: 'Agriculture/Forestry Centre',
  GSB: 'General Services Building',
  MECE: 'Mechanical Engineering Building',
  CME: 'Chemical Materials Engineering',
  CAM: 'Cameron Library',
  CHEM: 'Gunning/Lemieux Chemistry Centre',
  HUB: 'HUB Mall',
  UCOMM: 'University Commons',
};

/** Pairs that share a wall in OSM and have a public hallway between them. */
const SHARED_WALLS = [
  ['CSC', 'ATH'],
  ['TORY', 'BUS'],
  ['CAB', 'CHEM'],
  ['CHEM', 'CCIS'],
  ['CME', 'DICE'],
  ['SAB', 'UCOMM'],
];

const WALKABLE =
  'footway|path|pedestrian|steps|cycleway|service|residential|tertiary|secondary|living_street|unclassified';

async function overpass(query) {
  const response = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'User-Agent': 'bearseat-build' },
    body: new URLSearchParams({ data: `[out:json][timeout:90];${query}` }),
  });
  // A busy instance can also reply 200 with an HTML error page.
  const isJson = response.headers.get('content-type')?.includes('json');
  if (!response.ok || !isJson) throw new Error(`Overpass is unavailable (${response.status}), try again later`);
  return (await response.json()).elements;
}

// Metres on a local flat projection, plenty accurate across one campus.
const LAT0 = 53.526;
const LON0 = -113.526;
const M_PER_LAT = 111_320;
const M_PER_LON = M_PER_LAT * Math.cos((LAT0 * Math.PI) / 180);
const project = ({ lat, lon }) => [(lon - LON0) * M_PER_LON, (lat - LAT0) * M_PER_LAT];
const metres = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function distanceToRing(p, ring) {
  let best = Infinity;
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1];
    const b = ring[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < (dx * (p[1] - a[1])) / dy + a[0]) inside = !inside;
  }
  return inside ? 0 : best;
}

function dijkstra(graph, start) {
  const dist = new Map([[start, 0]]);
  const queue = [[0, start]];
  const done = new Set();
  while (queue.length > 0) {
    queue.sort((a, b) => b[0] - a[0]);
    const [d, node] = queue.pop();
    if (done.has(node)) continue;
    done.add(node);
    for (const [next, length] of graph.get(node) ?? []) {
      if (d + length < (dist.get(next) ?? Infinity)) {
        dist.set(next, d + length);
        queue.push([d + length, next]);
      }
    }
  }
  return dist;
}

const shapes = await overpass(
  `(way["building"]["name"](${BBOX});relation["building"]["name"](${BBOX}););out geom;`,
);
const ways = await overpass(`way["highway"~"^(${WALKABLE})$"](${BBOX});out geom;`);

const buildings = Object.entries(BUILDINGS).map(([code, name]) => {
  const rings = shapes
    .filter((shape) => shape.tags.name === name)
    .flatMap((shape) =>
      shape.type === 'way'
        ? [shape.geometry]
        : shape.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry),
    );
  if (rings.length === 0) throw new Error(`"${name}" is not in OSM`);
  const lats = rings.flat().map((p) => p.lat);
  const lons = rings.flat().map((p) => p.lon);
  const centre = {
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
    lon: (Math.min(...lons) + Math.max(...lons)) / 2,
  };
  return { code, name, centre, at: project(centre), rings: rings.map((ring) => ring.map(project)) };
});
const buildingAt = (p) =>
  buildings
    .map((b) => ({ b, d: Math.min(...b.rings.map((ring) => distanceToRing(p, ring))) }))
    .sort((x, y) => x.d - y.d)
    .find(({ d }) => d < 7)?.b;

const isPedway = (way) => way.tags.highway === 'footway' && (way.tags.bridge || way.tags.indoor === 'yes');

// Footpath graph, leaving the pedways out: they are indoors.
const graph = new Map();
const position = new Map();
for (const way of ways) {
  if (isPedway(way)) continue;
  way.nodes.forEach((node, i) => {
    position.set(node, project(way.geometry[i]));
    if (i === 0) return;
    const previous = way.nodes[i - 1];
    const length = metres(position.get(previous), position.get(node));
    graph.set(node, [...(graph.get(node) ?? []), [previous, length]]);
    graph.set(previous, [...(graph.get(previous) ?? []), [node, length]]);
  });
}

// A path node this close to a wall counts as a way in. Straight line from there to the centre.
const DOOR_RADIUS = 12;
for (const building of buildings) {
  const doors = [...position].filter(([, p]) =>
    building.rings.some((ring) => distanceToRing(p, ring) <= DOOR_RADIUS),
  );
  if (doors.length === 0) throw new Error(`No footpath reaches ${building.code}`);
  graph.set(building.code, doors.map(([node, p]) => [node, metres(p, building.at)]));
}
const intoBuilding = new Map(buildings.map((b) => [b.code, new Map(graph.get(b.code))]));

const outdoor = {};
buildings.forEach((from, i) => {
  const dist = dijkstra(graph, from.code);
  for (const to of buildings.slice(i + 1)) {
    let best = Infinity;
    for (const [door, last] of intoBuilding.get(to.code)) best = Math.min(best, (dist.get(door) ?? Infinity) + last);
    if (!Number.isFinite(best)) throw new Error(`No route ${from.code} to ${to.code}`);
    outdoor[`${from.code}-${to.code}`] = Math.round(best);
  }
});

const indoor = new Map();
const addIndoor = (from, to, length, kind) => {
  const key = [from.code, to.code].sort().join('-');
  if (from === to || (indoor.get(key)?.metres ?? Infinity) <= length) return;
  indoor.set(key, { from: from.code, to: to.code, metres: Math.round(length), kind });
};
for (const way of ways.filter(isPedway)) {
  const points = way.geometry.map(project);
  const from = buildingAt(points[0]);
  const to = buildingAt(points.at(-1));
  if (!from || !to) continue;
  const span = points.slice(1).reduce((sum, p, i) => sum + metres(points[i], p), 0);
  addIndoor(from, to, metres(from.at, points[0]) + span + metres(points.at(-1), to.at), 'pedway');
}
for (const [a, b] of SHARED_WALLS) {
  const from = buildings.find((building) => building.code === a);
  const to = buildings.find((building) => building.code === b);
  addIndoor(from, to, metres(from.at, to.at), 'shared wall');
}

const data = {
  source: 'OpenStreetMap contributors, ODbL',
  buildings: Object.fromEntries(
    buildings.map((b) => [b.code, { lat: +b.centre.lat.toFixed(5), lon: +b.centre.lon.toFixed(5) }]),
  ),
  outdoor,
  indoor: [...indoor.values()].sort((a, b) => `${a.from}${a.to}`.localeCompare(`${b.from}${b.to}`)),
};
writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
console.log(`${buildings.length} buildings, ${Object.keys(outdoor).length} routes, ${indoor.size} indoor links`);
