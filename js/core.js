// 核心状态、修炼、魂环和事件推进。角色状态 s 仅由规则函数修改。

function background() {
  if (s.background === 'custom' && validCustomBackground(s.customBackground))
    return s.customBackground;
  return BACKGROUNDS.find((x) => x.id === s.background) || UNKNOWN_BACKGROUND;
}

function bgMod(key) {
  return background().mods[key] || 0;
}

function rollBackground() {
  return weighted(BACKGROUNDS).id;
}

function academy() {
  return s.academy ? ACADEMIES.find((a) => a.id === s.academy.id) : null;
}

function atAcademy() {
  return !!academy() && academy().location === s.location;
}

function bonePower(b) {
  return Math.max(0.6, 1 + 0.24 * Math.log2(Math.max(100, b.years) / 1000));
}

function equippedBone(slot) {
  return (s.bones || []).find((b) => b.id === (s.equipped || {})[slot]) || null;
}

function boneMods() {
  let mods = {
    atk: 0,
    def: 0,
    speed: 0,
    hp: 0,
    mp: 0,
    insight: 0,
  };
  for (let slot of BONE_SLOTS) {
    let b = equippedBone(slot.id);
    if (!b) continue;
    let power = bonePower(b);
    mods[slot.stat] += slot.base * power;
    if (slot.id === 'head') mods.insight += 0.04 * power;
  }
  return mods;
}

function knowledgeCoef() {
  return 1 + (0.6 * (s.knowledge || 0)) / ((s.knowledge || 0) + 60);
}

function studyReward() {
  let coef =
    knowledgeCoef() *
    (1 + bgMod('study')) *
    academyEnvironment() *
    (atAcademy() ? 1 + s.academy.rank * 0.08 : 1);
  return {
    knowledge: knowledgeGain(0.65 * WORLD_CALENDAR.rewardMultiplier * coef),
    xp: Math.round(trainingBase() * 0.18 * coef),
    gold: Math.max(1, Math.round(3 * coef)),
    contribution: atAcademy() ? 2 : 0,
    coef,
  };
}

function studyOnce() {
  if (s.battle || s.event || s.absorption) return false;
  let reward = studyReward();
  s.knowledge = round1(s.knowledge + reward.knowledge);
  s.gold += reward.gold;
  xpGain(reward.xp);
  s.mp = Math.min(mpMax(), s.mp + 6);
  s.hp = Math.min(hpMax(), s.hp + Math.ceil(hpMax() * 0.08));
  if (atAcademy()) s.academy.contribution += reward.contribution;
  log(
    '在' +
      loc().name +
      '研学：学识 +' +
      reward.knowledge +
      '、修为 +' +
      reward.xp +
      '、金币 +' +
      reward.gold +
      (reward.contribution ? '、学院贡献 +' + reward.contribution : '') +
      '。',
  );
  advance();
  return reward;
}

function playerStats() {
  const stats = soulStats(s.level, soul().type, s.rings.length);
  const bone = boneMods(),
    plant = permanentMods(),
    training = education();
  const specialty = training.specialty * 0.003;
  const type = soul().type;
  stats.attack = Math.round(
    stats.attack *
      soul().atk *
      (1 + bgMod('atk') + bone.atk + plant.atk + (type === '强攻' ? specialty : 0)) *
      (effect('injury') ? 0.75 : effect('wound') ? 0.88 : 1),
  );
  stats.defense = Math.round(
    stats.defense * (1 + bgMod('def') + bone.def + plant.def + (type === '防御' ? specialty : 0)),
  );
  stats.speed = Math.round(
    stats.speed *
      (1 +
        bgMod('speed') +
        bone.speed +
        plant.speed +
        training.fitness * 0.001 +
        (type === '敏攻' ? specialty : 0)),
  );
  stats.accuracy = Math.min(
    0.995,
    0.86 + (stats.speed / (stats.speed + 150)) * 0.12 + bgMod('accuracy') + training.combat * 0.001,
  );
  stats.dodge = clamp(
    0.05 + (stats.speed / (stats.speed + 180)) * 0.28 + bgMod('dodge') + training.combat * 0.001,
    0.02,
    0.4,
  );
  stats.crit = Math.min(
    0.55,
    stats.crit + (0.16 * s.knowledge) / (s.knowledge + 80) + (effect('blessed') ? 0.15 : 0),
  );
  stats.insight = Math.min(
    0.9,
    0.12 + (0.66 * s.knowledge) / (s.knowledge + 40) + bone.insight + plant.insight,
  );
  stats.critMultiplier = 1.5;
  if (isPagoda()) stats.attack = 0;
  return stats;
}

function damageReduction(defense, level = s.level) {
  return Math.min(0.72, defense / (defense + baseSoulStats(level).defense * 3.2));
}

function hitRate(accuracy, dodge) {
  return Math.max(0.5, Math.min(0.99, accuracy - dodge * 0.65));
}

