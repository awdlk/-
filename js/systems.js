// 天赋、炼化、社交和学院规则。副作用从各动作函数进入，统一通过 advance 推进经历。

function aptitude(talent = s.talent) {
  // 6 级为标准天赋；低天赋惩罚与高天赋收益在同一张表中标定。
  const values = [0, 0.15, 0.38, 0.51, 0.74, 0.87, 1, 1.1, 1.2, 1.3, 1.4];
  if (talent <= 10) return values[clamp(Math.floor(talent), 1, 10)];
  if (talent < 20) return values[10];
  return Math.min(2.2, 2 + 0.02 * Math.sqrt(talent - 20));
}

function talentCoef() {
  return (aptitude() + permanentMods().aptitude) * (effect('meridians') ? 1.15 : 1);
}

function permanentMods() {
  let m = {
    atk: 0,
    def: 0,
    speed: 0,
    hp: 0,
    mp: 0,
    aptitude: 0,
    insight: 0,
  };
  for (let id of s.consumedPlants || []) {
    let p = HERB_BOOK.find((x) => x.id === id);
    if (p && p.mods) for (let k in p.mods) m[k] += p.mods[k];
  }
  return m;
}

function knowledgeGain(base) {
  return round1(
    Math.min(Math.max(0, 300 - s.knowledge), Math.max(0, base) / (1 + s.knowledge / 80)),
  );
}

function addKnowledge(base) {
  let n = knowledgeGain(base);
  s.knowledge = round1(s.knowledge + n);
  return n;
}

function education() {
  return (
    s.education || {
      combat: 0,
      fitness: 0,
      specialty: 0,
    }
  );
}

function mentor() {
  return (s.social || []).find((n) => n.id === s.mentor) || null;
}

function academyEnvironment() {
  return atAcademy() ? ACADEMY_TIERS[academy().tier].environment : 1;
}

function academyMentorBonus() {
  return atAcademy() && s.academy.tutor ? 0.05 + (s.academy.rank >= 2 ? 0.03 : 0) : 0;
}

function freeAction() {
  return (
    !!s &&
    !s.battle &&
    !s.event &&
    !s.training &&
    !s.absorption &&
    !AI_CLIENT.dialogueBusy &&
    !AI_CLIENT.interventionBusy
  );
}

function addPlant(id, n = 1) {
  if (!HERB_BOOK.some((p) => p.id === id)) return false;
  s.plants[id] = (s.plants[id] || 0) + n;
  return true;
}

// 预览可以传入尚未获得的魂环，无需临时改写待吸收状态。
function absorptionInfo(kind, key, ringItem = s.pendingRing) {
  let item,
    steps,
    base,
    difficulty = 0,
    name,
    level = 1;
  if (kind === 'ring') {
    item = ringItem;
    if (!item) return null;
    name = item.years + ' 年魂环';
    steps = 4 + s.rings.length * 2 + item.tier * 2;
    base = 0.92 - item.tier * 0.1;
    difficulty = Math.max(0, item.years / BASE_YEARS[s.rings.length] - 1) * 0.06;
  } else if (kind === 'bone') {
    item = s.bones.find((b) => b.id === key);
    if (!item || item.absorbed) return null;
    name = item.name;
    steps = 5 + Math.ceil(Math.log2(1 + item.years / 1000)) * 2;
    base = 0.9;
    difficulty = Math.max(0, Math.log2(item.years / 1000)) * 0.018;
    level = Math.min(70, Math.max(1, Math.floor(Math.log10(item.years)) * 10 - 20));
  } else if (kind === 'plant') {
    item = HERB_BOOK.find((p) => p.id === key);
    if (!item || !(s.plants[key] > 0) || (s.consumedPlants || []).includes(key)) return null;
    name = item.name;
    steps = item.steps;
    base = item.success;
    level = item.level;
  } else return null;
  let guidance =
    (atAcademy() ? 0.025 * academy().tier : 0) +
    (kind === 'ring' ? item.protection || 0 : 0) +
    education().specialty * 0.001;
  let chance = clamp(
    base +
      0.2 * (talentCoef() - 1) +
      (0.06 * s.knowledge) / (s.knowledge + 60) +
      guidance -
      difficulty -
      (effect('injury') ? 0.12 : 0),
    0.2,
    0.99,
  );
  return {
    kind,
    key,
    name,
    item,
    level,
    steps: Math.max(1, Math.ceil(steps / talentCoef())),
    chance,
  };
}

