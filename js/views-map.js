// 实时大陆地图：显示玩家、重要人物、可交互城镇和当前规划路线。
function mapNPCsAt(id) {
  return Object.values(s.npcs || {}).filter((npc) => npc.active !== false && npc.location === id);
}

function mapTravelLabel(location) {
  return travelBlockReason(location) || '沿路线前往 · ' + location.cost + ' 金魂币';
}

function mapRouteLines(focus) {
  const activeRoute = worldRoute(s.location, focus),
    activeEdges = new Set();
  for (let index = 1; index < activeRoute.length; index++)
    activeEdges.add([activeRoute[index - 1], activeRoute[index]].sort().join(':'));
  return WORLD_ROUTES.map(([from, to]) => {
    const a = WORLD_MAP_TOWNS[from],
      b = WORLD_MAP_TOWNS[to],
      active = activeEdges.has([from, to].sort().join(':'));
    return (
      '<line class="map-road ' +
      (active ? 'active' : '') +
      '" x1="' +
      a.x * 10 +
      '" y1="' +
      a.y * 9 +
      '" x2="' +
      b.x * 10 +
      '" y2="' +
      b.y * 9 +
      '"></line>'
    );
  }).join('');
}

function mapIllustration(focus) {
  return (
    '<svg class="world-map-art" viewBox="0 0 1000 900" role="img" aria-label="斗罗大陆交互地图">' +
    '<defs><pattern id="map-grain" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="5" cy="6" r="1"/><circle cx="20" cy="17" r=".7"/></pattern><symbol id="mount" viewBox="0 0 50 30"><path d="M2 28 17 8l8 11L34 3l14 25Z"/><path d="m12 15 5-7 4 6m8-3 5-8 6 12"/></symbol></defs>' +
    '<rect width="1000" height="900" class="map-ocean"/><path class="map-land" d="M35 35 190 18 280 54 382 24 486 55 575 28 674 48 762 22 925 62 965 150 934 245 970 345 932 438 966 542 935 660 960 782 878 868 746 850 642 878 548 842 429 875 326 850 207 882 82 836 38 725 68 618 31 505 62 397 30 292 62 194Z"/>' +
    '<path class="map-region north" d="M52 55 490 48 600 78 920 70 938 403 743 438 605 410 498 453 340 412 194 451 62 397Z"/>' +
    '<path class="map-region forest" d="M82 395 240 415 354 392 490 438 605 402 744 430 910 410 900 548 742 568 606 542 475 580 328 548 190 575 70 530Z"/>' +
    '<path class="map-region south" d="M70 525 203 560 330 535 472 574 610 535 745 562 913 532 936 790 855 850 730 830 625 866 525 830 418 860 302 830 190 864 80 818Z"/>' +
    '<path class="map-river" d="M496 45c-38 80 35 107-8 171s25 105-8 167 38 102 4 165"/><path class="map-river" d="M66 278c92 12 92 58 171 42s99-5 132 58"/><path class="map-river" d="M515 300c84 24 109-12 171 25s95 22 150 4"/><path class="map-river" d="M213 593c83-37 132 45 204 10s116 11 151 62"/><path class="map-river" d="M622 568c-35 68 24 104-7 169s25 76 7 126"/>' +
    '<g class="map-mountains"><use href="#mount" x="195" y="80" width="90"/><use href="#mount" x="350" y="30" width="100"/><use href="#mount" x="610" y="56" width="105"/><use href="#mount" x="742" y="92" width="110"/><use href="#mount" x="215" y="485" width="100"/><use href="#mount" x="355" y="510" width="110"/><use href="#mount" x="570" y="515" width="110"/><use href="#mount" x="690" y="490" width="95"/><use href="#mount" x="145" y="735" width="100"/><use href="#mount" x="320" y="760" width="105"/><use href="#mount" x="700" y="735" width="115"/></g>' +
    '<g class="map-labels"><text x="420" y="160">天斗帝国</text><text x="425" y="490">星斗大森林</text><text x="450" y="735">星罗帝国</text><text x="735" y="270" class="minor">金蓝江</text><text x="520" y="610" class="minor">星斗大山脉</text><text x="785" y="790" class="minor">天星高原</text><text x="120" y="190" class="minor">法斯诺行省</text><text x="700" y="165" class="minor">古雷王国</text></g>' +
    '<g class="map-roads">' +
    mapRouteLines(focus) +
    '</g></svg>'
  );
}

