// 存档结构校验与 v2–v7 历史兼容；当前入口在 migration.js。
// 30 次等历史常量属于旧版本协议，不能随当前日历一起修改。
function legacyYearNeed(revision, talent) {
  if (revision >= 8) return WORLD_CALENDAR.actionsPerYear;
  if (revision >= 5) return 30;
  return revision >= 3 ? 18 + Math.min(talent, 20) * 2 : 16 + Math.min(talent, 10) * 3;
}

function validCustomSoul(c) {
  return (
    c &&
    typeof c.name === 'string' &&
    c.name.length > 0 &&
    c.name.length <= 16 &&
    Number.isInteger(c.grade) &&
    !!GRADES[c.grade] &&
    ['强攻', '控制', '敏攻', '防御', '辅助', '食物'].includes(c.type) &&
    Number.isFinite(c.atk) &&
    c.atk > 0.5 &&
    c.atk < 2 &&
    typeof c.mark === 'string'
  );
}

function validState(o) {
  return (
    o &&
    o.version === 2 &&
    typeof o.name === 'string' &&
    ((Number.isInteger(o.spirit) && SPIRITS[o.spirit]) || validCustomSoul(o.customSoul)) &&
    Number.isInteger(o.talent) &&
    (validInnate(o.talent) || ((o.rulesRev || 2) < 7 && o.talent >= 11 && o.talent <= 19)) &&
    Number.isInteger(o.level) &&
    o.level >= 1 &&
    o.level <= 99 &&
    Number.isInteger(o.age) &&
    o.age >= 6 &&
    LOCS.some((l) => l.id === o.location) &&
    ['yearStep', 'total', 'hp', 'mp', 'gold', 'herbs', 'exp', 'wins', 'spars'].every(
      (k) => Number.isFinite(o[k]) && o[k] >= 0,
    ) &&
    Array.isArray(o.rings) &&
    o.rings.length <= 9 &&
    o.rings.every(
      (r) =>
        BEASTS.some((b) => b.id === r.beastId) &&
        Number.isFinite(r.years) &&
        r.years > 0 &&
        [0, 1, 2].includes(r.tier),
    ) &&
    Array.isArray(o.effects) &&
    o.effects.every((e) => EFFECTS[e.id] && Number.isFinite(e.left)) &&
    Array.isArray(o.log) &&
    o.log.every((e) => typeof e.text === 'string') &&
    (!o.event || EVENTS.some((e) => e.id === o.event.id)) &&
    (!o.battle ||
      (Array.isArray(o.battle.messages) &&
        o.battle.cd &&
        ['hp', 'max', 'atk', 'turn', 'usedTurns'].every((k) => Number.isFinite(o.battle[k]))))
  );
}