function herbHealing() {
  return HERB_HEAL + bgMod('herb');
}

function herbPrice() {
  return buyPrice({
    kind: 'herb',
  });
}

function boneRarity(b) {
  return b.years >= 100000
    ? 4
    : b.years >= 30000
      ? 3
      : b.years >= 10000
        ? 2
        : b.years >= 1000
          ? 1
          : 0;
}

function grantBone(years, source, slotId, beastId) {
  let slot = BONE_SLOTS.find((x) => x.id === slotId) || BONE_SLOTS[rand(0, 5)];
  s.boneSeq = (s.boneSeq || 0) + 1;
  let b = {
    id: 'bone-' + s.boneSeq,
    slot: slot.id,
    years: Math.round(years),
    name: slot.name + '魂骨·' + slot.label,
    source,
    beastId: beastId || BEASTS.find((beast) => source.includes(beast.name))?.id || null,
  };
  s.bones.push(b);
  log('获得 ' + b.years + ' 年「' + b.name + '」，可在魂骨面板炼化。', 'level');
  return b;
}

function equipBone(id) {
  if (!freeAction()) return false;
  let b = s.bones.find((x) => x.id === id);
  if (!b) return false;
  if (!b.absorbed) return startAbsorption('bone', id);
  s.equipped[b.slot] = id;
  s.hp = Math.min(s.hp, hpMax());
  s.mp = Math.min(s.mp, mpMax());
  message = '已装备「' + b.name + '」。';
  return true;
}

function unequipBone(slot) {
  if (s.battle || s.event || s.training || s.absorption) return false;
  delete s.equipped[slot];
  s.hp = Math.min(s.hp, hpMax());
  s.mp = Math.min(s.mp, mpMax());
  return true;
}

function boneSkill(b) {
  return storedSoulSkill(b) || legacyBoneSkill(b);
}
function legacyBoneSkill(b) {
  let p = bonePower(b),
    slot = BONE_SLOTS.find((x) => x.id === b.slot);
  let effects = {
    head: 'read',
    torso: 'shield',
    leftArm: 'break',
    rightArm: 'flurry',
    leftLeg: 'evade',
    rightLeg: 'heal',
  };
  let effect = effects[b.slot];
  let k = {
    skill: slot.label,
    name: b.name,
    family: null,
    effect,
    factor: effect === 'break' ? 0.95 * p : effect === 'flurry' ? 1.3 * p : 0,
    cost: 18 + Math.round(p * 5),
    cd: 4,
    bonus: p,
    shieldRatio: Math.min(0.45, 0.16 * p),
    healRatio: Math.min(0.3, 0.1 * p),
    breakBonus: Math.min(0.5, 0.12 * p),
    evasionBonus: Math.min(0.3, 0.1 * p),
    bone: true,
  };
  if (soul().type === '辅助') {
    k.healRatio *= 1.15 + education().specialty * 0.003;
    k.shieldRatio *= 1.15 + education().specialty * 0.003;
  }
  let pct = (n) => Math.round(n * 100) + '%';
  k.desc =
    effect === 'read'
      ? '下一回合看破率 +35 个百分点，回复 12 精力。'
      : effect === 'shield'
        ? '获得最大生命 ' + pct(k.shieldRatio) + ' 的护盾，持续 3 回合。'
        : effect === 'heal'
          ? '恢复最大生命 ' + pct(k.healRatio) + '，净化中毒。'
          : effect === 'evade'
            ? '闪避率提高 ' + pct(k.evasionBonus) + '，持续 2 回合。'
            : effect === 'break'
              ? '造成攻击 ' +
                pct(k.factor) +
                ' 伤害，破甲增幅 ' +
                pct(k.breakBonus) +
                '，持续 3 回合。'
              : '连续攻击，总伤害为攻击 ' + pct(k.factor) + '。';
  return k;
}

function academyChance() {
  return Math.max(
    0.08,
    Math.min(
      0.94,
      0.08 +
        Math.min(s.talent, 20) * 0.035 +
        soul().grade * 0.025 +
        Math.sqrt(s.knowledge || 0) * 0.012 +
        bgMod('academy'),
    ),
  );
}

function assessAcademy() {
  let chance = academyChance(),
    r = Math.random(),
    rank = r < chance * 0.32 && (s.talent >= 8 || s.knowledge >= 40) ? 2 : r < chance ? 1 : 0;
  let old = s.academy.rank;
  s.academy.rank = Math.max(old, rank);
  s.academy.assessments++;
  log(
    '学院培养考核：' +
      (s.academy.rank > old
        ? '晋升为「' + RANKS[s.academy.rank] + '」。'
        : '当前为「' + RANKS[s.academy.rank] + '」，继续积累学识与出勤。'),
    'level',
  );
}

function canJoinAcademy(a) {
  return (
    freeAction() &&
    s.location === a.location &&
    !academyAdmission(a) &&
    (s.gold >= a.fee || a.id === 'nuoding') &&
    (!s.academy || s.academy.id !== a.id)
  );
}

