// 互动地图数据：坐标以用户提供的斗罗大陆地图为参照，旅行规则仍由 LOCS 统一结算。
const WORLD_MAP_TOWNS = Object.freeze({
  village: { x: 13, y: 43 },
  nuoding: { x: 14, y: 46 },
  fasinuo: { x: 17, y: 30 },
  bodi: { x: 30, y: 23 },
  sotuo: { x: 29, y: 48 },
  xierweisi: { x: 44, y: 31 },
  wenchesite: { x: 40, y: 18 },
  tiandou: { x: 53, y: 22 },
  longxing: { x: 68, y: 39 },
  forest: { x: 57, y: 48 },
  wuhun: { x: 47, y: 55 },
  gengxin: { x: 35, y: 67 },
  halide: { x: 40, y: 62 },
  xingluo: { x: 57, y: 69 },
  benlang: { x: 76, y: 67 },
  tianxing: { x: 85, y: 86 },
});

const WORLD_ROUTES = Object.freeze([
  ['village', 'nuoding'],
  ['nuoding', 'fasinuo'],
  ['nuoding', 'sotuo'],
  ['fasinuo', 'bodi'],
  ['bodi', 'xierweisi'],
  ['bodi', 'wenchesite'],
  ['sotuo', 'xierweisi'],
  ['sotuo', 'gengxin'],
  ['sotuo', 'wuhun'],
  ['xierweisi', 'tiandou'],
  ['xierweisi', 'gengxin'],
  ['wenchesite', 'tiandou'],
  ['wenchesite', 'longxing'],
  ['tiandou', 'longxing'],
  ['tiandou', 'forest'],
  ['longxing', 'forest'],
  ['gengxin', 'halide'],
  ['gengxin', 'wuhun'],
  ['halide', 'xingluo'],
  ['wuhun', 'forest'],
  ['wuhun', 'xingluo'],
  ['forest', 'xingluo'],
  ['forest', 'benlang'],
  ['xingluo', 'benlang'],
  ['xingluo', 'tianxing'],
  ['benlang', 'tianxing'],
]);

function worldMapTown(id) {
  const location = LOCS.find((entry) => entry.id === id);
  const point = WORLD_MAP_TOWNS[id];
  return location && point ? { ...location, ...point } : null;
}

function worldRoute(from, to) {
  if (from === to) return [from];
  const queue = [[from]],
    visited = new Set([from]);
  while (queue.length) {
    const path = queue.shift(),
      current = path.at(-1);
    for (const edge of WORLD_ROUTES) {
      const next = edge[0] === current ? edge[1] : edge[1] === current ? edge[0] : null;
      if (!next || visited.has(next)) continue;
      const route = [...path, next];
      if (next === to) return route;
      visited.add(next);
      queue.push(route);
    }
  }
  return [];
}

function worldRouteText(from, to) {
  return worldRoute(from, to)
    .map((id) => LOCS.find((location) => location.id === id)?.name || id)
    .join(' → ');
}
