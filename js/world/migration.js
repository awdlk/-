// v9 保留玩家、小舞和已定型魂技；新增人物按当前世界年份补齐离屏成长。
function catchUpNewNPC(n, targetTick) {
  const savedWorld = {
    tick: s.world.tick,
    year: s.world.year,
    actionInYear: s.world.actionInYear,
  };
  const savedBattle = s.battle;
  s.battle = null;
  const simulatedTicks = Math.min(Math.max(0, targetTick), 2400);
  try {
    n.lastTick = -1;
    for (let tick = 0; tick <= simulatedTicks; tick++) {
      setWorldTime(tick);
      stepNPCLifecycle(n);
    }
    setWorldTime(targetTick);
    n.age = npcAge(n);
    applyNPCTimeline(n);
    n.lastTick = targetTick;
  } finally {
    // 即使某个人物的历史数据出错，也不能把玩家停留在补算中的年份。
    s.battle = savedBattle;
    Object.assign(s.world, savedWorld);
  }
}

function normalizeCurrentSave() {
  const revision = s.rulesRev || 2;
  const previousAge = s.age;
  const previousStep = s.yearStep;
  const existingNPCIds = new Set(Object.keys(s.npcs || {}));
  const previousNeed = legacyYearNeed(revision, s.talent);

  if (revision < 8) {
    cancelPartyReservations();
    s.party = null;
    s.squad = null;
    s.socialOffer = null;
    s.mentor = null;
  }

  normalizeV7Save();

  // 旧存档没有地图焦点；无效焦点回到玩家所在地，避免地图详情为空。
  if (!worldMapTown(s.mapFocus)) s.mapFocus = worldMapTown(s.location) ? s.location : 'village';

  if (revision < 8) {
    const yearLength = WORLD_CALENDAR.actionsPerYear;
    const step = clamp(Math.floor((previousStep / previousNeed) * yearLength), 0, yearLength - 1);
    const targetTick = Math.max(0, (previousAge - 6) * yearLength + step);
    s.world = {
      version: 1,
      ...worldTimeAt(targetTick),
      actionsPerYear: yearLength,
      events: [],
    };
    s.npcs = {};
    existingNPCIds.clear();
  } else {
    initWorld();
  }

  const targetTick = s.world.tick;
  initNPCs();

  const previousMigrating = AI_CLIENT.migrating,
    previousSilent = NPC_RUNTIME.silent;
  AI_CLIENT.migrating = true;
  NPC_RUNTIME.silent = true;
  try {
    for (const character of CHARACTER_LIST) {
      const n = s.npcs[character.id];
      if (!existingNPCIds.has(character.id)) catchUpNewNPC(n, targetTick);
    }
  } finally {
    NPC_RUNTIME.silent = previousSilent;
    AI_CLIENT.migrating = previousMigrating;
  }

  setWorldTime(targetTick);
  initNPCs();

  if (revision < 9)
    log(
      '规则更新：重要人物系统已扩展为 26 人。旧人物进度保留；新人物按当前世界年份补齐成长，原作路线只作为可被干预的默认倾向。',
      'level',
    );

  // 旧错误低年限泰坦巨猿记录换为普通巨力猿，不凭空赠送万年或十万年魂环。
  const items = [
    ...s.rings,
    ...(s.pendingRing ? [s.pendingRing] : []),
    ...(s.absorption?.kind === 'ring' ? [s.absorption.item] : []),
    ...s.bones,
  ];
  for (const item of items)
    if (item.beastId === 'titan' && item.years < 10000) {
      item.beastId = 'ape';
      if (item.source?.includes('泰坦巨猿'))
        item.source = item.source.replace('泰坦巨猿', '巨力猿');
    }

  if (
    s.battle &&
    ['hunt', 'escort'].includes(s.battle.kind) &&
    s.battle.beastId === 'titan' &&
    ringYears(s.rings.length, s.battle.tier) < 10000
  ) {
    s.battle.beastId = 'ape';
    s.battle.name = '巨力猿';
  }

  normalizeStoredSoulSkills();
  s.rulesRev = 9;
}