function joinAcademy(id) {
  let a = ACADEMIES.find((x) => x.id === id);
  if (!a || !canJoinAcademy(a)) return false;
  if (s.party) dismissParty();
  let credit = s.academy ? s.academy.contribution : 0,
    fee = s.gold >= a.fee ? a.fee : 0;
  s.gold -= fee;
  s.academy = {
    id,
    attendance: 0,
    contribution: credit,
    rank: 0,
    assessments: 0,
    pending: 0,
    courses: 0,
  };
  s.mentor = null;
  log(
    '你加入了' + a.name + '，' + (fee ? '缴纳 ' + fee + ' 金魂币。' : '以工读生身份免除入学费。'),
  );
  ensureContacts();
  assessAcademy();
  return true;
}

function academyGrant() {
  let rank = s.academy.rank,
    tier = academy().tier;
  return {
    gold: 10 + tier * 5 + rank * 10,
    herbs: 1 + Math.floor(rank / 2),
    knowledge: knowledgeGain(0.3 + tier * 0.15 + rank * 0.15),
    contribution: 4 + tier,
  };
}

function academyTick() {
  if (!atAcademy()) return;
  let a = s.academy;
  a.attendance++;
  a.contribution++;
  if (a.attendance % 8 === 0) {
    let r = academyGrant();
    s.gold += r.gold;
    s.herbs += r.herbs;
    s.knowledge = round1(s.knowledge + r.knowledge);
    a.contribution += r.contribution;
    log(
      '学院定期补给：金币 +' +
        r.gold +
        '、药草 +' +
        r.herbs +
        '、学识 +' +
        r.knowledge +
        '、贡献 +' +
        r.contribution +
        '。',
      'event',
    );
  }
  if (a.attendance % 12 === 0) a.pending++;
  if (a.attendance % 24 === 0) assessAcademy();
}

function exchangeBone(slot) {
  if (
    !atAcademy() ||
    s.battle ||
    s.event ||
    s.training ||
    s.absorption ||
    s.academy.contribution < 80 ||
    !BONE_SLOTS.some((x) => x.id === slot)
  )
    return false;
  s.academy.contribution -= 80;
  grantBone(1000, '学院贡献兑换', slot);
  return true;
}
let s = null,
  screen = 'journey',
  rolled = null,
  rolledBackground = null,
  message = '';
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

function weighted(list) {
  let n = Math.random() * list.reduce((sum, x) => sum + x.weight, 0);
  return list.find((x) => (n -= x.weight) < 0) || list.at(-1);
}

function rollSoul() {
  const grade = GRADES.indexOf(weighted(GRADES));
  const pool = SPIRITS.filter((x) => x.grade === grade);
  return {
    spirit: pool[rand(0, pool.length - 1)].id,
    customSoul: null,
    talent: null,
  };
}

function draftSoul(d = rolled) {
  return d ? d.customSoul || SPIRITS[d.spirit] : null;
}

function rollTalent(d = rolled) {
  const sp = draftSoul(d);
  if (!sp) return null;
  if (sp.grade === 5) return 20;
  return rand([1, 2, 3, 5, 7][sp.grade], [6, 8, 10, 10, 10][sp.grade]);
}

function soul() {
  return s.customSoul || SPIRITS[s.spirit];
}

function customSoul(name, grade, type) {
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 16 ||
    !Number.isInteger(grade) ||
    !GRADES[grade] ||
    !['强攻', '控制', '敏攻', '防御', '辅助', '食物'].includes(type)
  )
    return null;
  return {
    id: -1,
    name: name.trim(),
    grade,
    type,
    atk: SPIRIT_QUALITY_ATTACK[grade],
    mark: Array.from(name.trim())[0],
  };
}

function trainingBase() {
  return (
    WORLD_CALENDAR.rewardMultiplier *
    (48 + s.level * 0.9) *
    talentCoef() *
    (1 + soul().grade * 0.025) *
    (1 + bgMod('train')) *
    academyEnvironment() *
    (1 + (atAcademy() ? s.academy.rank * 0.06 : 0) + academyMentorBonus())
  );
}

function eventReward(factor) {
  return Math.round(trainingBase() * factor * 2.2);
}

function loc() {
  return LOCS.find((x) => x.id === s.location) || LOCS[0];
}

function hpMax() {
  return Math.round(
    soulStats(s.level, soul().type, s.rings.length).hp *
      (1 + bgMod('hp') + boneMods().hp + permanentMods().hp + education().fitness * 0.0025),
  );
}

function mpMax() {
  return Math.round(
    (soulStats(s.level, soul().type, s.rings.length).mp + boneMods().mp + permanentMods().mp) *
      (1 + bgMod('mp')),
  );
}

function xpNeed(level = s.level) {
  const pace = level <= 30 ? 3.3 : 3.3 * Math.pow(30 / level, 0.45);
  return Math.round((95 + level * 14 + level * level * 0.2) * pace);
}