function normalizeLegacySave() {
  if (!Number.isInteger(s.encounterCount) || s.encounterCount < 0) s.encounterCount = 0;
  if (!Number.isFinite(s.knowledge) || s.knowledge < 0) s.knowledge = 0;
  if (s.background === 'custom' && !validCustomBackground(s.customBackground)) {
    s.background = 'unknown';
    s.customBackground = null;
  }
  if (s.background !== 'custom' && !BACKGROUNDS.some((b) => b.id === s.background))
    s.background = 'unknown';
  if (!Array.isArray(s.bones)) s.bones = [];
  s.bones = s.bones.filter(
    (b) =>
      b &&
      typeof b.id === 'string' &&
      BONE_SLOTS.some((x) => x.id === b.slot) &&
      Number.isFinite(b.years) &&
      b.years > 0 &&
      typeof b.name === 'string',
  );
  s.boneSeq = Math.max(s.bones.length, Number.isInteger(s.boneSeq) ? s.boneSeq : 0);
  if (!s.equipped || typeof s.equipped !== 'object') s.equipped = {};
  for (const slot of Object.keys(s.equipped))
    if (!s.bones.some((b) => b.id === s.equipped[slot] && b.slot === slot)) delete s.equipped[slot];
  if (
    s.academy &&
    (!ACADEMIES.some((a) => a.id === s.academy.id) ||
      !['attendance', 'contribution', 'rank', 'assessments', 'pending'].every(
        (k) => Number.isInteger(s.academy[k]) && s.academy[k] >= 0,
      ) ||
      s.academy.rank > 2)
  )
    s.academy = null;
  if (s.rulesRev < 3) {
    let oldLimit = legacyYearNeed(2, s.talent);
    s.yearStep = Math.min(yearNeed() - 1, Math.floor((s.yearStep / oldLimit) * yearNeed()));
  }
  s.rulesRev = 4;
  if (s.event && s.event.guaranteed) {
    let event = EVENTS.find((e) => e.id === s.event.id);
    if (event && event.rarity < 3) {
      let candidates = EVENTS.filter(
        (e) => e.rarity >= 3 && !e.academy && s.level >= e.lv && s.age >= e.age,
      );
      if (candidates.length) s.event.id = candidates[rand(0, candidates.length - 1)].id;
    }
  }
  if (s.training) {
    let t = s.training;
    if (
      !Number.isInteger(t.remaining) ||
      t.remaining < 1 ||
      t.remaining > 250 ||
      !['train', 'study'].includes(t.kind)
    )
      s.training = null;
    else t.running = false;
  }
  if (s.battle && (!s.battle.style || !s.battle.playerHistory)) initBrain(s.battle);
  if (s.battle && typeof s.battle.intentKnown !== 'boolean') readEnemyIntent(s.battle);
  s.hp = Math.min(s.hp, hpMax());
  s.mp = Math.min(s.mp, mpMax());
}

function normalizePreviousSave() {
  let old = s.rulesRev || 2;
  let oldStep = s.yearStep,
    oldNeed = legacyYearNeed(old, s.talent);
  normalizeLegacySave();
  if (old < 5) {
    s.yearStep = Math.min(29, Math.floor((oldStep / oldNeed) * 30));
    s.knowledge = round1(Math.min(300, s.knowledge / 10));
    for (let b of s.bones) b.absorbed = true;
    log(
      '历史规则迁移：学识换算至新尺度，已吸收魂环与已获得魂骨保留；年度进度将在当前规则迁移中统一换算。',
      'level',
    );
  }
  s.rulesRev = 5;
  s.knowledge = clamp(round1(s.knowledge || 0), 0, 300);
  if (!s.plants || typeof s.plants !== 'object')
    s.plants = {
      ginseng: 1,
    };
  for (let key in s.plants)
    if (
      !HERB_BOOK.some((p) => p.id === key) ||
      !Number.isInteger(s.plants[key]) ||
      s.plants[key] < 0
    )
      delete s.plants[key];
  if (!Array.isArray(s.consumedPlants)) s.consumedPlants = [];
  s.consumedPlants = [
    ...new Set(
      s.consumedPlants.filter((id) => HERB_BOOK.some((p) => p.id === id && p.kind === 'immortal')),
    ),
  ];
  if (!Array.isArray(s.social)) s.social = [];
  s.social = s.social.filter(
    (n) =>
      n &&
      typeof n.id === 'string' &&
      typeof n.name === 'string' &&
      LOCS.some((l) => l.id === n.location) &&
      TYPES[n.type] &&
      Number.isFinite(n.level) &&
      Number.isFinite(n.favor),
  );
  if (!s.education)
    s.education = {
      combat: 0,
      fitness: 0,
      specialty: 0,
    };
  for (let k of ['combat', 'fitness', 'specialty'])
    s.education[k] = clamp(Number(s.education[k]) || 0, 0, 30);
  if (!Array.isArray(s.recommendations)) s.recommendations = [];
  if (s.academy && !Number.isFinite(s.academy.courses)) s.academy.courses = 0;
  if (!s.pendingRing || !BEASTS.some((b) => b.id === s.pendingRing.beastId)) s.pendingRing = null;
  if (s.absorption) {
    let a = s.absorption;
    if (
      !['ring', 'bone', 'plant'].includes(a.kind) ||
      !Number.isInteger(a.remaining) ||
      a.remaining < 1 ||
      !a.item ||
      !Number.isFinite(a.chance)
    )
      s.absorption = null;
    else a.running = false;
  }
  if (s.party) {
    const members = partyMembers()
      .filter(
        (m, i, all) =>
          (m.service || s.social.some((n) => n.id === m.npcId)) &&
          all.findIndex((e) => e.npcId === m.npcId) === i,
      )
      .slice(0, PARTY_LIMIT);
    s.party = members.length ? { ...s.party, members, location: s.location } : null;
  }
  if (s.mentor && !s.social.some((n) => n.id === s.mentor)) s.mentor = null;
  ensureContacts();
  if (s.battle) {
    if (!Number.isFinite(s.battle.level)) s.battle.level = s.level;
    if (old < 5) {
      s.battle.insightTurns = 0;
      readEnemyIntent(s.battle);
    }
  }
  s.hp = Math.min(s.hp, hpMax());
  s.mp = Math.min(s.mp, mpMax());
}

