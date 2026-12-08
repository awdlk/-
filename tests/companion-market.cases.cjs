// 同行支援、静默炼化、商品库存与拍卖托管。
function companionScene(level = 20, type = '强攻') {
  return TestGame.battlePlayer({
    name: '同行回归',
    spirit: -1,
    customSoul: customSoul('测试武魂', 2, type),
    talent: 10,
    level,
    age: 30,
    beastId: 'snake',
    ringCount: Math.floor(level / 10),
  });
}
assert.ok(SPIRITS.length >= 54);
assert.equal(BEASTS.length, 54);
assert.equal(Object.keys(TYPES).length, 6);
for (const type of Object.keys(TYPES)) {
  const values = SOUL_STAGES.map((stage) => soulStats(stage.level, type));
  for (let i = 1; i < values.length; i++)
    for (const key of ['hp', 'attack', 'defense', 'speed', 'mp'])
      assert.ok(values[i][key] > values[i - 1][key], type + key);
  companionScene(20, type);
  assert.ok(validState(s));
  for (const beast of BEASTS) {
    const k = ringSkill({ beastId: beast.id, years: 1500, tier: 1 }, 1);
    assert.ok(k.desc && !/undefined|NaN/.test(k.desc), beast.id);
  }
}
assert.ok(soulStats(31, '强攻').attack > soulStats(31, '辅助').attack);
assert.ok(soulStats(31, '防御').defense > soulStats(31, '敏攻').defense);
assert.ok(soulStats(31, '食物').mp > soulStats(31, '强攻').mp);
companionScene();
startBattle('spar');
const { allyResults, highDamage, lowDamage } = TestGame.withRandom(0, () => {
  const allyResults = [];
  for (const type of Object.keys(TYPES)) {
    s.battle.hp = s.battle.max = 1000000;
    s.hp = Math.round(hpMax() * 0.5);
    s.mp = 0;
    s.battle.companion = createCompanion({ name: type + '导师', type, level: 51 });
    const before = s.battle.hp;
    companionTurn(s.battle);
    assert.ok(s.battle.hp < before, type + ' did not attack');
    assert.ok(s.battle.allyGuard > 0, type + ' no guard');
    allyResults.push({ type, damage: before - s.battle.hp, guard: s.battle.allyGuard });
  }
  s.battle.companion = createCompanion({ name: '强攻导师', type: '强攻', level: 61 });
  s.battle.hp = s.battle.max;
  let hpBefore = s.battle.hp;
  companionTurn(s.battle);
  let highDamage = hpBefore - s.battle.hp;
  s.battle.companion = createCompanion({ name: '强攻同学', type: '强攻', level: 11 });
  s.battle.hp = s.battle.max;
  hpBefore = s.battle.hp;
  companionTurn(s.battle);
  let lowDamage = hpBefore - s.battle.hp;
  assert.ok(highDamage > lowDamage * 20);
  s.battle.companion.hp = 0;
  s.battle.hp = s.battle.max;
  companionTurn(s.battle);
  assert.equal(s.battle.hp, s.battle.max);
  assert.equal(s.battle.allyGuard, 0);
  // Companion can act in consecutive turns, and its damage cannot change when player attack changes.
  s.battle.companion = createCompanion({ name: '连续支援', type: '强攻', level: 31 });
  s.battle.hp = s.battle.max;
  let start = s.battle.hp;
  for (let i = 0; i < 2; i++) {
    s.battle.turn = i + 1;
    companionTurn(s.battle);
  }
  assert.ok(s.battle.hp < start);

  return { allyResults, highDamage, lowDamage };
});

companionScene(10);
s.rings = [];
joinAcademy('nuoding');
s.event = null;
s.academy.attendance = 11;
s.academy.pending = 0;
s.eventPity = 99;
addPlant('meridian');
assert.ok(startAbsorption('plant', 'meridian'));
let encounters = s.encounterCount;
TestGame.withRandom(0, () => {
  for (let i = 0; i < 3; i++) {
    assert.equal(triggerEvent('强制检查'), false);
    absorptionStep();
    assert.equal(s.event, null);
  }
  assert.equal(s.encounterCount, encounters);
  assert.ok(s.academy.pending >= 1);
  while (s.absorption) absorptionStep();
  assert.equal(s.event, null);
  assert.equal(s.encounterCount, encounters);
  advance();
  assert.ok(s.event);
});
companionScene();
let total = s.total,
  gold = s.gold,
  herbs = s.herbs;
for (const location of LOCS) {
  s.location = location.id;
  const city = marketCity();
  assert.ok(city.name && Number.isInteger(city.tier), location.id);
  assert.ok(shopStock(), location.id);
}
s.location = 'nuoding';
assert.ok(buyMarketItem('herb', 5));
assert.equal(s.herbs, herbs + 5);
assert.equal(s.gold, gold - 100);
assert.equal(s.total, total);
assert.ok(sellMarketItem('herb', '', 5));
assert.equal(s.gold, gold - 60);
assert.equal(buyMarketItem('herb', -1), false);
assert.equal(sellMarketItem('herb', '', 999), false);
const stock = shopStock().bones[0];
assert.ok(buyMarketItem(stock.id));
assert.equal(buyMarketItem(stock.id), false);
let bone = s.bones.at(-1);
s.equipped[bone.slot] = bone.id;
assert.equal(sellMarketItem('bone', bone.id), false);
delete s.equipped[bone.slot];
assert.ok(sellMarketItem('bone', bone.id));
assert.equal(sellMarketItem('bone', bone.id), false);
assert.deepEqual(auctionLots(), []);
s.location = 'tiandou';
const lots = auctionLots();
assert.equal(lots.length, 3);
const winner = lots[0];
winner.rivalLimit = 0;
const itemCount = s.plants[winner.item.id] || 0;
gold = s.gold;
const bid = winner.price + winner.increment;
assert.ok(auctionAction(winner.id, 'bid'));
assert.equal(winner.escrow, bid);
assert.equal(s.gold, gold - bid);
assert.ok(auctionAction(winner.id, 'wait'));
assert.ok(auctionAction(winner.id, 'wait'));
assert.equal(winner.status, 'won');
assert.equal(winner.escrow, 0);
assert.equal(s.plants[winner.item.id], itemCount + 1);
assert.equal(auctionAction(winner.id, 'bid'), false);
const loser = lots[1];
loser.rivalLimit = 1e9;
gold = s.gold;
assert.ok(auctionAction(loser.id, 'bid'));
assert.equal(s.gold, gold);
assert.equal(loser.escrow, 0);
auctionAction(loser.id, 'wait');
auctionAction(loser.id, 'wait');
assert.equal(loser.status, 'lost');
const expires = lots[2];
expires.rivalLimit = 0;
auctionAction(expires.id, 'bid');
TestGame.roundTripSave();
const persisted = s.market.auctions.tiandou.lots[2];
assert.ok(persisted.escrow > 0);
s.total = persisted.expires;
marketTick();
assert.equal(persisted.status, 'won');
let money = s.gold;
marketTick();
assert.equal(s.gold, money);
console.log(
  JSON.stringify({
    status: 'COMPANION / MARKET PASS',
    allyResults,
    powerRatio: highDamage / lowDamage,
    spirits: SPIRITS.length,
    beasts: BEASTS.length,
  }),
);
