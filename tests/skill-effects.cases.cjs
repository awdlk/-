// 组合效果确实改变所选单位；持续控制只影响命中的敌人。
createState('魂技效果', { spirit: 19, talent: 10, background: 'unknown' });
s.location = 'sotuo';
s.world.tick = 144;
initWorld();
s.level = 30;
s.hp = hpMax();
s.mp = mpMax();
s.gold = 10000;
reserveService('hire', '强攻');
reserveService('hire', '防御');
assert.ok(startBattle('team', 'snake', 0));
const battleForEffects = s.battle;
let targetAlly = battleAllies()[0];
targetAlly.hp = Math.floor(targetAlly.maxHP / 2);
targetAlly.energy = 0;
battleForEffects.supportTarget = targetAlly.id;
const ownHPForEffects = s.hp;
const healerDefinition = SoulSkillRules.validate(
  {
    name: '生息护持',
    flavor: '保护伙伴',
    cost: 28,
    cooldown: 4,
    effects: [
      { type: 'heal', target: 'friendly', value: 0.2, turns: 1 },
      { type: 'shield', target: 'friendly', value: 0.15, turns: 3 },
      { type: 'energy', target: 'friendly', value: 0.1, turns: 1 },
    ],
  },
  { years: 10000 },
).skill;
const targetHPForEffects = targetAlly.hp;
castGeneratedSoulSkill({ definition: healerDefinition }, battleForEffects, 100);
assert.ok(targetAlly.hp > targetHPForEffects);
assert.ok(targetAlly.shield > 0);
assert.ok(targetAlly.energy > 0);
assert.equal(s.hp, ownHPForEffects);
TestGame.withRandom(0, () => {
  const binderDefinition = SoulSkillRules.validate(
    {
      name: '缚影',
      flavor: '牵制敌人',
      cost: 28,
      cooldown: 4,
      effects: [{ type: 'bind', target: 'enemy', value: 0.7, turns: 2 }],
    },
    { years: 10000 },
  ).skill;
  selectEnemy(battleForEffects, 'enemy-1');
  castGeneratedSoulSkill({ definition: binderDefinition }, battleForEffects, 100);
  assert.equal(battleForEffects.generatedBind, 2);
  saveEnemy(battleForEffects);
  selectEnemy(battleForEffects, 'enemy-0');
  assert.ok(!battleForEffects.generatedBind);
  for (const foe of battleForEffects.enemies) foe.nextMove = 'charge';
  selectEnemy(battleForEffects, 'enemy-0');
  battleForEffects.nextMove = 'charge';
  runEnemyTeam(battleForEffects, true, false, null, 'guard');
  saveEnemy(battleForEffects);
  assert.equal(battleForEffects.enemies[1].generatedBind, 1);
  assert.ok(battleForEffects.enemies[0].enemyHistory.includes('charge'));
  assert.ok(!battleForEffects.enemies[1].enemyHistory.includes('charge'));
  // 小舞的魅惑/腰弓依赖已有环数，真实消耗额外精力并进入自身冷却。
  s.battle = null;
  s.event = null;
  s.location = 'nuoding';
  const xiaowuForEffects = s.npcs.xiaowu;
  xiaowuForEffects.location = 'nuoding';
  xiaowuForEffects.level = 20;
  xiaowuForEffects.favor = 80;
  xiaowuForEffects.rapport = 80;
  xiaowuForEffects.energy = 50;
  xiaowuForEffects.rings = [{ years: 100 }, { years: 600 }];
  assert.ok(invite('xiaowu', 'friend'));
  assert.ok(startBattle('spar'));
  const dancingAlly = battleAllies()[0];
  assert.equal(dancingAlly.energy, Math.round(dancingAlly.maxEnergy * 0.5));
  s.battle.nextMove = 'heavy';
  s.battle.max = s.battle.hp = 1e7;
  companionTurn(s.battle);
  assert.ok(dancingAlly.npcCooldowns.charm > s.battle.turn);
  assert.ok(s.battle.generatedBind > 0);
});
console.log(
  'SKILL EFFECTS PASS: friend heal/shield/energy, per-enemy control, XiaoWu skill and energy',
);
