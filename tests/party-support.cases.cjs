// 纯辅助、阵型、共同经历与邀请必须真实改变玩法。
function partyScene(spirit = 19, level = 20) {
  TestGame.battlePlayer({ spirit, level, ringCount: Math.floor((level - 1) / 10) });
  // 固定日程，使战斗检查独立于人物生命周期场景。
  s.npcs.xiaowu.completedEvents = XIAOWU.timeline.map((event) => event.id);
  return s;
}
assert.equal(aptitude(6), 1);
assert.equal(aptitude(10), 1.4);
assert.equal(aptitude(20), 2);
for (let talent = 11; talent <= 19; talent++) {
  assert.equal(validInnate(talent), false);
  partyScene();
  const state = s;
  assert.equal(createState('无效', { spirit: 19, talent }), false);
  assert.equal(s, state);
}
for (const spirit of SPIRITS)
  for (let i = 0; i < 100; i++)
    assert.ok(validInnate(rollTalent({ spirit: spirit.id, customSoul: null })));
partyScene();
s.rulesRev = 6;
s.talent = 15;
s.level = 47;
const oldAge = s.age;
assert.ok(validState(s));
normalizeCurrentSave();
assert.equal(s.talent, 10);
assert.equal(s.level, 47);
assert.equal(s.age, oldAge);
let loaded = JSON.stringify(s);
normalizeCurrentSave();
assert.equal(JSON.stringify(s), loaded);
const custom = customBackground(
  '<测试背景>',
  '自定义故事',
  888,
  4,
  { train: 0.2, hp: -0.1 },
  'glazed',
);
assert.ok(custom);
createState('自定义', { spirit: 19, talent: 6, background: custom });
assert.equal(s.gold, 888);
assert.equal(bgMod('train'), 0.2);
assert.equal(sectAffiliation(), 'glazed');
TestGame.roundTripSave();
assert.equal(background().name, '<测试背景>');
assert.equal(customBackground('错误', '', 50, 0, { train: Infinity }), null);
const seven = SPIRITS.find((p) => p.name === '七宝琉璃塔').id,
  nine = SPIRITS.find((p) => p.name === '九宝琉璃塔').id;
