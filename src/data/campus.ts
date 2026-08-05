import walkData from './walk-data.json';

/** Buildings bearseat schedules classes in. */
export const CLASS_BUILDINGS = {
  CSC: 'Computing Science Centre',
  ETLC: 'Engineering Teaching and Learning Complex',
  CAB: 'Central Academic Building',
  CCIS: 'Centennial Centre for Interdisciplinary Science',
  TORY: 'Henry Marshall Tory Building',
  ECHA: 'Edmonton Clinic Health Academy',
  BUS: 'Alberta School of Business',
  SAB: 'South Academic Building',
  NREF: 'Natural Resources Engineering Facility',
  DICE: 'Donadeo Innovation Centre for Engineering',
  HUM: 'Humanities Centre',
  ESB: 'Earth Sciences Building',
} as const;

/** Buildings that only matter because pedway routes run through them. */
export const CONNECTORS = {
  ATH: 'Athabasca Hall',
  SUB: "Students' Union Building",
  AGFOR: 'Agriculture/Forestry Centre',
  GSB: 'General Services Building',
  MECE: 'Mechanical Engineering Building',
  CME: 'Chemical and Materials Engineering',
  CAM: 'Cameron Library',
  CHEM: 'Gunning/Lemieux Chemistry Centre',
  HUB: 'HUB Mall',
  UCOMM: 'University Commons',
} as const;

export type ClassBuilding = keyof typeof CLASS_BUILDINGS;

const NAMES: Record<string, string> = { ...CLASS_BUILDINGS, ...CONNECTORS };

/** Codes used on U of A signs and in Bear Tracks that differ from ours. */
const ALIASES: Record<string, string> = { HC: 'HUM', ICE: 'DICE', T: 'TORY', TB: 'TORY', B: 'BUS', AF: 'AGFOR' };

export function normalizeBuilding(code: string): string {
  const upper = code.trim().toUpperCase();
  return ALIASES[upper] ?? upper;
}

export function buildingName(code: string): string {
  return NAMES[code] ?? code;
}

/** 4.8 km/h: a normal walk with a backpack. */
const METRES_PER_MINUTE = 80;
/** Getting out of one room and into the next: stairs, doors, crowds. */
const OVERHEAD_MINUTES = 1;
/** In winter mode a metre outside costs as much as this many metres inside. */
const WINTER_OUTDOOR_COST = 3;

export interface WalkOptions {
  /** Prefer pedways over the shortest route. */
  winter: boolean;
}

export interface Walk {
  /** Total walking time, whole minutes. */
  minutes: number;
  /** The part of it spent outside. */
  outdoorMinutes: number;
  /** Building codes passed through, both ends included. */
  path: string[];
}

interface Edge {
  to: string;
  metres: number;
  indoor: boolean;
}

function buildGraph(): Map<string, Edge[]> {
  const graph = new Map<string, Edge[]>(Object.keys(NAMES).map((code) => [code, []]));
  const connect = (from: string, to: string, metres: number, indoor: boolean) => {
    graph.get(from)!.push({ to, metres, indoor });
    graph.get(to)!.push({ to: from, metres, indoor });
  };
  for (const link of walkData.indoor) connect(link.from, link.to, link.metres, true);
  for (const [pair, metres] of Object.entries(walkData.outdoor)) {
    const [from, to] = pair.split('-') as [string, string];
    connect(from, to, metres, false);
  }
  return graph;
}

const GRAPH = buildGraph();

interface Route {
  cost: number;
  metres: number;
  outdoor: number;
  path: string[];
}

/** Dijkstra from one building to all others. The graph has 22 nodes, so a linear scan is fine. */
function routesFrom(start: string, winter: boolean): Map<string, Route> {
  const best = new Map<string, Route>([[start, { cost: 0, metres: 0, outdoor: 0, path: [start] }]]);
  const settled = new Set<string>();
  for (;;) {
    let here: string | undefined;
    for (const [code, route] of best) {
      if (!settled.has(code) && (here === undefined || route.cost < best.get(here)!.cost)) here = code;
    }
    if (here === undefined) return best;
    settled.add(here);
    const route = best.get(here)!;
    for (const edge of GRAPH.get(here)!) {
      const cost = route.cost + edge.metres * (winter && !edge.indoor ? WINTER_OUTDOOR_COST : 1);
      if (cost < (best.get(edge.to)?.cost ?? Infinity)) {
        best.set(edge.to, {
          cost,
          metres: route.metres + edge.metres,
          outdoor: route.outdoor + (edge.indoor ? 0 : edge.metres),
          path: [...route.path, edge.to],
        });
      }
    }
  }
}

const cache = new Map<string, Map<string, Route>>();

/** Walk between two buildings, or null if either one isn't on our map. */
export function walkBetween(from: string, to: string, { winter }: WalkOptions): Walk | null {
  if (!GRAPH.has(from) || !GRAPH.has(to)) return null;
  if (from === to) return { minutes: 0, outdoorMinutes: 0, path: [from] };

  const key = `${from}:${winter}`;
  let routes = cache.get(key);
  if (!routes) cache.set(key, (routes = routesFrom(from, winter)));
  const route = routes.get(to)!;
  return {
    minutes: Math.round(route.metres / METRES_PER_MINUTE + OVERHEAD_MINUTES),
    outdoorMinutes: Math.round(route.outdoor / METRES_PER_MINUTE),
    path: route.path,
  };
}