function startAbsorption(kind, key) {
  if (!freeAction()) return false;
  let q = absorptionInfo(kind, key);
  if (!q || s.level < q.level) return false;
  if (
    kind === 'ring' &&
    !validBeastYears(
      BEASTS.find((beast) => beast.id === q.item.beastId),
      q.item.years,
    )
  )
    return false;
  if (kind === 'plant') s.plants[key]--;
  if (kind === 'ring') s.pendingRing = null;
  s.absorption = {
    kind,
    key,
    name: q.name,
    item: JSON.parse(JSON.stringify(q.item)),
    planned: q.steps,
    remaining: q.steps,
    chance: q.chance,
    running: true,
  };
  log(
    '开始炼化「' +
      q.name +
      '」：预计 ' +
      q.steps +
      ' 次经历，成功率 ' +
      Math.round(q.chance * 100) +
      '%。',
  );
  return true;
}

function absorptionStep() {
  let a = s && s.absorption;
  if (!a || !a.running || s.event || s.battle) return false;
  a.remaining--;
  s.mp = Math.max(0, s.mp - 3);
  advance(false);
  if (a.remaining <= 0) {
    s.absorption = null;
    let ok = Math.random() < a.chance;
    if (ok) {
      if (a.kind === 'ring') {
        s.rings.push(a.item);
        beginSoulSkillGeneration(a.item, 'ring', s.rings.length - 1);
        xpGain(0);
        log(
          '成功吸收 ' +
            a.name +
            (a.item.skillStatus === 'pending'
              ? '，正在领悟魂技。'
              : '，领悟「' + ringSkill(a.item, s.rings.length - 1).skill + '」。'),
          'level',
        );
      } else if (a.kind === 'bone') {
        let b = s.bones.find((x) => x.id === a.key);
        if (b) {
          b.absorbed = true;
          beginSoulSkillGeneration(b, 'bone');
          s.equipped[b.slot] = b.id;
        }
        log('魂骨炼化成功，已融入对应部位。', 'level');
      } else {
        let p = HERB_BOOK.find((x) => x.id === a.key);
        if (p.kind === 'immortal') s.consumedPlants.push(p.id);
        if (p.id === 'tulip') evolvePagoda();
        if (p.xp) xpGain(p.xp);
        if (p.knowledge) addKnowledge(p.knowledge);
        if (p.buff) addEffect(p.buff, p.id === 'meridian' ? 10 : p.id === 'lingzhi' ? 6 : 4);
        if (p.cleanse) s.effects = s.effects.filter((e) => EFFECTS[e.id].kind === 'good');
        log('成功炼化「' + p.name + '」。' + p.desc, 'level');
      }
      message = '炼化成功：' + a.name;
    } else {
      addEffect('wound', 4);
      s.hp = Math.max(1, s.hp - Math.min(80, Math.round(hpMax() * 0.08)));
      log(
        '「' +
          a.name +
          '」炼化失败，疲劳 4 次经历并损失少量生命。' +
          (a.kind === 'bone' ? '魂骨仍在，可休整后再次尝试。' : '材料已消耗，可重新寻找。'),
        'loss',
      );
      message = '炼化失败，详情已记入成长纪事。';
    }
    s.hp = Math.min(s.hp, hpMax());
    s.mp = Math.min(s.mp, mpMax());
  }
  return true;
}

function cancelAbsorption() {
  let a = s.absorption;
  if (!a || a.remaining < a.planned) return false;
  if (a.kind === 'plant') addPlant(a.key);
  if (a.kind === 'ring') s.pendingRing = a.item;
  s.absorption = null;
  return true;
}

function discardPendingRing() {
  if (!s.pendingRing || s.battle || s.event || s.training || s.absorption) return false;
  const ring = s.pendingRing,
    beast = BEASTS.find((entry) => entry.id === ring.beastId);
  s.pendingRing = null;
  log(
    '你判断这枚 ' +
      ring.years +
      ' 年' +
      (beast?.name || '魂兽') +
      '魂环并不适合自己，选择放弃吸收。魂环随后消散。',
  );
  message = '已放弃这枚魂环，可以重新选择猎魂目标。';
  return true;
}

function collectPlants() {
  if (!freeAction()) return false;
  let r = Math.random(),
    id = r < 0.62 ? null : r < 0.88 ? 'ginseng' : s.level >= 10 ? 'lingzhi' : 'ginseng';
  if (id) {
    addPlant(id);
    log('在' + loc().region + '采得「' + HERB_BOOK.find((x) => x.id === id).name + '」×1。');
  } else {
    s.herbs++;
    log('采得普通疗伤草药 ×1，固定恢复 ' + herbHealing() + ' 生命。');
  }
  advance();
  return true;
}

function buyPlant(id) {
  return buyMarketItem('plant:' + id);
}

function ensureContacts() {
  initNPCs();
}

function nearbyContacts() {
  return (s.social || []).filter((n) => npcAvailable(n));
}

function relation(n) {
  return n.favor < 0
    ? '疏远'
    : n.favor < 20
      ? '陌生'
      : n.favor < 40
        ? '熟识'
        : n.favor < 60
          ? '朋友'
          : n.favor < 80
            ? '好友'
            : '挚友';
}