function yearNeed() {
  return WORLD_CALENDAR.actionsPerYear;
}

function gate() {
  return s.rings.length < Math.floor(Math.min(s.level, 90) / 10);
}

function effect(id) {
  return s.effects.some((e) => e.id === id && e.left > 0);
}

function title() {
  return SOUL_STAGES[soulStageIndex(s.level, s.rings.length)].name;
}

function log(text, type = 'story') {
  s.log.unshift({
    age: s.age,
    step: s.yearStep,
    text,
    type,
  });
  s.log = s.log.slice(0, 150);
}

function addEffect(id, left) {
  let e = s.effects.find((x) => x.id === id);
  if (e) e.left = Math.max(e.left, left);
  else
    s.effects.push({
      id,
      left,
    });
}

function xpGain(n) {
  if (s.level >= soulLevelCap()) return 0;
  let old = s.level;
  s.exp += Math.round(n);
  while (s.exp >= xpNeed() && s.level < soulLevelCap()) {
    if (gate()) {
      s.exp = Math.min(s.exp, xpNeed());
      break;
    }
    s.exp -= xpNeed();
    s.level++;
    s.hp = Math.min(hpMax(), s.hp + 18);
    s.mp = Math.min(mpMax(), s.mp + 5);
    log(
      '魂力提升至 ' +
        s.level +
        ' 级。' +
        (gate() ? '新的瓶颈出现，需要第 ' + (s.rings.length + 1) + ' 枚魂环。' : ''),
      'level',
    );
  }
  if (s.level >= soulLevelCap()) s.exp = 0;
  return s.level - old;
}

function createState(name, roll) {
  if (!validInnate(roll.talent)) return false;
  if (typeof roll.background === 'object' && !validCustomBackground(roll.background)) return false;
  s = {
    version: 2,
    rulesRev: 9,
    name: name.trim().slice(0, 12) || '无名',
    spirit: roll.spirit,
    customSoul: roll.customSoul || null,
    talent: roll.talent,
    level: roll.talent,
    exp: 0,
    age: 6,
    yearStep: 0,
    total: 0,
    location: 'village',
    mapFocus: 'village',
    background: typeof roll.background === 'object' ? 'custom' : roll.background || 'unknown',
    customBackground:
      typeof roll.background === 'object' ? JSON.parse(JSON.stringify(roll.background)) : null,
    knowledge: 0,
    bones: [],
    boneSeq: 0,
    equipped: {},
    academy: null,
    hp: 1,
    mp: 1,
    gold: 45,
    herbs: 3,
    rings: [],
    effects: [],
    wins: 0,
    spars: 0,
    champion: false,
    ended: false,
    battle: null,
    event: null,
    eventPity: 0,
    encounterCount: 0,
    lastEvent: '',
    training: null,
    log: [],
  };
  s.level = Math.min(s.level, soulLevelCap());
  initV5();
  s.gold = background().gold;
  s.knowledge = background().knowledge;
  s.hp = hpMax();
  s.mp = mpMax();
  log('出身：' + background().name + '。' + background().desc);
  log(
    '六岁，你在圣魂村觉醒了' +
      GRADES[soul().grade].name +
      '武魂「' +
      soul().name +
      '」，先天魂力 ' +
      s.talent +
      ' 级。',
  );
  return s;
}

function advance(allowEvent = true) {
  s.total++;
  tickWorld();
  marketTick();
  if (allowEvent && !s.absorption && s.deferredEvent && !s.event) {
    s.event = s.deferredEvent;
    s.deferredEvent = null;
  }
  if (effect('poison')) s.hp = Math.max(1, s.hp - Math.ceil(hpMax() * 0.025));
  for (const e of s.effects) e.left--;
  s.effects = s.effects.filter((e) => e.left > 0);
  academyTick();
  if (allowEvent && !s.absorption && !s.event && !s.battle && s.academy && s.academy.pending > 0) {
    if (triggerEvent('学院定期奇遇', 'academy')) s.academy.pending--;
  }
  if (allowEvent && !s.absorption && !s.event && !s.battle) {
    s.eventPity++;
    if (Math.random() < EVENT_SETTINGS.actionChance || s.eventPity >= EVENT_SETTINGS.actionPity)
      triggerEvent('经历之后');
  }
}

function eventWeights(level = s.level) {
  return [
    46 - 0.24 * level,
    28 - 0.03 * level,
    16 + 0.1 * level,
    8 + 0.1 * level,
    2 + 0.07 * level,
  ];
}