for (const id of [seven, nine]) {
  partyScene(id, 40);
  assert.equal(SPIRITS[id].atk, 0);
  assert.equal(playerAtk(), 0);
  for (let index = 0; index < (id === seven ? 7 : 9); index++)
    for (const beast of BEASTS) {
      const skill = ringSkill({ beastId: beast.id, years: 1000, tier: 1 }, index);
      assert.equal(skill.factor, 0);
      assert.equal(skill.effect, 'pagoda');
      assert.ok(skill.desc);
      if (index !== 6) assert.equal(skill.skill, PAGODA_SKILLS[index].skill);
    }
  assert.ok(
    ringSkill({ beastId: 'tiger', years: 1500, tier: 1 }, 0).cost <
      ringSkill({ beastId: 'snake', years: 500, tier: 1 }, 0).cost,
  );
  assert.equal(startBattle('spar'), false);
}
partyScene(seven, 79);
s.rings = Array.from({ length: 7 }, (_, i) => ({
  beastId: 'tiger',
  years: BASE_YEARS[i],
  tier: 1,
}));
xpGain(1e9);
assert.equal(s.level, 79);
addPlant('tulip');
assert.ok(startAbsorption('plant', 'tulip'));
TestGame.withRandom(0, () => {
  while (s.absorption) absorptionStep();
});
assert.equal(soul().name, '九宝琉璃塔');
assert.equal(soulLevelCap(), 99);
// 三个独立服务合约、容量和逐人退款。
partyScene();
const initialGold = s.gold;
for (const type of ['强攻', '防御', '控制']) assert.ok(reserveService('hire', type));
assert.equal(partyMembers().length, 3);
assert.equal(reserveService('hire', '敏攻'), false);
assert.ok(dismissParty(partyMembers()[1].npcId));
assert.equal(partyMembers().length, 2);
assert.ok(dismissParty());
assert.equal(s.gold, initialGold);
// Buff first, allied attack second; pure towers cannot smuggle attack through the attack or damage helper.
partyScene(seven, 40);
assert.ok(reserveService('hire', '强攻'));
let fighter = partyNPCs()[0];
fighter.level = 41;
assert.ok(startBattle('spar'));
let battle = s.battle;
let ally = battleAllies()[0];
battle.hp = battle.max = 1e8;
battle.supportTarget = ally.id;
battle.nextMove = 'charge';
TestGame.withRandom(0, () => {
  assert.equal(combat('attack'), false);
  assert.equal(combat('innate'), false);
  assert.equal(hurtEnemy(10000), 0);
  let before = battle.hp;
  assert.ok(combat('skill', 0));
  const boosted = before - battle.hp;
  assert.ok(supportValue(battle, ally.id, 'strength') > 0);
  assert.ok(
    battle.messages.findIndex((m) => m.includes('力量增幅 →')) <
      battle.messages.findIndex((m) => m.includes('协击')),
  );
  battle.supportBuffs = [];
  before = battle.hp;
  companionTurn(battle);
  const plain = before - battle.hp;
  assert.ok(boosted > plain * 1.45);
  assert.equal(playerAtk(), 0);
});
// Front line cannot be bypassed by ordinary attacks; guarding catches a rush; binding removes this protection.
partyScene(seven, 30);
reserveService('hire', '防御');
reserveService('hire', '强攻');
startBattle('spar');
battle = s.battle;
const guardian = battleAllies().find((a) => a.type === '防御');
guardian.strategy = 'protect';
battle.playerPosition = 'back';
battle.nextMove = 'strike';
battle.enemyTarget = 'player';
TestGame.withRandom(0.5, () => {
  battle.insightTurns = 0;
  battle.accuracy = 0.995;
  let hp = s.hp;
  let guardHP = guardian.hp;
  hurtPlayer(100);
  assert.equal(s.hp, hp);
  assert.ok(guardian.hp < guardHP);
  battle.nextMove = 'quick';
  battle.enemyTarget = 'player';
  guardHP = guardian.hp;
  hurtPlayer(100);
  assert.equal(s.hp, hp);
  assert.ok(guardian.hp < guardHP);
  guardian.bound = 1;
  battle.enemyTarget = 'player';
  hurtPlayer(100);
  assert.ok(s.hp < hp);
});
// Four simultaneous targets exceed Seven's capacity; Nine can cover all, with a higher actual cost.
partyScene(seven, 40);
for (const type of ['强攻', '防御', '控制']) reserveService('hire', type);
startBattle('spar');
battle = s.battle;
for (const a of battleAllies()) applySupport(battle, a.id, 'strength', 0.5, 3);
battle.supportTarget = 'player';
assert.equal(canCastPagoda(ringSkill(s.rings[0], 0)), false);
s.spirit = nine;
let oneCost = ringSkill(s.rings[0], 0).cost;
battle.supportTarget = 'all';
let group = ringSkill(s.rings[0], 0);
assert.ok(group.cost > oneCost);
assert.ok(canCastPagoda(group));
castPagoda(group);
assert.equal(new Set(battle.supportBuffs.map((v) => v.targetId)).size, 4);
// Healing target works independently of the caster's own health.
s.spirit = 14;
ally = battleAllies()[0];
ally.hp = Math.floor(ally.maxHP * 0.5);
battle.supportTarget = ally.id;
const hpBefore = ally.hp;
const ownBefore = s.hp;
castFriendlySkill(ringSkill({ beastId: 'deer', years: 1000, tier: 1 }, 0), battle);
assert.ok(ally.hp > hpBefore);
assert.equal(s.hp, ownBefore);
// Shared growth, anti-gift spam, favors and squad persistence across travel/load.
partyScene(19, 15);
let friend = nearbyContacts()[0];
let experience = s.exp;
assert.ok(jointAction(friend.id, 'train'));
assert.ok(s.exp > experience);
assert.ok(friend.exp > 0);
assert.ok(friend.rapport > 0);
s.event = null;
let favor = friend.favor;
socialAction(friend.id, 'gift');
assert.equal(friend.favor, favor + 2);
s.event = null;
socialAction(friend.id, 'gift');
assert.equal(friend.favor, favor + 2);
s.event = null;
assert.ok(jointAction(friend.id, 'help'));
assert.equal(friend.favorsOwed, 1);
s.event = null;
assert.equal(jointAction(friend.id, 'help'), false);
friend.favor = 80;
friend.rapport = 80;
assert.ok(invite(friend.id, 'friend'));
assert.ok(formSquad('琉璃星火'));
assert.ok(gatherSquad());
assert.equal(partyMembers().length, 1);
TestGame.roundTripSave();
assert.equal(s.squad.name, '琉璃星火');
assert.ok(s.party.fixed, 'load must preserve squad reservation identity');
// The zero-gold pure support has a real first-ring path.
partyScene(seven, 10);
s.gold = 0;
s.rings = [];
s.hp = hpMax();
s.mp = mpMax();
assert.ok(temporaryParty());
assert.ok(startBattle('hunt', 'tiger', 0));
let limit = 0;
while (s.battle && limit++ < 200) combat(s.hp <= 0 ? 'wait' : 'guard');
assert.ok(limit < 200);
assert.ok(s.pendingRing, 'temporary hunt should obtain a ring');
assert.equal(s.pendingRing.protection, 0);
// 小舞自行取得魂环，不接受猎杀魂兽的个人委托。
partyScene(19, 20);
assert.equal(npcQuest(s.npcs.xiaowu).kind, 'supply');
assert.equal(beginNPCQuest(s.npcs.xiaowu), false);
// Independent enemy actors: selecting targets is free; defeating one enemy does not end the whole battle.
partyScene(nine, 30);
s.location = 'sotuo';
ensureContacts();
for (const type of ['强攻', '防御', '控制']) {
  reserveService('hire', type);
  partyNPCs().at(-1).level = 35;
}
assert.ok(startBattle('team', 'snake', 0));
battle = s.battle;
assert.equal(battle.enemies.length, 3);
let turn = battle.turn,
  energy = s.mp;
