function fresh(t = 10) {
  createState('测试', { spirit: 19, talent: t, background: 'unknown' });
  s.gold = 10000;
  return s;
}
function clearEvent() {
  if (s.event) chooseEvent(false);
}
function completeAbsorption(r = 0) {
  let saved = Math.random;
  Math.random = () => r;
  let count = 0;
  while (s.absorption && count++ < 300) {
    clearEvent();
    absorptionStep();
  }
  clearEvent();
  Math.random = saved;
  assert.ok(count < 300);
  return count;
}
const coefficients = [];
for (let t of [1, 3, 5, 10, 20, 99]) {
  fresh(t);
  assert.equal(yearNeed(), 24);
  for (let i = 0; i < 24; i++) advance(false);
  assert.equal(s.age, 7);
  assert.equal(s.yearStep, 0);
  coefficients.push({ talent: t, coef: talentCoef(), xp: Math.round(trainingBase()) });
}
assert.ok(coefficients.every((v, i) => i === 0 || v.coef > coefficients[i - 1].coef));
fresh(1);
s.level = 20;
s.pendingRing = { beastId: 'snake', years: 400, tier: 1 };
let low = absorptionInfo('ring');
s.talent = 20;
let high = absorptionInfo('ring');
assert.ok(high.chance > low.chance && high.steps < low.steps);
s.talent = 10;
s.level = 10;
let expected = absorptionInfo('ring').steps,
  total = s.total;
