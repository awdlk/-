// 人物书只描述角色；s.npcs 只保存会随世界改变的运行状态。
const NPC_RUNTIME = { silent: false };

function npcDefinition(npcOrId) {
  const id = typeof npcOrId === 'string' ? npcOrId : npcOrId?.id;
  return CHARACTERS[id] || null;
}
function npcAge(n) {
  return s.world.year - n.birthYear;
}
function npcProfile(n) {
  return CharacterBook.resolveProfile(n.id, npcAge(n), n.storyFlags || {});
}
function npcDisplayName(n) {
  return npcProfile(n)?.name || n.name;
}

function createNPC(character) {
  const game = character.gameplay;
  const ringCount = Math.min(9, Math.floor(game.initialLevel / 10));
  return {
    id: character.id,
    name: character.name,
    birthYear: game.birthYear,
    age: -game.birthYear,
    spirit: game.spirit,
    type: game.type,
    talent: game.talent,
    level: game.initialLevel,
    exp: 0,
    energy: game.initialEnergy,
    maxEnergy: 100,
    knowledge: 0,
    role: '重要人物',
    personality: character.baseProfile.corePersonality[0] || '沉稳',
    location: game.initialLocation,
    academy: null,
    stage: game.initialStage,
    goal: character.baseProfile.goals[0] || '继续自己的生活',
    mood: game.initialMood,
    active: game.active,
    favor: 0,
    rapport: 0,
    rings: game.ringYears.slice(0, ringCount).map((years, index) => ({
      years,
      skill: game.ringNames[index] || '第 ' + (index + 1) + ' 魂技',
      source: game.selfCondensesRings ? 'self' : 'offscreen',
    })),
    memories: [],
    dialogue: [],
    storyFlags: {},
    completedEvents: [],
    externalBonds: {},
    route: 'baseline',
    lastAction: '按自己的人生节奏生活',
    lastTick: -1,
    busyUntil: 0,
    revision: 0,
    met: false,
  };
}

function normalizeNPC(n, character) {
  const game = character.gameplay;
  n.id = character.id;
  n.name = character.name;
  n.birthYear = game.birthYear;
  n.age = npcAge(n);
  n.spirit ||= game.spirit;
  n.type = TYPES[n.type] ? n.type : game.type;
  n.talent = Number.isFinite(n.talent) ? n.talent : game.talent;
  n.level = clamp(Math.floor(Number(n.level) || game.initialLevel), 1, game.maxLevel);
  n.exp = Math.max(0, Number(n.exp) || 0);
  n.rings ||= [];
  n.completedEvents ||= [];
  n.storyFlags ||= {};
  n.externalBonds ||= {};
  n.memories ||= [];
  n.dialogue ||= [];
  n.energy = Number.isFinite(Number(n.energy))
    ? clamp(Number(n.energy), 0, 100)
    : game.initialEnergy;
  n.maxEnergy = 100;
  n.favor = clamp(Number(n.favor) || 0, 0, 100);
  n.rapport = clamp(Number(n.rapport) || 0, 0, 100);
  n.route ||= 'baseline';
  n.revision = Math.max(0, Number(n.revision) || 0);
  const profile = npcProfile(n);
  n.active = profile?.active ?? game.active;
  n.goal = profile?.goals?.[0] || n.goal || '继续自己的生活';
  n.personality = profile?.corePersonality?.[0] || n.personality;
  return n;
}

function initNPCs() {
  initWorld();
  s.npcs ||= {};
  for (const character of CHARACTER_LIST) {
    if (!s.npcs[character.id]) s.npcs[character.id] = createNPC(character);
    normalizeNPC(s.npcs[character.id], character);
  }
  for (const id of Object.keys(s.npcs)) if (!CHARACTERS[id]) delete s.npcs[id];
  s.social = CHARACTER_LIST.map((character) => s.npcs[character.id]);
  ensureSect();
}

function npcAvailable(n) {
  return (
    !!n &&
    n.active !== false &&
    !n.travel &&
    !(n.condensing > 0) &&
    !(n.injuredUntil > s.total) &&
    n.location === s.location
  );
}
function npcTrainingNeed(n) {
  return 120 + n.level * 12;
}
function gainNPCExperience(n, xp) {
  const game = npcDefinition(n).gameplay;
  if (n.level >= game.maxLevel) return;
  n.exp = Math.min((n.exp || 0) + Math.max(0, Math.round(xp)), npcTrainingNeed(n) * 2);
  while (n.level < game.maxLevel && n.exp >= npcTrainingNeed(n)) {
    if (n.rings.length < Math.floor(n.level / 10)) break;
    n.exp -= npcTrainingNeed(n);
    n.level++;
  }
}
function markNPCJointAction(n, action) {
  n.busyUntil = s.world.tick + 1;
  n.lastAction = action;
  n.revision++;
  rememberNPC(n, action, 2);
}

function tickNPCs() {
  initNPCs();
  const active = [];
  for (const n of Object.values(s.npcs)) {
    if (!stepNPCLifecycle(n)) continue;
    if (n.active !== false && !n.travel && !n.condensing) active.push(n);
  }
  // 轮换调用，避免 26 人在同一世界刻同时消耗模型额度。
  if (!NPC_RUNTIME.silent && active.length && s.world.tick % 12 === 0)
    queueNPCDecision(active[Math.floor(s.world.tick / 12) % active.length]);
}

// 日常推进与新人物历史补算共用同一顺序，防止人物被重复结算。
function stepNPCLifecycle(n) {
  if (n.lastTick === s.world.tick) return false;
  n.age = npcAge(n);
  n.lastTick = s.world.tick;
  n.revision++;
  applyNPCTimeline(n);
  stepNPCTravel(n);
  runNPCRoutine(n);
  return true;
}

function npcPublicContext(n) {
  return {
    id: n.id,
    age: npcAge(n),
    level: n.level,
    energy: n.energy,
    mood: n.mood,
    location: n.location,
    stage: n.stage,
    goal: n.goal,
    route: n.route,
    relationship: n.favor,
    rapport: n.rapport,
    relationships: { ...n.externalBonds },
    date: worldDate(),
    player: { name: s.name, age: s.age, level: s.level, spirit: soul().name, type: soul().type },
    memories: relevantNPCMemories(n),
    dialogue: (n.dialogue || []).slice(-6),
    flags: { ...n.storyFlags, met: n.met },
  };
}