function triggerEvent(source = '区域奇遇', kind = 'world') {
  if (!s || s.event || s.battle || s.absorption) return false;
  let count = (s.encounterCount || 0) + 1,
    guaranteed = count % 10 === 0;
  let available = EVENTS.filter(
    (e) =>
      s.level >= e.lv &&
      s.age >= e.age &&
      e.id !== s.lastEvent &&
      (kind === 'academy' ? e.academy : !e.academy),
  );
  let weights = eventWeights();
  let rarities = EVENT_RARITIES.map((r, i) => ({
    ...r,
    i,
    weight: weights[i],
  })).filter((r) => (!guaranteed || r.i >= 3) && available.some((e) => e.rarity === r.i));
  if (!rarities.length) return false;
  let rarity = weighted(rarities).i;
  let pool = available.filter((e) => e.rarity === rarity),
    e = pool[rand(0, pool.length - 1)];
  s.event = {
    id: e.id,
    source,
    region: loc().region,
    number: count,
    guaranteed,
  };
  s.encounterCount = count;
  s.lastEvent = e.id;
  s.eventPity = 0;
  return true;
}

function previewXP(amount) {
  if (s.level >= soulLevelCap()) return 0;
  let remaining = Math.max(0, Math.round(amount)),
    level = s.level,
    exp = s.exp,
    accepted = 0;
  while (remaining > 0 && level < 99) {
    let pace = level <= 30 ? 3.3 : 3.3 * Math.pow(30 / level, 0.45),
      need = Math.round((95 + level * 14 + level * level * 0.2) * pace),
      bottleneck = s.rings.length < Math.floor(Math.min(level, 90) / 10),
      take = Math.min(remaining, Math.max(0, need - exp));
    accepted += take;
    remaining -= take;
    exp += take;
    if (bottleneck) break;
    if (exp >= need) {
      exp -= need;
      level++;
    } else break;
  }
  return accepted;
}

function eventPreview(e, accept = true) {
  if (!accept) {
    if (e.alt === 'tiredmp') return '精力 −' + Math.min(s.mp, 20) + '。';
    if (e.alt && EFFECTS[e.alt])
      return '获得「' + EFFECTS[e.alt].name + '」4 次经历：' + EFFECTS[e.alt].desc;
    return '无额外收益或损失。';
  }
  let v = e.amount,
    k = knowledgeGain(Number(v) * knowledgeCoef());
  switch (e.effect) {
    case 'plant': {
      let p = HERB_BOOK.find((x) => x.id === v);
      return p.name + ' ×1。' + p.desc + ' 需在药圃炼化，最低 ' + p.level + ' 级。';
    }
    case 'gold':
      return '金币 +' + v + '。';
    case 'herbs':
      return '药草 +' + v + '，每株固定恢复 ' + herbHealing() + ' 生命。';
    case 'xp':
      return '修为 +' + previewXP(eventReward(v)) + '。';
    case 'hp':
      return '生命 +' + Math.min(hpMax() - s.hp, Math.round(hpMax() * v)) + '。';
    case 'mp':
      return '精力 +' + Math.min(mpMax() - s.mp, Math.round(mpMax() * v)) + '。';
    case 'buyherb':
      return '金币 −' + v + '，药草 +1。';
    case 'buff':
      return '获得「' + EFFECTS[v].name + '」6 次经历：' + EFFECTS[v].desc;
    case 'cleanse':
      return '清除全部负面状态，恢复最多 ' + Math.round(hpMax() * 0.3) + ' 生命。';
    case 'riskherbs':
      return '药草 +3；50% 概率获得余毒，持续 5 次经历。';
    case 'manual':
      return '金币 −' + v + '，修为 +' + previewXP(eventReward(0.5)) + '，顿悟 4 次经历。';
    case 'rescue':
      return '金币 +' + v + '；40% 概率重伤，持续 7 次经历。';
    case 'insight':
      return '修为 +' + previewXP(eventReward(v)) + '，顿悟 8 次经历。';
    case 'spring':
      return '生命与精力全满，清除负面状态。';
    case 'treasure':
      return '金币 +' + v + '，药草 +4。';
    case 'epiphany':
      return '修为 +' + previewXP(eventReward(v)) + '，顿悟 12 次、气运 8 次经历。';
    case 'miracle':
      return '修为 +' + previewXP(eventReward(v)) + '，清除负面状态、生命全满，凝神 10 次经历。';
    case 'bone':
      return (
        '随机部位的 ' + Number(v).toLocaleString() + ' 年魂骨 ×1，需炼化后装备并获得魂骨技能。'
      );
    case 'knowledge':
      return '学识 +' + k + '（已计入学识系数）。';
    case 'academylesson':
      return '学识 +' + k + '、修为 +' + previewXP(eventReward(1)) + '，学院贡献 +15。';
    case 'lossgold':
      return '金币 −' + Math.min(s.gold, v) + '。';
    case 'lossmp':
      return '精力 −' + Math.min(s.mp, v) + '。';
    case 'losshp':
      return '生命 −' + Math.min(Math.max(0, s.hp - 1), v) + '，不会因此直接倒下。';
    case 'ailment':
      return '获得「' + EFFECTS[v].name + '」5 次经历：' + EFFECTS[v].desc;
    default:
      return '无额外收益。';
  }
}

