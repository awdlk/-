// 在每个测试的独立 VM 中加载；只准备场景，不隐藏业务断言。
const TestGame = Object.freeze({
  player({
    name = '回归角色',
    spirit = 19,
    customSoul = null,
    talent = 6,
    background = 'unknown',
    gold = 10000,
  } = {}) {
    createState(name, { spirit, customSoul, talent, background });
    s.gold = gold;
    return s;
  },
  battlePlayer({
    name = '回归角色',
    spirit = 19,
    customSoul = null,
    talent = 6,
    level = 20,
    age = 20,
    location = 'nuoding',
    gold = 100000,
    beastId = 'tiger',
    ringCount = Math.floor((level - 1) / 10),
  } = {}) {
    this.player({ name, spirit, customSoul, talent, gold });
    s.level = level;
    s.age = age;
    s.world.tick = (age - 6) * WORLD_CALENDAR.actionsPerYear;
    s.location = location;
    // 环数必须由场景明确选择：完整魂环与等待突破不是同一状态。
    s.rings = Array.from({ length: ringCount }, (_, i) => ({
      beastId,
      years: BASE_YEARS[i],
      tier: 1,
    }));
    s.hp = hpMax();
    s.mp = mpMax();
    ensureContacts();
    return s;
  },
  roundTripSave() {
    s = JSON.parse(JSON.stringify(s));
    normalizeCurrentSave();
    return s;
  },
  // 用于同步场景；断言失败时也恢复随机数。
  withRandom(value, action) {
    const previous = Math.random;
    Math.random = typeof value === 'function' ? value : () => value;
    try {
      return action();
    } finally {
      Math.random = previous;
    }
  },
});
