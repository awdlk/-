// 用户原始清单独立作为覆盖基准，避免数据扩充时漏掉括号中的进化形态。
const catalogFS = require('node:fs');
const requestedSpirits = catalogFS.readFileSync(
  require.resolve('./fixtures/requested-spirits.txt'),
  'utf8',
);
const legacySpirits = require('node:vm').runInNewContext(
  catalogFS.readFileSync(require.resolve('../js/data.js'), 'utf8') + '\nSPIRITS',
);
assert.equal(legacySpirits.length, 54);
for (const original of legacySpirits)
  for (const [key, value] of Object.entries(original))
    assert.equal(SPIRITS[original.id][key], value, original.name + ' 旧属性 ' + key);

const coveredIds = new Set(legacySpirits.map((spirit) => spirit.id));
const requestedNames = new Set();
for (const line of requestedSpirits.trim().split(/\r?\n/)) {
  const list = line.slice(line.indexOf('：') + 1);
  for (const token of list
    .split(/[、，。]/)
    .map((name) => name.trim())
    .filter(Boolean)) {
    const matched = token.match(/^([^（(]+)(?:[（(]([^）)]+)[）)])?$/);
    assert.ok(matched, '清单格式：' + token);
    const names = [matched[1], matched[2] === '笛' ? '九凤来仪笛' : matched[2]].filter(Boolean);
    for (const name of names) {
      requestedNames.add(name);
      const spirit = findSpiritByName(name);
      assert.ok(spirit, '遗漏清单中的武魂或形态：' + name);
      coveredIds.add(spirit.id);
    }
  }
}
assert.equal(coveredIds.size, SPIRITS.length, '只增加清单中的新武魂');
assert.equal(new Set(SPIRITS.map((spirit) => spirit.name)).size, SPIRITS.length);
assert.equal(new Set(SPIRITS.map((spirit) => spirit.id)).size, SPIRITS.length);
assert.equal(SPIRIT_CATEGORIES.length, 29);
for (const [alias, name] of [
  ['疾风魔狼', '疾风狼'],
  ['柔骨魅兔', '柔骨兔'],
  ['钻石猛犸象', '钻石猛犸'],
  ['黄金鳄', '金鳄'],
  ['黄金鳄王', '金鳄'],
  ['九凤来仪笛', '九凤来仪箫'],
  ['星杖', '星轮冰杖'],
  ['比蒙召唤金钱', '召唤金钱'],
  ['翡翠玉凰琴', '玉凰琴'],
  ['饕餮', '饕餮神牛'],
])
  assert.equal(findSpiritByName(alias), findSpiritByName(name), alias);
for (const [base, evolved] of [
  ['蓝银草', '蓝银皇'],
  ['骨龙', '骨龙王'],
  ['金狼', '金狼王'],
  ['银狼', '银月狼王'],
  ['疾风魔狼', '疾风双头狼'],
  ['赤金狮', '黄金狮王'],
  ['鬼豹', '鬼影豹皇'],
  ['噬魂魔蛛', '噬魂蛛皇'],
  ['紫翼魔蛛', '紫翼蛛皇'],
  ['人面魔蛛', '人面蛛皇'],
  ['死亡魔蛛', '死亡蛛皇'],
])
  assert.notEqual(findSpiritByName(base).id, findSpiritByName(evolved).id, evolved);
assert.equal(findSpiritByName('不存在的武魂'), null);
assert.equal(findSpiritByName('  星 杖 ').name, '星轮冰杖');
assert.equal(filterSpiritCatalog('器武魂', '星杖')[0].name, '星轮冰杖');
assert.equal(filterSpiritCatalog('鸟类武魂', '凤凰').length, 6);
assert.equal(filterSpiritCatalog('', '<script>').length, 0);

// 每种武魂都必须能创建角色、获得有效属性，并形成合法的本地魂技上下文。
for (const spirit of SPIRITS) {
  assert.equal(SPIRITS[spirit.id], spirit, '存档数组索引：' + spirit.name);
  assert.ok(GRADES[spirit.grade], spirit.name);
  assert.ok(TYPES[spirit.type], spirit.name);
  assert.ok(SPIRIT_CATEGORIES.includes(spirit.category), spirit.name);
  assert.ok(Number.isFinite(spirit.atk) && spirit.atk >= 0, spirit.name);
  TestGame.player({ spirit: spirit.id, talent: 6 });
  assert.ok(validState(s), spirit.name + ' 角色存档');
  for (const value of [
    hpMax(),
    mpMax(),
    playerStats().defense,
    playerStats().speed,
    trainingBase(),
  ])
    assert.ok(Number.isFinite(value) && value > 0, spirit.name + ' 角色属性');
  assert.ok(Number.isFinite(playerStats().attack), spirit.name + ' 攻击属性');
  const context = soulSkillContext({ beastId: 'snake', years: 1000 }, 'ring', 0);
  assert.equal(context.spirit, spirit.name);
  assert.ok(
    SoulSkillRules.validate(SoulSkillRules.fallback(context), context).ok,
    spirit.name + ' 魂技',
  );
}

// 可控随机值遍历每个品质内的所有槽位：别名不额外增加概率，新增武魂都能抽到。
const previousRandom = Math.random;
let cumulativeWeight = 0;
const totalWeight = GRADES.reduce((sum, grade) => sum + grade.weight, 0);
try {
  for (const [grade, definition] of GRADES.entries()) {
    const pool = SPIRITS.filter((spirit) => spirit.grade === grade);
    assert.ok(pool.length > 0);
    for (const [index, spirit] of pool.entries()) {
      const draws = [
        (cumulativeWeight + definition.weight / 2) / totalWeight,
        (index + 0.5) / pool.length,
      ];
      Math.random = () => draws.shift();
      const result = rollSoul();
      assert.equal(result.spirit, spirit.id, spirit.name + ' 随机抽取');
      assert.equal(result.talent, null);
    }
    cumulativeWeight += definition.weight;
  }
} finally {
  Math.random = previousRandom;
}
assert.equal(GRADES[3].weight, 20);
assert.equal(GRADES[4].weight, 15);
assert.equal(GRADES[5].weight, 3);
for (const name of [
  '蓝银草',
  '六翼天使',
  '七宝琉璃塔',
  '九宝琉璃塔',
  '星轮冰杖',
  '骨龙王',
  '食神',
  '阴阳五行麒麟',
]) {
  const spirit = findSpiritByName(name);
  TestGame.player({ spirit: spirit.id, talent: 6 });
  const before = playerStats().attack;
  TestGame.roundTripSave();
  assert.ok(validState(s));
  assert.equal(s.spirit, spirit.id);
  assert.equal(soul().name, name);
  assert.equal(playerStats().attack, before);
  if (isPagoda()) assert.equal(before, 0);
}
console.log(
  JSON.stringify({
    status: 'SPIRIT CATALOG PASS',
    requestedNames: requestedNames.size,
    spirits: SPIRITS.length,
    added: SPIRITS.length - legacySpirits.length,
    categories: SPIRIT_CATEGORIES.length,
  }),
);