function normalizeV7Save() {
  const previousRevision = s.rulesRev || 2;
  const previousHP = s.hp,
    previousMP = s.mp;
  normalizePreviousSave();
  initMarket();
  if (previousRevision < 6) {
    // v5 的最大生命公式留在迁移路径中，避免角色更新后突然满血或濒死。
    const oldHPMax = Math.round(
      (160 + s.level * 18 + s.rings.length * 32 + (soul().type === '防御' ? 40 : 0)) *
        (1 + bgMod('hp') + boneMods().hp + permanentMods().hp + education().fitness * 0.0025),
    );
    const oldMPMax = Math.round(
      (55 + Math.floor(s.level * 1.3) + s.rings.length * 8 + boneMods().mp + permanentMods().mp) *
        (1 + bgMod('mp')),
    );
    s.hp = clamp(Math.round((previousHP / oldHPMax) * hpMax()), 1, hpMax());
    s.mp = clamp(Math.round((previousMP / oldMPMax) * mpMax()), 0, mpMax());
    if (s.battle) {
      const battle = s.battle,
        ratio = battle.hp / battle.max;
      const move = battle.nextMove,
        known = battle.intentKnown;
      initBrain(battle);
      battle.hp = Math.max(1, Math.round(battle.max * ratio));
      battle.nextMove = move;
      battle.intentKnown = known;
      if (battle.companion) battle.companion = createCompanion(battle.companion);
    }
    if (s.absorption && s.event) {
      s.deferredEvent = s.event;
      s.event = null;
    }
    log('更新为六系境界数值；生命和精力按剩余比例换算，等级与年龄保留。', 'level');
  }
  if (previousRevision < 7) {
    if (s.talent >= 11 && s.talent <= 19) {
      const old = s.talent;
      s.talent = 10;
      log('先天魂力 ' + old + ' 已按新规则调整为 10；当前魂力等级和年龄保留。', 'level');
    }
    if (soul().name === '七宝琉璃塔' && (s.level > 79 || s.rings.length > 7)) {
      s.spirit = SPIRITS.find((sp) => sp.name === '九宝琉璃塔').id;
      s.customSoul = null;
      log('旧角色已超过七宝上限，武魂换为九宝琉璃塔，保留已有等级与魂环。', 'level');
    }
    if (isPagoda() && s.consumedPlants.includes('tulip')) evolvePagoda();
    if (s.battle && isPagoda()) {
      s.battle.enemyPoison = 0;
      s.battle.enemyBurn = 0;
      s.battle.allyAttack = 0;
    }
  }
  s.rulesRev = 7;
  if (s.battle) {
    if (!s.battle.companions) s.battle.companions = s.battle.companion ? [s.battle.companion] : [];
    for (const [index, a] of s.battle.companions.entries()) {
      a.id ||= 'legacy-ally-' + index;
      a.position ||= ['强攻', '防御'].includes(a.type) ? 'front' : 'back';
      a.threat ||= 1;
    }
    s.battle.companion = s.battle.companions[0] || null;
    if (!s.battle.enemyTarget) s.battle.enemyTarget = 'player';
  }
  if (s.battle && s.battle.companion && !Number.isFinite(s.battle.companion.maxHP))
    s.battle.companion = createCompanion(s.battle.companion);
}