function mapTownButtons(focus) {
  return Object.entries(WORLD_MAP_TOWNS)
    .map(([id, point]) => {
      const location = worldMapTown(id),
        npcs = mapNPCsAt(id),
        current = id === s.location,
        selected = id === focus;
      return (
        '<button class="map-town ' +
        (current ? 'current ' : '') +
        (selected ? 'selected' : '') +
        '" style="left:' +
        point.x +
        '%;top:' +
        point.y +
        '%" data-map-town="' +
        id +
        '" aria-label="查看' +
        esc(location.name) +
        '"><i></i><b>' +
        esc(location.name) +
        '</b>' +
        (npcs.length ? '<small>' + npcs.length + ' 人</small>' : '') +
        '</button>'
      );
    })
    .join('');
}

function mapLocationDetail(location) {
  const npcs = mapNPCsAt(location.id),
    route = worldRouteText(s.location, location.id),
    ecology = ecologyForLocation(location.id),
    localBeasts = beastsInRegion(location.id),
    features = [
      location.arena ? '大斗魂场' : '当地切磋',
      location.hunt ? '可猎第 1–' + location.hunt + ' 魂环' : '不开放猎魂',
      marketCity(location.id).auction ? '拍卖行' : '城镇商铺',
    ];
  return (
    '<section class="map-location-detail"><span class="eyebrow">' +
    esc(location.region) +
    '</span><h3>' +
    esc(location.name) +
    (location.id === s.location ? ' · 当前所在地' : '') +
    '</h3><p>' +
    esc(location.desc) +
    '</p><div class="map-feature-list">' +
    features.map((feature) => '<span>' + esc(feature) + '</span>').join('') +
    '</div><p class="map-route-copy"><b>规划路线：</b>' +
    esc(route || '暂无道路记录') +
    '</p><p><b>当地生态：</b>' +
    esc(ecology.name) +
    '，记录 ' +
    localBeasts.length +
    ' 种魂兽<br><span class="muted">' +
    localBeasts
      .slice(0, 6)
      .map((beast) => esc(beast.name))
      .join('、') +
    (localBeasts.length > 6 ? '等' : '') +
    '</span>' +
    '</p><p><b>当地重要人物：</b>' +
    (npcs.length ? npcs.map((npc) => esc(npcDisplayName(npc))).join('、') : '暂未发现') +
    '</p>' +
    (location.id === s.location
      ? '<div class="inline-buttons map-local-actions"><button data-screen="journey">当地行动</button><button data-screen="market">进入商铺</button><button data-screen="social">查看人物</button></div>'
      : '<button class="primary" data-travel="' +
        location.id +
        '" ' +
        (!canTravel(location) ? 'disabled' : '') +
        '>' +
        mapTravelLabel(location) +
        '</button>') +
    '</section>'
  );
}

function mapHTML() {
  const focus = worldMapTown(s.mapFocus)?.id || s.location,
    location = worldMapTown(focus) || worldMapTown(s.location),
    travelingNPCs = Object.values(s.npcs || {}).filter((npc) => npc.travel).length;
  return (
    '<div class="section-heading"><div><span class="eyebrow">LIVE CONTINENT MAP</span><h2>斗罗大陆实时地图</h2></div><strong>' +
    esc(worldDate()) +
    '</strong></div><p class="intro">地图依据大陆城镇、帝国边界、山脉与森林重新绘制。点击城镇查看当地功能、重要人物与路线；旅行计 1 次经历，世界中的人物会同时继续行动。</p><div class="map-live-status"><span><i class="player-dot"></i>你在 ' +
    esc(loc().name) +
    '</span><span>同地重要人物 ' +
    mapNPCsAt(s.location).length +
    ' 人</span><span>行旅中的人物 ' +
    travelingNPCs +
    ' 人</span><span>已解锁城镇 ' +
    LOCS.filter((entry) => !locationUnlockReason(entry)).length +
    ' / ' +
    LOCS.length +
    '</span></div><div class="world-map-layout"><div class="world-map-scroll"><div class="world-map-board">' +
    mapIllustration(focus) +
    mapTownButtons(focus) +
    '</div><div class="map-legend"><span><i class="current"></i>当前位置</span><span><i class="selected"></i>查看中</span><span><i class="route"></i>规划路线</span></div></div>' +
    mapLocationDetail(location) +
    '</div>'
  );
}