function chooseEvent(accept) {
  if (!s.event) return;
  let e = EVENTS.find((x) => x.id === s.event.id);
  if (!e) {
    s.event = null;
    return;
  }
  let result = '你将这件小事记在了心里。';
  if (!accept) {
    if (e.alt === 'tiredmp') {
      let loss = Math.min(s.mp, 20);
      s.mp -= loss;
      result = '精力 −' + loss + '。';
    } else if (e.alt && EFFECTS[e.alt]) {
      addEffect(e.alt, 4);
      result = '获得「' + EFFECTS[e.alt].name + '」，持续 4 次经历。';
    } else result = '你作出了自己的选择，继续眼前的生活。';
  } else {
    let v = e.amount;
    switch (e.effect) {
      case 'plant':
        addPlant(v);
        result = '获得「' + HERB_BOOK.find((x) => x.id === v).name + '」×1。';
        break;
      case 'bone':
        grantBone(v, e.name);
        result = '获得随机部位 ' + v + ' 年魂骨。';
        break;
      case 'knowledge': {
        let n = addKnowledge(v * knowledgeCoef());
        result = '学识 +' + n + '。';
        break;
      }
      case 'academylesson': {
        let n = addKnowledge(v * knowledgeCoef()),
          xp = eventReward(1);
        xpGain(xp);
        if (s.academy) s.academy.contribution += 15;
        result = '学识 +' + n + '，修为 +' + xp + '，学院贡献 +15。';
        break;
      }
      case 'lossgold': {
        let n = Math.min(s.gold, v);
        s.gold -= n;
        result = '金币 −' + n + '。';
        break;
      }
      case 'lossmp': {
        let n = Math.min(s.mp, v);
        s.mp -= n;
        result = '精力 −' + n + '。';
        break;
      }
      case 'losshp': {
        let n = Math.min(Math.max(0, s.hp - 1), v);
        s.hp -= n;
        result = '生命 −' + n + '。';
        break;
      }
      case 'ailment':
        addEffect(v, 5);
        result = '获得「' + EFFECTS[v].name + '」，持续 5 次经历。';
        break;
      case 'gold':
        s.gold += v;
        result = '金魂币 +' + v;
        break;
      case 'herbs':
        s.herbs += v;
        result = '药草 +' + v;
        break;
      case 'xp':
        xpGain(eventReward(v));
        result = '获得一些修炼心得。';
        break;
      case 'hp':
        s.hp = Math.min(hpMax(), s.hp + Math.round(hpMax() * v));
        result = '恢复部分生命。';
        break;
      case 'mp':
        s.mp = Math.min(mpMax(), s.mp + Math.round(mpMax() * v));
        result = '恢复部分精力。';
        break;
      case 'buyherb':
        if (s.gold < v) {
          message = '金魂币不足。';
          return;
        }
        s.gold -= v;
        s.herbs++;
        result = '花费 ' + v + ' 金魂币，药草 +1。';
        break;
      case 'buff':
        addEffect(v, 6);
        result = '获得「' + EFFECTS[v].name + '」，持续 6 次经历。';
        break;
      case 'cleanse':
        s.effects = s.effects.filter((x) => EFFECTS[x.id].kind === 'good');
        s.hp = Math.min(hpMax(), s.hp + Math.round(hpMax() * 0.3));
        result = '负面状态清除，生命恢复。';
        break;
      case 'riskherbs':
        s.herbs += v;
        if (Math.random() < 0.5) {
          addEffect('poison', 5);
          result = '药草 +3，但留下了余毒。';
        } else result = '安全采集，药草 +3。';
        break;
      case 'manual':
        if (s.gold < v) {
          message = '金魂币不足。';
          return;
        }
        s.gold -= v;
        xpGain(eventReward(0.5));
        addEffect('inspired', 4);
        result = '获得修为，并进入顿悟状态。';
        break;
      case 'rescue':
        s.gold += v;
        if (Math.random() < 0.4) addEffect('injury', 7);
        result =
          '获得 ' +
          v +
          ' 金币答谢。' +
          (effect('injury') ? '落石使你受了重伤。' : '你及时避开了落石。');
        break;
      case 'insight':
        xpGain(eventReward(v));
        addEffect('inspired', 8);
        result = '修为增长，获得 8 次经历的顿悟。';
        break;
      case 'spring':
        s.hp = hpMax();
        s.mp = mpMax();
        s.effects = s.effects.filter((x) => EFFECTS[x.id].kind === 'good');
        result = '生命与精力恢复，负面状态清除。';
        break;
      case 'treasure':
        s.gold += v;
        s.herbs += 4;
        result = '金魂币 +' + v + '，药草 +4。';
        break;
      case 'epiphany':
        xpGain(eventReward(v));
        addEffect('inspired', 12);
        addEffect('blessed', 8);
        result = '大幅增进修为，获得顿悟与气运。';
        break;
      case 'miracle':
        xpGain(eventReward(v));
        s.effects = s.effects.filter((x) => EFFECTS[x.id].kind === 'good');
        s.hp = hpMax();
        addEffect('focused', 10);
        result = '修为增长，伤势尽去，心神凝聚。';
        break;
    }
  }
  log('【' + EVENT_RARITIES[e.rarity].name + '·' + e.name + '】' + result, 'event');
  s.event = null;
  message = result;
}