selectEnemy(battle, 'enemy-1');
assert.equal(battle.turn, turn);
assert.equal(s.mp, energy);
battle.hp = 0;
assert.equal(allEnemiesDefeated(battle), false);
assert.ok(ensureLivingEnemy(battle));
for (const e of battle.enemies) if (e.hp > 0) e.nextMove = 'charge';
selectEnemy(battle, battle.enemyId);
battle.nextMove = 'charge';
saveEnemy(battle);
runEnemyTeam(battle, true, false, null, 'guard');
saveEnemy(battle);
assert.ok(battle.enemies.filter((e) => e.hp > 0).every((e) => e.enemyHistory.includes('charge')));
const enemySnapshot = JSON.stringify(battle.enemies);
TestGame.roundTripSave();
assert.equal(JSON.stringify(s.battle.enemies), enemySnapshot);
// Sect background is a social resource, not only stat modifiers.
createState('宗门', { spirit: seven, talent: 6, background: 'glazed_heir' });
assert.ok(s.sect);
assert.equal(s.social.length, CHARACTER_LIST.length);
assert.ok(sectAction('guard', 'glazed-guard'));
assert.ok(partyNPCs()[0].level >= 51);
assert.equal(sectAction('guard', 'glazed-shield'), false);
dismissParty();
assert.equal(s.sect.contribution, 0);
console.log(
  'PARTY / SUPPORT PASS: innate/background/pagoda/formation/squad/quests/enemy team/sect',
);

partyScene(nine, 40);
s.location = 'sotuo';
ensureContacts();
s.rings = Array.from({ length: 4 }, (_, i) => ({
  beastId: 'tiger',
  years: BASE_YEARS[i],
  tier: 1,
}));
s.hp = hpMax();
s.mp = mpMax();
for (const type of ['强攻', '敏攻', '防御']) {
  reserveService('hire', type);
  partyNPCs().at(-1).level = 45;
}
startBattle('team', 'snake', 1);
let roundCount = 0;
const winsBefore = s.wins;
while (s.battle && roundCount++ < 180) {
  const b = s.battle;
  b.supportTarget = 'all';
  if (s.hp <= 0) {
    combat('wait');
    continue;
  }
  const usable = [0, 2, 3, 1].find(
    (i) => !(b.cd['ring' + i] > 0) && s.mp >= ringSkill(s.rings[i], i).cost,
  );
  combat(usable === undefined ? 'focus' : 'skill', usable);
}
assert.ok(roundCount < 180, 'team battle must terminate');
assert.ok(s.wins > winsBefore, 'balanced four-person support team should beat the +5 example');
console.log('完整多人斗魂通过：' + roundCount + ' 回合');