function socialAction(id, action) {
  if (!freeAction()) return false;
  ensureContacts();
  let n = nearbyContacts().find((x) => x.id === id);
  if (!n) return false;
  let text = '';
  if (action === 'chat') {
    n.favor = clamp(n.favor + 5, -100, 100);
    text = '交流近况，好感 +5。';
  } else if (action === 'gift') {
    if (s.gold < 20) return false;
    s.gold -= 20;
    const gain = s.total - (n.lastGift ?? -100) < 5 ? 0 : 2;
    n.lastGift = s.total;
    n.favor = clamp(n.favor + gain, -100, 100);
    text = '赠送心意，金币 −20，关系 +' + gain + '。共同经历更容易拉近关系。';
  } else if (action === 'help') {
    n.favor = clamp(n.favor + 7, -100, 100);
    s.gold += 10;
    if (atAcademy()) s.academy.contribution += 5;
    text = '完成委托，好感 +7、金币 +10' + (atAcademy() ? '、贡献 +5' : '') + '。';
  } else if (action === 'consult' && n.role === '导师') {
    if (n.favor < 30 && s.gold < 12) return false;
    if (n.favor < 30) s.gold -= 12;
    let k = addKnowledge(1.2);
    xpGain(Math.round(trainingBase() * 0.4));
    n.favor = clamp(n.favor + 3, -100, 100);
    text =
      '请教课程，学识 +' +
      k +
      '、修为增加，好感 +3' +
      (n.favor - 3 < 30 ? '，请教费用 12 金币' : '') +
      '。';
  } else if (action === 'mentor' && n.role === '导师') {
    if (n.favor < 50) return false;
    s.mentor = n.id;
    text = '正式拜师，校内修炼 +5%；好感 80 后增至 +8%。';
  } else if (action === 'recommend' && n.role === '导师') {
    if (n.favor < 70 || s.recommendations.includes(n.id)) return false;
    s.recommendations.push(n.id);
    text = '获得导师推荐信，可用于高阶学院入学。';
  } else if (action === 'spar' && n.role === '同学') {
    if (!startBattle('spar', 'snake', 1, { solo: true })) return false;
    s.battle.npcId = n.id;
    s.battle.name = n.name + ' · 同学切磋';
    let b = s.battle,
      stats = soulStats(n.level, n.type);
    Object.assign(b, {
      level: n.level,
      style: n.type,
      hp: stats.hp,
      max: stats.hp,
      atk: Math.round(stats.attack * 0.46),
      defense: stats.defense,
      speed: stats.speed,
      accuracy: stats.accuracy,
      dodge: stats.dodge,
      crit: stats.crit,
      maxEnergy: stats.mp,
      energy: stats.mp,
      brain: brainForType(n.type),
      insightTurns: 0,
    });
    b.nextMove = chooseEnemyMove(b);
    readEnemyIntent(b);
    return true;
  } else return false;
  rememberInteraction(n, text);
  log('与' + n.name + '：' + text);
  advance();
  message = text;
  return true;
}

function inviteCost(n) {
  return 20 + n.level * 2;
}

function academyAdmission(a) {
  if (s.age < a.age || s.level < a.level) return '需 ' + a.age + ' 岁、' + a.level + ' 级';
  if (a.id === 'shrek' && (s.rings.length < 2 || (s.talent < 8 && s.knowledge < 20)))
    return '需 2 枚魂环，且天赋 ≥8 或学识 ≥20';
  if (a.id === 'royal' && s.background !== 'noble' && !s.recommendations.length && s.knowledge < 35)
    return '需贵族背景、推荐信或学识 ≥35';
  if (a.id === 'wuhun' && s.talent < 7 && !s.recommendations.length && s.knowledge < 45)
    return '需天赋 ≥7、推荐信或学识 ≥45';
  return '';
}