function train() {
  if (s.battle || s.event || s.absorption || s.level >= soulLevelCap() || s.mp < 18) return false;
  let value = Math.round(
    trainingBase() *
      (effect('inspired') ? 1.5 : 1) *
      (effect('injury') ? 0.75 : effect('wound') ? 0.88 : 1),
  );
  s.mp -= 18;
  xpGain(value);
  log('静心修炼，修为 +' + value + '。');
  advance();
  if (Math.random() < 0.025) {
    addEffect('wound', 4);
    log('连续运转魂力令经脉疲惫，暂时进入疲劳状态。', 'loss');
  }
  return true;
}

function rest() {
  if (s.battle || s.event || s.absorption) return false;
  let injury = s.effects.find((e) => e.id === 'injury');
  if (injury) injury.left -= 2;
  s.hp = Math.min(hpMax(), s.hp + Math.ceil(hpMax() * 0.5));
  s.mp = mpMax();
  log('休整并调息，恢复全部精力与半数生命，重伤恢复加快。');
  advance();
  return true;
}

function heal() {
  if (s.battle || s.event || s.absorption || s.gold < 18) return false;
  s.gold -= 18;
  s.effects = s.effects.filter((e) => EFFECTS[e.id].kind === 'good');
  s.hp = hpMax();
  log('请当地医者疗伤，花费 18 金魂币，伤势和余毒清除。');
  advance();
  return true;
}

function explore() {
  if (s.battle || s.event || s.absorption) return false;
  let x = rand(0, 4);
  if (x === 0) {
    s.herbs++;
    log('在' + loc().region + '走动时，你采得一株药草。');
  } else if (x === 1) {
    s.gold += rand(8, 18);
    log('在' + loc().region + '帮忙做事，得到了一些报酬。');
  } else if (x === 2) {
    xpGain((25 + s.talent * 3) * 0.7);
    log('观察' + loc().region + '的日常，令你对武魂的运用有了新的想法。');
  } else if (x === 3) {
    s.mp = Math.min(mpMax(), s.mp + 12);
    log('在' + loc().region + '散步，精神放松，精力 +12。');
  } else {
    log('你沿着' + loc().region + '的熟悉道路前行，留意身边的变化。');
  }
  advance();
  return true;
}

// 永久准入条件与临时行动限制分开，地图计数、按钮说明和实际旅行共用。
function locationUnlockReason(location) {
  if (!s || !location) return '地点不存在';
  if (location.id === 'nuoding' && s.total < 3) return '先完成 3 次经历';
  if (s.age < location.minAge) return '需年满 ' + location.minAge + ' 岁';
  if (s.level < location.minLv) return '需达到 ' + location.minLv + ' 级';
  return '';
}
function travelBlockReason(location) {
  const reason = locationUnlockReason(location);
  if (reason) return reason;
  if (location.id === s.location) return '正在此处';
  if (!freeAction()) return '请先完成当前行动';
  if (s.gold < location.cost) return '路费不足';
  return '';
}
function canTravel(location) {
  return !travelBlockReason(location);
}

function travel(id) {
  let l = LOCS.find((x) => x.id === id);
  if (!l || !canTravel(l)) return false;
  const route = worldRouteText(s.location, id);
  if (s.party) dismissParty();
  s.gold -= l.cost;
  s.location = id;
  s.mapFocus = id;
  // 固定队友也有自己的日程，不能因玩家旅行而瞬移。
  ensureContacts();
  log(
    (s.age < 12 ? '在长辈陪同下，' : '') +
      '你抵达了' +
      l.name +
      '，花费路费 ' +
      l.cost +
      ' 金魂币。' +
      (route ? '路线：' + route + '。' : ''),
  );
  advance();
  return true;
}

function buyHerb() {
  return buyMarketItem('herb');
}

function playerAtk() {
  return playerStats().attack;
}

function huntAllowed() {
  return !s.pendingRing && !s.absorption && gate() && loc().hunt >= s.rings.length + 1;
}

function ringYears(slot, tier) {
  return Math.round(BASE_YEARS[slot] * [0.7, 1, 1.35][tier]);
}

