// 魂师阶段与六系共用同一套基础属性；具体攻防数值是游戏化标定，不是原著数值。
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const round1 = (value) => Math.round(value * 10) / 10;
/** 按原著的十级境界边界归档，缺少魂环时不能提前得到下一境界的完整成长。 */

function soulStageIndex(level, rings = 9) {
  return Math.min(9, Math.max(0, Math.floor((level - 1) / 10)), rings);
}

function baseSoulStats(level, rings = 9) {
  const index = soulStageIndex(level, rings);
  const stage = SOUL_STAGES[index];
  const next = SOUL_STAGES[index + 1];
  const progress = clamp((level - stage.level) / 10, 0, 1);
  const stats = {
    stage: stage.name,
    stageIndex: index,
  };
  for (const key of ['hp', 'attack', 'defense', 'speed', 'mp']) {
    stats[key] = Math.round(
      next
        ? stage[key] + (next[key] - stage[key]) * progress
        : stage[key] * (1 + progress * (key === 'speed' ? 0.2 : 0.8)),
    );
  }
  return stats;
}
/** NPC、玩家和魂兽使用相同的等级/系别基线，不再把同行强度缩放到玩家攻击。 */

function soulStats(level, type, rings = 9) {
  const base = baseSoulStats(level, rings);
  const profile = TYPES[type] || TYPES['强攻'];
  const stats = {
    ...base,
    hp: Math.round(base.hp * profile.hp),
    mp: Math.round(base.mp * profile.mp),
    attack: Math.round(base.attack * profile.atk),
    defense: Math.round(base.defense * profile.def),
    speed: Math.round(base.speed * profile.speed),
  };
  stats.accuracy = Math.min(0.995, 0.86 + (stats.speed / (stats.speed + 150)) * 0.12);
  stats.dodge = Math.min(0.4, 0.05 + (stats.speed / (stats.speed + 180)) * 0.28);
  stats.crit = 0.08 + (type === '敏攻' ? 0.07 : 0);
  return stats;
}

function brainForType(type) {
  return (
    {
      强攻: 'bruiser',
      敏攻: 'swift',
      控制: 'control',
      防御: 'armored',
      辅助: 'healer',
      食物: 'provisioner',
    }[type] || 'balanced'
  );
}

function createCompanion(npc, strategy = 'balanced') {
  const stats = soulStats(npc.level, npc.type);
  return {
    id: npc.id,
    name: npcDefinition(npc) ? npcDisplayName(npc) : npc.name,
    level: npc.level,
    type: npc.type,
    strategy,
    hp: stats.hp,
    maxHP: stats.hp,
    energy: Number.isFinite(npc.energy)
      ? Math.round(stats.mp * clamp(npc.energy / 100, 0, 1))
      : stats.mp,
    ringCount: npc.rings?.length ?? Math.floor(npc.level / 10),
    maxEnergy: stats.mp,
    attack: isPagoda({ name: npc.spirit }) ? 0 : stats.attack,
    spirit: npc.spirit || '',
    position:
      npc.position ||
      (npc.type === '防御' ? 'front' : ['辅助', '食物'].includes(npc.type) ? 'back' : 'middle'),
    threat: 1,
    rapport: clamp(npc.rapport || 0, 0, 100),
    defense: stats.defense,
    speed: stats.speed,
    accuracy: stats.accuracy,
    dodge: stats.dodge,
    crit: stats.crit,
    lastAction: '准备参战',
  };
}

function companionProtection(npc, targetLevel = s.level) {
  return clamp(0.04 + (npc.level - targetLevel) * 0.003, 0.02, 0.2);
}