function academyAction(kind) {
  if (!freeAction() || !atAcademy()) return false;
  let a = s.academy,
    tier = academy().tier,
    env = academyEnvironment(),
    ed = s.education,
    text = '';
  let xp = 0,
    k = 0,
    cost = 0;
  if (kind === 'tutor') {
    if (a.tutor || a.contribution < 30) return false;
    a.contribution -= 30;
    a.tutor = true;
    log('申请学院教学辅导：贡献 −30，在校修炼加成 +5%，重点培养后 +8%。');
    return true;
  }
  if (kind === 'theory') {
    k = addKnowledge(0.9 * WORLD_CALENDAR.rewardMultiplier * env);
    text = '理论课：学识 +' + k + '；理论素养提高炼化安全与战斗看破。';
  } else if (kind === 'soul') {
    if (s.mp < 12 || gate() || s.level >= soulLevelCap()) return false;
    s.mp -= 12;
    xp = Math.round(trainingBase() * 0.8);
    k = addKnowledge(0.15);
    text = '魂力课：修为 +' + xp + '、学识 +' + k + '。';
  } else if (kind === 'combat') {
    ed.combat = round1(Math.min(30, ed.combat + 0.8 * env));
    text = '实战课：实战熟练度提升至 ' + ed.combat + ' / 30，影响命中与闪避。';
  } else if (kind === 'fitness') {
    ed.fitness = round1(Math.min(30, ed.fitness + 0.8 * env));
    text = '体能课：体能提升至 ' + ed.fitness + ' / 30，影响生命与速度。';
  } else if (kind === 'specialty') {
    ed.specialty = round1(Math.min(30, ed.specialty + 0.8 * env));
    text =
      soul().type +
      '专项课：武魂熟练度提升至 ' +
      ed.specialty +
      ' / 30，增强本系优势与炼化稳定性。';
  } else if (kind === 'library') {
    cost = 8;
    if (a.contribution < cost) return false;
    k = addKnowledge(2.2 * WORLD_CALENDAR.rewardMultiplier * env);
    text = '图书馆专题研读：贡献 −8、学识 +' + k + '。';
  } else if (kind === 'mimic') {
    cost = 10;
    if (tier < 2 || a.contribution < cost || s.mp < 18 || gate() || s.level >= soulLevelCap())
      return false;
    s.mp -= 18;
    xp = Math.round(trainingBase() * 1.25);
    text = '拟态修炼：贡献 −10、修为 +' + xp + '（本次额外 ×1.25）。';
  } else if (kind === 'task') {
    s.gold += 15 + tier * 5;
    a.contribution += 8;
    text = '学院值勤：金币 +' + (15 + tier * 5) + '、贡献 +8。';
  } else if (kind === 'workstudy') {
    s.gold += 12;
    text = '勤工俭学：金币 +12。';
  } else return false;
  a.contribution -= cost;
  a.courses++;
  xpGain(xp);
  log(text);
  advance();
  if (!s.event && Math.random() < EVENT_SETTINGS.academyChance)
    triggerEvent('课后的学院奇遇', 'academy');
  maybeSocialOffer();
  return true;
}

function academyRanking() {
  if (!s.academy) return [];
  let q = s.academy,
    score = Math.round(
      s.level * 3 +
        s.spars * 2 +
        q.courses * 2 +
        Math.min(s.knowledge, 100) +
        (s.champion ? 30 : 0),
    );
  return [
    {
      name: s.name,
      score,
      self: true,
    },
    ...(s.social || [])
      .filter(
        (n) =>
          npcDefinition(n) &&
          n.active !== false &&
          !n.travel &&
          n.location === s.location &&
          Math.abs(npcAge(n) - s.age) <= 4 &&
          npcAge(n) <= 22,
      )
      .map((n, i) => ({
        name: npcDisplayName(n),
        score: Math.round(n.level * 3 + n.talent * 2 + q.attendance * 0.8 + i * 3),
      })),
  ].sort((a, b) => b.score - a.score);
}

function yearlySocial() {
  if (s.academy) {
    let rows = academyRanking(),
      place = rows.findIndex((x) => x.self) + 1,
      reward = place === 1 ? 30 : place <= 3 ? 18 : 8;
    s.academy.contribution += reward;
    s.academy.lastRanking = {
      age: s.age,
      place,
      reward,
    };
    log('学院年度排名第 ' + place + ' / ' + rows.length + '，贡献 +' + reward + '。', 'level');
  }
}

function academyHunt() {
  if (
    !freeAction() ||
    s.party ||
    !atAcademy() ||
    !gate() ||
    s.pendingRing ||
    s.academy.contribution < 30 ||
    s.rings.length >= academy().hunt
  )
    return false;
  const years = ringYears(s.rings.length, 0),
    beast = huntableBeastsAt(s.location, years, soul().type)[0];
  if (!beast) return false;
  if (!startBattle('hunt', beast.id, 0, { academyTeam: true })) return false;
  s.academy.contribution -= 30;
  s.battle.schoolTeam = true;
  s.battle.companion = createCompanion({
    name: academy().name + '猎魂队',
    level: 20 + academy().tier * 12,
    type: '防御',
  });
  s.battle.companion.id = 'academy-team';
  s.battle.companions = [s.battle.companion];
  s.battle.protection = 0.14;
  s.battle.enemyTarget = chooseEnemyTarget(s.battle);
  return true;
}

function initV5() {
  s.market = {
    stock: {},
    auctions: {},
  };
  s.plants = {
    ginseng: 1,
  };
  s.consumedPlants = [];
  s.absorption = null;
  s.pendingRing = null;
  s.social = [];
  s.party = null;
  s.mentor = null;
  s.recommendations = [];
  s.education = {
    combat: 0,
    fitness: 0,
    specialty: 0,
  };
  ensureContacts();
}
