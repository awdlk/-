createState('生态测试', { spirit: 19, talent: 10, background: 'unknown' });
s.gold = 10000;
s.level = 10;
s.hp = hpMax();
s.mp = mpMax();

assert.equal(BEASTS.length, 54);
assert.equal(new Set(BEASTS.map((beast) => beast.id)).size, BEASTS.length);
for (const beast of BEASTS) {
  assert.ok(ecologyRarity(beast).name, beast.id);
  assert.ok(beast.habitat && beast.diet && beast.activity && beast.temperament, beast.id);
  assert.ok(
    Object.values(REGION_ECOLOGY).some((ecology) => ecology.species.includes(beast.id)),
    beast.id + ' 没有栖息地',
  );
}
for (const location of LOCS) {
  const ecology = ecologyForLocation(location.id),
    local = beastsInRegion(location.id);
  assert.ok(ecology.name && ecology.climate && ecology.terrain && ecology.desc, location.id);
  assert.ok(local.length >= 5, location.id);
  assert.equal(new Set(local.map((beast) => beast.id)).size, local.length, location.id);
}

assert.ok(beastNativeTo('tiger', 'nuoding'));
assert.equal(beastNativeTo('tiger', 'bodi'), false);
s.location = 'bodi';
assert.equal(startBattle('hunt', 'tiger', 0), false);
assert.match(message, /不栖息/);
s.location = 'nuoding';
assert.ok(startBattle('hunt', 'tiger', 0));
s.battle = null;

s.location = 'forest';
s.level = 50;
s.rings = BASE_YEARS.slice(0, 4).map((years) => ({ beastId: 'snake', years, tier: 1 }));
assert.equal(startBattle('hunt', 'rabbit', 1), false);
assert.match(message, /稳定种群/);
assert.equal(startBattle('hunt', 'auspicious', 1), false);
assert.match(message, /不能作为常规猎魂目标/);
assert.ok(startBattle('hunt', 'titan', 1));
s.battle = null;

const localControl = huntableBeastsAt('forest', ringYears(4, 1), '控制');
assert.ok(localControl.length > 0);
assert.ok(localControl.every((beast) => beastNativeTo(beast.id, 'forest')));
console.log('ECOLOGY PASS: 54 种魂兽、16 个地区生态池、地区/年限/保护校验');
