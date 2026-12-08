// 多人斗魂使用独立敌人状态。旧单敌战斗仍沿用 battle 的字段，统一由这些适配函数读取。
const ENEMY_FIELDS = [
  'enemyId',
  'name',
  'style',
  'level',
  'hp',
  'max',
  'atk',
  'defense',
  'speed',
  'accuracy',
  'dodge',
  'crit',
  'brain',
  'energy',
  'maxEnergy',
  'enemyGuard',
  'enemyFocus',
  'generatedBind',
  'enemyPoison',
  'enemyBurn',
  'poisonDamage',
  'burnDamage',
  'armorBreak',
  'breakBonus',
  'nextMove',
  'enemyTarget',
  'intentKnown',
  'readChance',
  'aiCooldown',
  'enemyHistory',
];
function saveEnemy(b) {
  if (!b.enemies) return;
  const foe = b.enemies.find((e) => e.enemyId === b.enemyId);
  if (!foe) return;
  for (const key of ENEMY_FIELDS) foe[key] = b[key];
}
function selectEnemy(b, id) {
  if (!b.enemies) return false;
  saveEnemy(b);
  const foe = b.enemies.find((e) => e.enemyId === id && e.hp > 0);
  if (!foe) return false;
  for (const key of ENEMY_FIELDS) b[key] = foe[key];
  return true;
}
function ensureLivingEnemy(b) {
  if (!b.enemies) return b.hp > 0;
  saveEnemy(b);
  if (b.hp > 0) return true;
  const foe = b.enemies.find((e) => e.hp > 0);
  return foe ? selectEnemy(b, foe.enemyId) : false;
}
function allEnemiesDefeated(b) {
  if (!b.enemies) return b.hp <= 0;
  saveEnemy(b);
  return b.enemies.every((e) => e.hp <= 0);
}
function initEnemyTeam(b) {
  b.teamName = '三人魂师战队 · ' + b.level + ' 级挑战';
  b.enemies = ['防御', '强攻', '控制'].map((type, index) => {
    const p = soulStats(b.level, type);
    return {
      enemyId: 'enemy-' + index,
      name: ['玄甲守卫', '烈刃战魂师', '青藤控制师'][index],
      style: type,
      level: b.level,
      hp: Math.round(p.hp * 0.95),
      max: Math.round(p.hp * 0.95),
      atk: Math.round(p.attack * 0.5),
      defense: p.defense,
      speed: p.speed,
      accuracy: p.accuracy,
      dodge: p.dodge,
      crit: p.crit,
      brain: brainForType(type),
      energy: p.mp,
      maxEnergy: p.mp,
      enemyGuard: false,
      enemyFocus: false,
      enemyPoison: 0,
      enemyBurn: 0,
      armorBreak: 0,
      aiCooldown: {},
      enemyHistory: [],
      nextMove: 'strike',
      enemyTarget: 'player',
      intentKnown: false,
      readChance: 0,
    };
  });
  b.enemyId = null;
  selectEnemy(b, 'enemy-0');
  prepareEnemyRound(b);
}
function prepareEnemyRound(b) {
  if (!b.enemies) {
    b.nextMove = chooseEnemyMove(b);
    readEnemyIntent(b);
    return;
  }
  saveEnemy(b);
  const selected = b.enemyId;
  for (const foe of b.enemies.filter((e) => e.hp > 0)) {
    selectEnemy(b, foe.enemyId);
    b.nextMove = chooseEnemyMove(b);
    readEnemyIntent(b);
    saveEnemy(b);
  }
  if (!selectEnemy(b, selected)) ensureLivingEnemy(b);
}
function tickEnemyDamage(b) {
  const selected = b.enemyId;
  const enemies = b.enemies ? b.enemies.filter((e) => e.hp > 0).map((e) => e.enemyId) : [null];
  for (const id of enemies) {
    if (id) selectEnemy(b, id);
    if (b.enemyPoison > 0) {
      const damage = b.poisonDamage || Math.round(playerAtk() * 0.36);
      b.hp = Math.max(0, b.hp - damage);
      b.enemyPoison--;
      b.messages.push(b.name + '中毒，损失 ' + damage + ' 生命。');
    }
    if (b.enemyBurn > 0) {
      const damage = b.burnDamage || Math.round(playerAtk() * 0.42);
      b.hp = Math.max(0, b.hp - damage);
      b.enemyBurn--;
      b.messages.push(b.name + '灼烧，损失 ' + damage + ' 生命。');
    }
    saveEnemy(b);
  }
  if (b.enemies && !selectEnemy(b, selected)) ensureLivingEnemy(b);
}
function runEnemyTeam(b, guard, stun, controlledId, action) {
  const selected = b.enemyId;
  saveEnemy(b);
  const ids = b.enemies ? b.enemies.filter((e) => e.hp > 0).map((e) => e.enemyId) : [null];
  b.playerHistory.push(action);
  b.playerHistory = b.playerHistory.slice(-6);
  for (const id of ids) {
    if (id) selectEnemy(b, id);
    if (s.hp <= 0 && !battleAllies(b).some((a) => a.hp > 0)) break;
    if (b.enemies) b.messages.push('【' + b.name + '行动】');
    enemyResponse(b, guard, stun && (!id || id === controlledId));
    if (b.armorBreak > 0) b.armorBreak--;
    saveEnemy(b);
  }
  if (b.enemies && !selectEnemy(b, selected)) ensureLivingEnemy(b);
}