function ringSkill(r, i) {
  if (isPagoda()) return pagodaSkill(r, i);
  return storedSoulSkill(r) || legacyRingSkill(r, i);
}
function legacyRingSkill(r, i) {
  if (isPagoda()) return pagodaSkill(r, i);
  let b = BEASTS.find((x) => x.id === r.beastId) || BEASTS[0];
  let ageCoeff = Math.max(0.6, 1 + 0.22 * Math.log2(Math.max(50, r.years) / 100)),
    slotCoeff = 1 + i * 0.025,
    bonus = ageCoeff * slotCoeff;
  let k = {
    ...b,
    ageCoeff,
    slotCoeff,
    bonus,
    cost: b.cost + i * 2 + Math.ceil(Math.max(0, ageCoeff - 1) * 7),
    factor: b.factor * bonus,
    healRatio: Math.min(0.42, 0.12 * bonus),
    shieldRatio: Math.min(0.62, 0.16 * bonus),
    dotPoison: 0.36 * bonus,
    dotBurn: 0.42 * bonus,
    focusAtk: Math.min(0.75, 0.22 * bonus),
    focusDR: Math.min(0.32, 0.1 * bonus),
    breakBonus: Math.min(0.6, 0.15 * bonus),
    controlChance: Math.min(0.95, 0.56 + 0.11 * bonus),
    label: '第' + (i + 1) + '魂技 · ' + b.skill,
  };
  if (soul().type === '辅助') {
    k.healRatio *= 1.15 + education().specialty * 0.003;
    k.shieldRatio *= 1.15 + education().specialty * 0.003;
  }
  let pct = (n) => Math.round(n * 100) + '%';
  k.evasionBonus = Math.min(0.4, 0.1 * bonus);
  k.restoreRatio = Math.min(0.4, 0.12 * bonus);
  let hit = k.factor ? '造成攻击 ' + pct(k.factor) + ' 的伤害；' : '';
  let text = {
    restore:
      '恢复最大精力 ' +
      pct(k.restoreRatio) +
      ' 与最大生命 ' +
      pct(k.healRatio * 0.4) +
      '，净化中毒。',
    evade: '闪避率提高 ' + pct(k.evasionBonus) + '，持续 2 回合。',
    poison: hit + '中毒 3 回合，每回合为攻击 ' + pct(k.dotPoison) + '。',
    root: hit + '基础束缚率 ' + pct(k.controlChance) + '，持续 1 回合，越限敌人有额外抗性。',
    break: hit + '破甲 3 回合，直接伤害增幅 ' + pct(k.breakBonus) + '。',
    flurry: '连续斩击，总伤害为攻击 ' + pct(k.factor) + '。',
    shield: '获得最大生命 ' + pct(k.shieldRatio) + ' 的护盾，持续 3 回合。',
    heal: '恢复最大生命 ' + pct(k.healRatio) + '，净化中毒。',
    burn: hit + '灼烧 3 回合，每回合为攻击 ' + pct(k.dotBurn) + '。',
    focus: '战意持续 3 回合，伤害提高 ' + pct(k.focusAtk) + '，减伤 ' + pct(k.focusDR) + '。',
  };
  k.desc = text[k.effect];
  return k;
}

function startTraining(amount, kind = 'train') {
  if (
    !s ||
    s.event ||
    s.battle ||
    s.training ||
    s.absorption ||
    AI_CLIENT.dialogueBusy ||
    !['train', 'study'].includes(kind) ||
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > 250
  )
    return false;
  if (kind === 'train' && (gate() || s.level >= soulLevelCap())) {
    message = '已到魂环瓶颈。可以猎魂，或选择研学来推进当地生活。';
    return false;
  }
  s.training = {
    planned: amount,
    remaining: amount,
    trained: 0,
    rested: 0,
    studied: 0,
    kind,
    running: true,
    startAge: s.age,
  };
  log('开始' + (kind === 'study' ? '当地研学' : '闭关修炼') + '，计划 ' + amount + ' 次经历。');
  return true;
}

function finishTraining(reason = '计划完成') {
  if (!s.training) return;
  let t = s.training;
  log(
    reason + '：修炼 ' + t.trained + ' 次、休整 ' + t.rested + ' 次、研学 ' + t.studied + ' 次。',
    'level',
  );
  if (t.kind === 'study' && t.studied) addEffect('focused', 6);
  s.training = null;
  message = reason;
}

function trainingStep() {
  let t = s && s.training;
  if (!t || !t.running || s.event || s.battle) return false;
  if (t.remaining <= 0) {
    finishTraining();
    return false;
  }
  if (t.kind === 'train' && (gate() || s.level >= soulLevelCap())) {
    finishTraining('达到魂环瓶颈，闭关结束');
    return false;
  }
  if (t.kind === 'study') {
    studyOnce();
    t.studied++;
  } else if (s.mp < 18 || effect('injury') || s.hp < hpMax() * 0.3) {
    rest();
    t.rested++;
  } else {
    train();
    t.trained++;
  }
  t.remaining--;
  if (t.remaining <= 0) finishTraining();
  else if (t.kind === 'train' && (gate() || s.level >= soulLevelCap()))
    finishTraining('达到魂环瓶颈，闭关结束');
  return true;
}
