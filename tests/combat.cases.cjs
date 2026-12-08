function policy() {
  let b = s.battle;
  if (!b) return;
  let known = b.intentKnown,
    m = intent();
  if (b.enemyFocus || (known && m === 'heavy')) return combat('guard');
  if (!known && s.mp >= 8 && b.observations < 3) return combat('observe');
  let skills = s.rings
    .map((r, i) => ({ k: ringSkill(r, i), i }))
    .filter((x) => !b.cd['ring' + x.i] && s.mp >= x.k.cost);
  let heal = skills.find((x) => x.k.effect === 'heal');
  if (s.hp < hpMax() * 0.58 && heal) return combat('skill', heal.i);
  if (s.hp < hpMax() * 0.35 && s.herbs > 0) return combat('medicine');
  let shield = skills.find((x) => x.k.effect === 'shield');
  if (b.shield < hpMax() * 0.04 && shield) return combat('skill', shield.i);
  if (known && m === 'guard') return combat(s.mp < mpMax() * 0.75 ? 'focus' : 'guard');
  let dot = skills.find(
    (x) => (x.k.effect === 'poison' && !b.enemyPoison) || (x.k.effect === 'burn' && !b.enemyBurn),
  );
  if (dot) return combat('skill', dot.i);
  let best = skills.filter((x) => x.k.factor > 0).sort((a, c) => c.k.factor - a.k.factor)[0];
  if (best) return combat('skill', best.i);
  if (!b.cd.innate && s.mp >= 18) return combat('innate');
  if (s.mp < 18) return combat('focus');
  return combat('attack');
}
function fight(max = 300) {
  let n = 0;
  while (s.battle && n++ < max) policy();
  return n;
}
const starts = [];
for (const type of Object.keys(TYPES)) {
  let wins = 0,
    rounds = [];
  for (const beast of BEASTS) {
    createState(type, {
      spirit: -1,
      customSoul: customSoul(type + '武魂', 2, type),
      talent: 10,
      background: 'unknown',
    });
    s.level = 10;
    s.location =
      LOCS.find((location) => location.hunt > 0 && beastNativeTo(beast.id, location.id))?.id ||
      'nuoding';
    s.hp = hpMax();
    s.mp = mpMax();
    s.herbs = 3;
    s.knowledge = 10;
    if (!beastHuntableYears(beast, ringYears(0, 0))) {
      assert.equal(startBattle('hunt', beast.id, 0), false);
      continue;
    }
    assert.ok(startBattle('hunt', beast.id, 0), beast.id + '/' + s.location + ': ' + message);
    let n = fight();
    assert.ok(n < 300);
    if (s.pendingRing) wins++;
    rounds.push(n);
  }
  starts.push({ type, wins, range: [Math.min(...rounds), Math.max(...rounds)] });
}
const endings = [];
for (const type of ['强攻', '防御', '辅助']) {
  createState(type, {
    spirit: -1,
    customSoul: customSoul(type + '武魂', 4, type),
    talent: 10,
    background: 'unknown',
  });
  s.level = 99;
  s.age = 50;
  s.world.tick = (50 - 6) * 24;
  s.location = 'wuhun';
  s.knowledge = 80;
  s.rings = Array.from({ length: 9 }, (_, i) => ({
    beastId: BEASTS[i % 8].id,
    years: BASE_YEARS[i],
    tier: 1,
  }));
  s.hp = hpMax();
  s.mp = mpMax();
  s.herbs = 10;
  assert.ok(startBattle('final'));
  let n = fight();
  assert.ok(
    n >= 4 && n < 300,
    JSON.stringify({
      type,
      n,
      level: s.level,
      age: s.age,
      hp: s.hp,
      battle: s.battle && { cd: s.battle.cd, hp: s.battle.hp, turn: s.battle.turn },
    }),
  );
  endings.push({ type, turns: n, win: s.ended });
}
// Only ordinary training, successful ring milestones supplied to isolate XP pacing.
let growth = [];
for (let talent of [1, 5, 10, 20]) {
  createState('成长', { spirit: 19, talent, background: 'unknown' });
  s.rings = Array.from({ length: Math.floor(talent / 10) }, (_, i) => ({
    beastId: 'snake',
    years: BASE_YEARS[i],
    tier: 1,
  }));
  for (let i = 0; i < 90; i++) {
    if (s.mp < 18) rest();
    else train();
    if (s.event) chooseEvent(false);
    if (gate()) s.rings.push({ beastId: 'snake', years: BASE_YEARS[s.rings.length], tier: 1 });
  }
  growth.push({ talent, age: s.age, level: s.level });
  assert.ok(s.level < 30);
}
console.log(JSON.stringify({ starts, endings, growth }, null, 2));