assert.ok(startAbsorption('ring'));
assert.equal(s.rings.length, 0);
assert.equal(startTraining(10), false);
assert.equal(startBattle('spar'), false);
assert.equal(completeAbsorption(0), expected);
assert.equal(s.total - total, expected);
assert.equal(s.rings.length, 1);
fresh();
let bone = grantBone(1000, '测试', 'head');
assert.ok(equipBone(bone.id));
assert.equal(equippedBone('head'), null);
completeAbsorption(0.99999);
assert.equal(s.bones.length, 1);
assert.equal(equippedBone('head'), null);
s.effects = [];
assert.ok(equipBone(bone.id));
completeAbsorption(0);
assert.equal(equippedBone('head').id, bone.id);
let before = s.total;
assert.ok(unequipBone('head'));
assert.ok(equipBone(bone.id));
assert.equal(s.total, before);
fresh();
s.level = 30;
for (let plant of HERB_BOOK) {
  s.effects = [];
  addPlant(plant.id);
  let beforeMod = permanentMods();
  assert.ok(startAbsorption('plant', plant.id), plant.id);
  completeAbsorption(0);
  if (plant.kind === 'immortal') {
    addPlant(plant.id);
    assert.equal(startAbsorption('plant', plant.id), false, plant.id + ' repeat');
    assert.ok(s.consumedPlants.includes(plant.id));
  }
}
assert.ok(talentCoef() > 1);
assert.ok(permanentMods().hp > 0.1);
fresh();
s.knowledge = 30;
s.hp = hpMax();
s.mp = mpMax();
startBattle('spar');
let know = s.knowledge;
for (let i = 0; i < 5 && s.battle; i++) {
  s.hp = hpMax();
  s.mp = mpMax();
  combat('observe');
}
assert.equal(s.knowledge, know);
let b = s.battle;
Math.random = () => 0;
readEnemyIntent(b);
assert.equal(b.insightTurns, 3);
assert.equal(b.insightDodge, 0.5);
b.level = s.level + 10;
readEnemyIntent(b);
assert.ok(Math.abs(b.insightDodge - 0.35) < 1e-9);
b.insightTurns = 0;
readEnemyIntent(b);
assert.equal(b.insightTurns, 2);
Math.random = random;
// Measured independent insight dodge really prevents attacks, rather than only changing labels.
b.level = s.level;
b.insightTurns = 3;
b.insightDodge = 0.5;
let misses = 0;
for (let i = 0; i < 5000; i++) {
  s.hp = hpMax();
  hurtPlayer(1);
  if (!b.enemyAttackHit) misses++;
}
assert.ok(misses / 5000 > 0.5 && misses / 5000 < 0.68);
s.battle = null;
fresh();
s.knowledge = 0;
let k0 = studyReward();
s.knowledge = 80;
let k80 = studyReward();
assert.ok(k80.xp > k0.xp && k80.knowledge < k0.knowledge);
for (let i = 0; i < 1000; i++) addKnowledge(1);
assert.ok(s.knowledge <= 300);
assert.ok(s.knowledge < 1000);
fresh();
s.location = 'nuoding';
ensureContacts();
let n = nearbyContacts()[0];
let gold = s.gold;
assert.equal(invite(n.id), false);
assert.equal(invite(n.id, 'pay'), false);
const quote = serviceQuote('hire', '防御');
assert.ok(reserveService('hire', '防御'));
assert.equal(s.gold, gold - quote.gold);
assert.ok(dismissParty());
assert.equal(s.gold, gold);
n.favor = 80;
n.rapport = 80;
assert.ok(invite(n.id));
assert.ok(startBattle('hunt', 'tiger', 0));
assert.equal(s.party, null);
assert.ok(s.battle.companion);
s.battle.turn = 3;
let shield = s.battle.shield;
companionTurn(s.battle);
assert.ok(s.battle.allyGuard > 0);
let sg = s.gold;
s.battle.hp = 0;
winBattle();
assert.ok(s.pendingRing);
assert.equal(s.rings.length, 0);
assert.ok(s.pendingRing.protection > 0);
clearEvent();
let discardAt = s.total;
assert.ok(discardPendingRing());
assert.equal(s.pendingRing, null);
assert.equal(s.total, discardAt);
assert.equal(s.event, null);
assert.equal(discardPendingRing(), false);
fresh();
s.location = 'nuoding';
s.gold = 0;
assert.ok(joinAcademy('nuoding'));
assert.ok(nearbyContacts().length >= 1);
assert.ok(
  nearbyContacts().every((n) => npcDefinition(n)),
  '不再生成固定路人同学或导师',
);
s.gold = 500;
s.academy.contribution = 100;
for (let act of [
  'theory',
  'soul',
  'combat',
  'fitness',
  'specialty',
  'library',
  'task',
  'workstudy',
]) {
  clearEvent();
  if (act === 'soul') s.level = 9;
  let total = s.total;
  assert.ok(academyAction(act), act);
  assert.equal(s.total, total + 1);
}
clearEvent();
s.academy.contribution = 100;
s.academy.rank = 2;
assert.ok(academyAction('tutor'));
assert.equal(academyMentorBonus(), 0.08);
let score = academyRanking().find((x) => x.self).score;
s.academy.courses += 10;
assert.equal(academyRanking().find((x) => x.self).score, score + 20);
s.level = 10;
s.academy.contribution = 100;
assert.ok(academyHunt());
assert.equal(s.battle.tier, 0);
assert.equal(s.battle.companion.type, '防御');
assert.equal(s.academy.contribution, 70);
fresh();
s.level = 90;
s.age = 30;
for (let e of EVENTS) {
  s.event = { id: e.id };
  let count = s.total,
    preview = eventPreview(e);
  assert.ok(!/NaN|undefined/.test(preview), e.id);
  chooseEvent(true);
  assert.equal(s.total, count, e.id);
}
for (let i = 0; i < 100; i++) {
  s.event = null;
  assert.ok(triggerEvent());
  if (s.encounterCount % 10 === 0) assert.ok(EVENTS.find((e) => e.id === s.event.id).rarity >= 3);
}
fresh();
s.rulesRev = 4;
s.knowledge = 1000;
s.yearStep = 19;
s.age = 18;
s.level = 40;
let oldBone = grantBone(1000, '历史', 'head');
s.equipped.head = oldBone.id;
normalizeCurrentSave();
assert.equal(s.knowledge, 100);
assert.equal(s.age, 18);
assert.equal(s.level, 40);
assert.equal(s.yearStep, 12);
assert.ok(oldBone.absorbed);
normalizeCurrentSave();
assert.equal(s.knowledge, 100);
assert.equal(s.yearStep, 12);
assert.ok(validState(s));
assert.equal(s.mapFocus, 'village');
assert.deepEqual(worldRoute('village', 'xingluo').slice(0, 2), ['village', 'nuoding']);
assert.equal(worldRoute('village', 'xingluo').at(-1), 'xingluo');
fresh();
startAbsorption('plant', 'ginseng');
s = JSON.parse(JSON.stringify(s));
normalizeCurrentSave();
assert.equal(s.absorption.running, false);
assert.equal(s.absorption.remaining, s.absorption.planned);
console.log(
  JSON.stringify(
    {
      status: 'PASS',
      coefficients,
      ringAbsorption: { low, high },
      dodgeMeasured: misses / 5000,
      events: EVENTS.length,
    },
    null,
    2,
  ),
);
