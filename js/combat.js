// 回合顺序：校验行动 → 同行攻防 → 玩家行动 → 对手反击 → 状态与下一次意图。

const INTENTS = {
  strike: '常规进攻',
  quick: '迅捷突袭',
  charge: '积蓄力量',
  heavy: '重击将至 · 适合防御',
  guard: '收拢防御 · 适合调息',
  venom: '毒素或火焰攻击',
  recover: '恢复体力',
  crush: '破盾强袭 · 防御效果减半',
  feint: '佯攻试探 · 克制连续防御',
  drain: '魂力干扰 · 削减精力',
  bind: '束缚保护者 · 暂停其行动与拦截',
};

/** 创建战斗外壳，再由 initBrain 统一计算对手属性。 */
function startBattle(kind, beastId = 'snake', tier = 1, options = {}) {
  if (s.battle || s.event || s.training || s.absorption || AI_CLIENT.dialogueBusy) return false;
  if (!['hunt', 'escort', 'spar', 'arena', 'team', 'tournament', 'final'].includes(kind))
    return false;
  if (kind === 'hunt' && !huntAllowed()) return false;
  const questAlly = options.questNPC
    ? nearbyContacts().find((n) => n.id === options.questNPC)
    : null;
  if (
    kind === 'escort' &&
    (!questAlly ||
      npcQuest(questAlly).kind !== 'hunt' ||
      npcQuest(questAlly).complete ||
      loc().hunt < npcQuest(questAlly).ring)
  )
    return false;
  if (s.party?.temporary && kind !== 'hunt') {
    message = '临时队伍只协助猎取你自己的魂环。其他挑战请邀请好友或雇请魂师。';
    return false;
  }
  if (
    kind === 'team' &&
    (!loc().arena || s.age < 12 || s.level < 20 || partyMembers().length < 1)
  ) {
    message = '组队斗魂需要在斗魂场所在城市，年满 12 岁、达到 20 级，并邀请至少一位同行。';
    return false;
  }
  if (kind === 'arena' && (!loc().arena || s.level < 20 || s.age < 12)) return false;
  if (kind === 'tournament' && (s.location !== 'tiandou' || s.level < 40 || s.champion))
    return false;
  if (kind === 'final' && (s.location !== 'wuhun' || s.level < 99 || s.rings.length < 9 || s.ended))
    return false;
  if (!Number.isInteger(tier)) return false;
  tier = clamp(tier, 0, 2);
  if (
    isPagoda() &&
    !options.academyTeam &&
    (options.solo ||
      (!partyNPCs().some((n) => !isPagoda({ name: n.spirit })) &&
        !(questAlly && !isPagoda({ name: questAlly.spirit }))))
  ) {
    message = '琉璃塔需要攻击型队友。请先在社交同行中邀请队友，再选择组队挑战。';
    return false;
  }
  const requestedBeast = BEASTS.find((beast) => beast.id === beastId),
    beast = requestedBeast || BEASTS[0],
    huntYears = ['hunt', 'escort'].includes(kind)
      ? ringYears(kind === 'escort' ? npcQuest(questAlly).ring - 1 : s.rings.length, tier)
      : 0;
  if (['hunt', 'escort'].includes(kind) && !requestedBeast) return false;
  if (['hunt', 'escort'].includes(kind) && !beastNativeTo(beast.id)) {
    message = beast.name + '不栖息在' + loc().name + '附近，请前往其分布地区。';
    return false;
  }
  if (['hunt', 'escort'].includes(kind) && beast.protected) {
    message = beast.name + '只作为珍稀生态目击记录，不能作为常规猎魂目标。';
    return false;
  }
  if (['hunt', 'escort'].includes(kind) && !beastHuntableYears(beast, huntYears)) {
    message =
      beast.maxYears && huntYears > beast.maxYears
        ? beast.name + '在当地没有达到 ' + huntYears + ' 年的稳定种群，请选择更强的魂兽。'
        : beast.name + '至少为 ' + (beast.minYears || 10) + ' 年魂兽，当前环位不能选择这个目标。';
    return false;
  }
  const names = {
    hunt: beast.name,
    escort: questAlly?.name + '的猎魂委托 · ' + beast.name,
    spar: s.location === 'village' ? '村中同龄伙伴' : '学院切磋对手',
    team: '组队斗魂',
    arena: '斗魂场 · ' + ['疾风魂师', '磐石魂师', '赤羽魂师'][rand(0, 2)],
    tournament: '魂师大赛决赛对手',
    final: '巅峰守关者',
  };
  s.battle = {
    kind,
    beastId: beast.id,
    tier,
    name: names[kind],
    level: Math.min(99, s.level + (kind === 'hunt' ? [0, 3, 7][tier] : kind === 'final' ? 5 : 0)),
    hp: 0,
    max: 0,
    atk: 0,
    turn: 1,
    cd: {},
    enemyGuard: false,
    enemyFocus: false,
    enemyPoison: 0,
    enemyBurn: 0,
    armorBreak: 0,
    playerPoison: 0,
    shield: 0,
    shieldTurns: 0,
    focus: 0,
    evade: 0,
    usedTurns: 0,
    messages: ['根据对手意图选择行动，保留精力应对重击；同行会在每个回合协同作战。'],
  };
  s.battle.playerPosition = ['辅助', '食物'].includes(soul().type) ? 'back' : 'middle';
  if (questAlly) {
    s.battle.level = npcQuest(questAlly).targetLevel;
    s.battle.questNPC = questAlly.id;
    s.battle.quest = npcQuest(questAlly);
  }
  if (kind === 'team') s.battle.level = Math.min(99, s.level + [0, 5, 10][tier]);
  initBrain(s.battle);
  if (!options.solo && s.party) attachParty(s.battle);
  if (questAlly && !battleAllies(s.battle).some((a) => a.id === questAlly.id)) {
    s.battle.companions = battleAllies(s.battle);
    s.battle.companions.push(createCompanion(questAlly));
    s.battle.companion = s.battle.companions[0];
  }
  if (isPagoda() && !options.academyTeam && !battleAllies(s.battle).some((a) => a.attack > 0)) {
    s.battle = null;
    message = '琉璃塔没有直接攻击。请先在社交同行中邀请至少一位能够攻击的队友。';
    return false;
  }
  s.battle.enemyTarget = chooseEnemyTarget(s.battle);
  if (kind === 'team') initEnemyTeam(s.battle);
  log('你在' + loc().name + '开始了' + names[kind] + '的挑战。');
  return true;
}
function initBrain(b) {
  b.level = b.level || s.level;
  b.style = ['hunt', 'escort'].includes(b.kind)
    ? BEASTS.find((beast) => beast.id === b.beastId).family
    : Object.keys(TYPES)[rand(0, 5)];
  b.brain = brainForType(b.style);
  b.aiCooldown = {};
  b.playerHistory = [];
  b.enemyHistory = [];
  const stats = soulStats(b.level, b.style);
  const hpScale = ['hunt', 'escort'].includes(b.kind)
    ? [1.35, 1.65, 1.95][b.tier]
    : b.kind === 'spar'
      ? 1.05
      : b.kind === 'arena'
        ? 1.6
        : b.kind === 'tournament'
          ? 2.5
          : 3.5;
  const atkScale = ['hunt', 'escort'].includes(b.kind)
    ? [0.54, 0.63, 0.72][b.tier]
    : b.kind === 'spar'
      ? 0.46
      : b.kind === 'final'
        ? 0.75
        : 0.64;
  b.hp = b.max = Math.round(stats.hp * hpScale);
  b.atk = Math.round(stats.attack * atkScale);
  b.defense = stats.defense;
  b.speed = stats.speed;
  b.accuracy = stats.accuracy;
  b.dodge = stats.dodge;
  b.crit = stats.crit;
  b.maxEnergy = stats.mp;
  b.energy = Math.round(stats.mp * 0.8);
  b.observations = 0;
  b.nextMove = chooseEnemyMove(b);
  readEnemyIntent(b);
}

function chooseEnemyMove(b = s.battle) {
  let hp = b.hp / b.max,
    playerHP = s.hp / hpMax(),
    history = b.playerHistory || [],
    last = history.at(-1),
    guards = history.slice(-3).filter((x) => x === 'guard' || x === 'observe').length;
  let weights = {
    strike: 20,
    quick: 8,
    charge: 9,
    heavy: 0,
    guard: 8,
    venom: 5,
    recover: 0,
    crush: 2,
    feint: 2,
    drain: 3,
    bind: 0,
  };
  if (b.brain === 'control') {
    weights.venom += 16;
    weights.drain += 9;
    if (battleAllies(b).some((a) => a.type === '防御' && a.hp > 0 && !(a.bound > 0)))
      weights.bind = 16;
  }
  if (b.brain === 'swift') {
    weights.quick += 19;
    weights.feint += 8;
  }
  if (b.brain === 'bruiser') {
    weights.charge += 13;
    weights.crush += 9;
  }
  if (b.brain === 'armored') {
    weights.guard += 15;
    weights.crush += 9;
  }
  if (b.brain === 'healer' || b.brain === 'provisioner') {
    weights.recover = hp < 0.82 ? 23 : 0;
    weights.guard += 7;
  }
  if (hp < 0.42) {
    weights.recover += 22;
    weights.guard += 8;
  }
  if (playerHP < 0.32) {
    weights.quick += 17;
    weights.strike += 8;
  }
  if (guards >= 2) {
    weights.feint += 38;
    weights.crush += 22;
    weights.strike = 4;
  }
  if (last === 'focus' || last === 'medicine') {
    weights.quick += 12;
    weights.drain += 7;
  }
  if (b.shield > hpMax() * 0.1) weights.crush += 20;
  if (b.playerPoison > 0) weights.venom = 1;
  if (b.energy < 25) {
    weights.charge += 24;
    weights.guard += 18;
  }
  if (b.enemyFocus) {
    weights.heavy = 70;
    weights.charge = 0;
    weights.guard = 2;
  }
  let costs = {
    strike: 5,
    quick: 12,
    charge: 0,
    heavy: 24,
    guard: 0,
    venom: 18,
    recover: 24,
    crush: 18,
    feint: 12,
    drain: 18,
    bind: 20,
  };
  let recent = (b.enemyHistory || []).slice(-2);
  let candidates = Object.entries(weights)
    .map(([id, weight]) => ({
      id,
      weight,
    }))
    .filter(
      (x) =>
        x.weight > 0 &&
        !(b.aiCooldown[x.id] > 0) &&
        b.energy >= costs[x.id] &&
        !(recent.length === 2 && recent.every((y) => y === x.id)),
    );
  if (!candidates.length) return 'strike';
  return weighted(candidates).id;
}

function intent() {
  return s.battle.nextMove || 'strike';
}

function readEnemyIntent(b = s.battle) {
  b.enemyTarget = chooseEnemyTarget(b);
  let delta = s.level - (b.level || s.level);
  b.readChance = clamp(playerStats().insight + delta * 0.008 + (b.scoutBonus || 0), 0.05, 0.95);
  b.intentKnown = Math.random() < b.readChance;
  b.scoutBonus = 0;
  b.scouted = false;
  if (b.intentKnown) {
    b.insightTurns = Math.max(b.insightTurns || 0, delta >= 0 ? 3 : 2);
    b.insightDodge = clamp(0.5 + delta * 0.015, 0.15, 0.7);
    b.messages.push(
      '看破下一次意图，获得洞察 ' +
        b.insightTurns +
        ' 回合：独立闪避 ' +
        Math.round(b.insightDodge * 100) +
        '%。',
    );
  }
}

function displayIntent() {
  let b = s.battle;
  const target =
    b.enemyTarget === 'player' ? s.name : battleAllies(b).find((a) => a.id === b.enemyTarget)?.name;
  return b.intentKnown
    ? INTENTS[intent()] +
        (['charge', 'guard', 'recover'].includes(intent()) ? '' : target ? ' → ' + target : '')
    : '尚未看破 · 观察提高下一次判定概率';
}

function hurtEnemy(d) {
  let b = s.battle;
  if (isPagoda() || d <= 0) {
    b.lastHit = false;
    return 0;
  }
  if (Math.random() > hitRate(combatantStats(playerStats(), b, 'player').accuracy, b.dodge)) {
    b.messages.push('对手闪避了这次攻击。');
    b.lastHit = false;
    return 0;
  }
  b.lastHit = true;
  d = Math.max(
    1,
    Math.round(
      d *
        (b.enemyGuard ? 0.38 : 1) *
        (b.armorBreak > 0 ? 1 + (b.breakBonus || 0.22) : 1) *
        (1 - damageReduction(b.defense, b.level)),
    ),
  );
  b.hp = Math.max(0, b.hp - d);
  return d;
}

function hurtPlayer(n, guard = false) {
  let b = s.battle;
  n *= 1 - (b.allyWeaken || 0);
  b.enemyTarget = resolveEnemyTarget(b);
  b.enemyHitLanded = false;
  if (['venom', 'drain'].includes(b.nextMove))
    n *= 1 - Math.min(0.6, supportValue(b, b.enemyTarget, 'element') * 0.5);
  if (b.enemyTarget !== 'player') {
    const target = battleAllies(b).find((a) => a.id === b.enemyTarget && a.hp > 0);
    if (target) return hurtCompanion(n, target);
  }
  if (s.hp <= 0) {
    const target = battleAllies(b).find((a) => a.hp > 0);
    return target ? hurtCompanion(n, target) : 0;
  }
  b.enemyHitTarget = 'player';
  n = supportPreventDamage(b, 'player', n);
  if (n <= 0) {
    b.enemyAttackHit = false;
    return 0;
  }
  let p = combatantStats(playerStats(), b, 'player'),
    dodge = Math.min(0.65, p.dodge + (b.evade > 0 ? b.evadeBonus || 0.22 : 0));
  if (
    (b.insightTurns > 0 && Math.random() < b.insightDodge) ||
    Math.random() > hitRate(b.accuracy, dodge)
  ) {
    b.enemyAttackHit = false;
    b.messages.push('你闪避了对手的攻击！');
    return 0;
  }
  b.enemyAttackHit = true;
  b.enemyHitLanded = true;
  let critical = Math.random() < b.crit;
  if (critical) b.messages.push('对手击中了要害！');
  let dmg = Math.max(
    1,
    Math.round(
      n *
        (critical ? 1.5 : 1) *
        (guard ? (b.observing ? 0.5 : 0.27) : 1) *
        (b.focus > 0 ? 1 - (b.focusDR || 0.15) : 1) *
        (effect('focused') ? 0.85 : 1) *
        (1 - damageReduction(p.defense)),
    ),
  );
  let cover = Math.min(b.allyGuard || 0, dmg);
  b.allyGuard = Math.max(0, (b.allyGuard || 0) - cover);
  dmg -= cover;
  if (cover) b.messages.push('同行掩护抵消 ' + cover + ' 伤害。');
  let shield = Math.min(b.shield, dmg);
  b.shield -= shield;
  dmg -= shield;
  s.hp = Math.max(0, s.hp - dmg);
  if (shield) b.messages.push('护盾吸收 ' + shield + ' 伤害。');
  return dmg;
}

function useMedicine() {
  if (s.herbs < 1 || s.hp >= hpMax()) return false;
  s.herbs--;
  let h = Math.min(hpMax() - s.hp, herbHealing());
  s.hp += h;
  if (s.battle) s.battle.messages.push('药草恢复 ' + h + ' 生命。');
  else {
    log('服用药草，恢复 ' + h + ' 生命。');
  }
  return true;
}

function combat(action, index) {
  let b = s.battle;
  if (!b || s.event) return false;
  if (s.hp <= 0 && !['wait', 'flee'].includes(action)) return false;
  if (s.hp > 0 && action === 'wait') return false;
  if (isPagoda() && (action === 'attack' || action === 'innate')) {
    message = '琉璃塔仅提供固定辅助魂技，请使用指挥、防御或魂环辅助。';
    return false;
  }
  if (action === 'skill' && (!Number.isInteger(index) || index < 0 || index >= s.rings.length))
    return false;
  if (action === 'bone' && !equippedBone(index)) return false;
  let skill =
    action === 'skill'
      ? ringSkill(s.rings[index], index)
      : action === 'bone'
        ? boneSkill(equippedBone(index))
        : null;
  if (skill && !canCastGenerated(skill, b)) return false;
  if (isPagoda() && action === 'bone' && (skill.factor > 0 || skill.offensive)) return false;
  if (skill?.effect === 'pagoda' && !canCastPagoda(skill, b)) return false;
  if (skill?.buff === 'invincible' && b.usedInvincible) return false;
  if (skill && ['heal', 'restore', 'shield'].includes(skill.effect) && !friendlyTarget(b)) {
    message = '请选择一名存活的辅助目标。';
    return false;
  }
  if (action === 'command' && (s.mp < 8 || !battleAllies(b).some((a) => a.hp > 0))) return false;
  if (
    action === 'position' &&
    (s.mp < 4 ||
      !index ||
      !['front', 'middle', 'back'].includes(index.position) ||
      (index.targetId !== 'player' &&
        !battleAllies(b).some((a) => a.id === index.targetId && a.hp > 0)))
  )
    return false;
  let key = skill ? (action === 'bone' ? 'bone-' + index : 'ring' + index) : action;
  if ((b.cd[key] || 0) > 0) return false;
  if (skill && s.mp < skill.cost) return false;
  if (action === 'innate' && s.mp < 18) return false;
  if (action === 'observe' && s.mp < 8) return false;
  if (action === 'medicine' && (s.herbs < 1 || s.hp >= hpMax())) return false;
  if (
    ![
      'attack',
      'command',
      'position',
      'wait',
      'guard',
      'focus',
      'innate',
      'skill',
      'bone',
      'observe',
      'medicine',
      'flee',
    ].includes(action)
  )
    return false;
  if (action === 'flee') {
    finishPartyBattle(b, false);
    s.battle = null;
    if (s.hp <= 0) s.hp = Math.ceil(hpMax() * 0.25);
    log('你从' + b.name + '的挑战中撤离，保留已有修为与魂环。');
    advance();
    message = '已撤离。先休整和调整魂技，再决定是否挑战。';
    return true;
  }
  for (let k of Object.keys(b.cd)) b.cd[k] = Math.max(0, b.cd[k] - 1);
  const controlledEnemyId = b.enemyId;
  b.command = false;
  let guard = action === 'guard' || action === 'observe',
    stun = false;
  b.observing = action === 'observe';
  const p = combatantStats(playerStats(), b, 'player');
  let atk =
    (p.attack + (isPagoda() ? 0 : b.allyAttack || 0)) * (b.focus > 0 ? 1 + (b.focusAtk || 0.3) : 1);
  atk *= supportDamageMultiplier(b, 'player', !!skill || action === 'innate');
  let critical = Math.random() < playerStats().crit;
  let power = ((atk * rand(94, 106)) / 100) * (critical ? playerStats().critMultiplier : 1);
  let hit = 0;
  if (action === 'position') {
    s.mp -= 4;
    changeFormation(b, index.targetId, index.position);
  }
  if (action === 'command') {
    s.mp -= 8;
    b.command = true;
    b.messages.push('你指挥全队协同：本回合队友命中 +8 个百分点。');
  }
  if (action === 'wait') b.messages.push('你暂时失去行动能力，队友继续作战。');
  if (action === 'attack') {
    hit = hurtEnemy(power);
    s.mp = Math.min(mpMax(), s.mp + 7);
    b.messages.push(
      hit
        ? '普通攻击' + (critical ? '暴击' : '') + '，造成 ' + hit + ' 伤害，回复 7 精力。'
        : '普通攻击未命中，回复 7 精力。',
    );
  }
  if (action === 'guard') {
    s.mp = Math.min(mpMax(), s.mp + 5);
    b.messages.push('你摆出防御姿态，本回合减伤 73%，回复 5 精力。');
  }
  if (action === 'focus') {
    s.mp = Math.min(mpMax(), s.mp + 26);
    b.messages.push('你专注调息，回复 26 精力，但本回合没有防御。');
  }
  if (action === 'medicine') useMedicine();
  if (action === 'observe') {
    s.mp -= 8;
    b.scoutBonus = 0.25;
    b.observations = (b.observations || 0) + 1;
    b.messages.push('观察使本回合减伤 50%，下一回合看破率 +25 个百分点；不获得学识。');
  }
  if (action === 'innate') {
    s.mp -= 18;
    b.cd.innate = 3;
    let type = soul().type;
    if (type === '食物') {
      let h = Math.round(hpMax() * 0.06);
      s.hp = Math.min(hpMax(), s.hp + h);
      s.mp = Math.min(mpMax(), s.mp + 24);
      b.playerPoison = 0;
      hit = hurtEnemy(power * 0.5);
      b.messages.push('食物共鸣造成 ' + hit + ' 伤害，恢复 ' + h + ' 生命、24 精力，清除中毒。');
    } else if (type === '辅助') {
      let h = Math.round(hpMax() * 0.11 * 1.15);
      s.hp = Math.min(hpMax(), s.hp + h);
      hit = hurtEnemy(power * 0.65);
      b.messages.push('武魂共鸣造成 ' + hit + ' 伤害，恢复 ' + h + ' 生命。');
    } else if (type === '防御') {
      b.shield = Math.max(b.shield, Math.round(hpMax() * 0.12));
      b.shieldTurns = 3;
      hit = hurtEnemy(power * 0.8);
      b.messages.push('武魂共鸣造成 ' + hit + ' 伤害，并形成护盾。');
    } else if (type === '控制') {
      hit = hurtEnemy(power);
      if (hit) {
        b.armorBreak = 3;
        b.breakBonus = 0.22;
      }
      b.messages.push('武魂共鸣造成 ' + hit + ' 伤害，使对手短暂破甲。');
    } else if (type === '敏攻') {
      hit = hurtEnemy(power * 1.25);
      b.evade = 2;
      b.evadeBonus = 0.22;
      b.messages.push('武魂共鸣造成 ' + hit + ' 伤害，提高本回合闪避机会。');
    } else {
      hit = hurtEnemy(power * 1.5);
      b.messages.push('武魂共鸣造成 ' + hit + ' 伤害。');
    }
  }
  if (skill) {
    s.mp -= skill.cost;
    b.cd[key] = skill.cd;
    let compatible = skill.family === soul().type ? 1.08 : 1;
    hit = skill.factor ? hurtEnemy(power * skill.factor * compatible) : 0;
    let extra = '';
    let support = 1;
    if (['poison', 'root', 'break', 'burn'].includes(skill.effect) && !hit) {
      extra = '攻击未命中，附带效果未生效。';
    } else
      switch (skill.effect) {
        case 'generated':
          hit = castGeneratedSoulSkill(skill, b, power);
          break;
        case 'pagoda':
          castPagoda(skill, b);
          if (skill.buff === 'invincible') b.usedInvincible = true;
          break;
        case 'restore':
          extra = castFriendlySkill(skill, b);
          break;
        case 'read':
          b.scoutBonus = 0.35;
          s.mp = Math.min(mpMax(), s.mp + 12);
          extra = '回复 12 精力，下一回合看破率 +35 个百分点。';
          break;
        case 'evade':
          b.evade = 2;
          b.evadeBonus = skill.evasionBonus;
          extra = '闪避率暂时提高。';
          break;
        case 'poison':
          b.enemyPoison = 3;
          b.poisonDamage = Math.round(playerAtk() * skill.dotPoison);
          extra = '对手中毒。';
          break;
        case 'root':
          stun =
            Math.random() <
            Math.max(
              0.3,
              skill.controlChance +
                (soul().type === '控制' ? 0.06 + education().specialty * 0.003 : 0) -
                (b.tier === 2 ? 0.18 : 0),
            );
          extra = stun ? '成功束缚对手。' : '对手抵抗了束缚。';
          break;
        case 'break':
          b.armorBreak = 3;
          b.breakBonus = skill.breakBonus;
          extra = '对手破甲。';
          break;
        case 'shield':
        case 'heal':
          extra = castFriendlySkill(skill, b);
          break;
        case 'burn':
          b.enemyBurn = 3;
          b.burnDamage = Math.round(playerAtk() * skill.dotBurn);
          extra = '对手被灼烧。';
          break;
        case 'focus':
          b.focus = 3;
          b.focusAtk = skill.focusAtk;
          b.focusDR = skill.focusDR;
          extra = '战意提升，攻防增强。';
          break;
      }
    b.messages.push(
      skill.skill +
        (critical && hit ? '暴击' : '') +
        (hit ? '造成 ' + hit + ' 伤害。' : '。') +
        extra,
    );
  }
  b.playerThreat = clamp(
    (b.playerThreat || 0) * 0.75 + (hit / b.max) * 12 + (skill?.effect === 'pagoda' ? 1.5 : 0),
    0,
    12,
  );
  companionTurn(b);
  b.usedTurns++;
  if (allEnemiesDefeated(b)) {
    winBattle();
    return true;
  }
  tickEnemyDamage(b);
  if (allEnemiesDefeated(b)) {
    winBattle();
    return true;
  }
  runEnemyTeam(b, guard, stun, controlledEnemyId, action);
  if (b.playerPoison > 0) {
    let d = supportPreventDamage(
      b,
      'player',
      Math.round(hpMax() * 0.018 * (1 - Math.min(0.6, supportValue(b, 'player', 'element') * 0.5))),
    );
    s.hp = Math.max(0, s.hp - d);
    b.playerPoison--;
    b.messages.push('中毒损失 ' + d + ' 生命。');
  }
  if (b.shieldTurns > 0 && --b.shieldTurns === 0) b.shield = 0;
  if (b.focus > 0) b.focus--;
  if (b.evade > 0) b.evade--;
  if (b.insightTurns > 0) b.insightTurns--;
  for (const ally of battleAllies(b)) {
    if (ally.hp > 0 && ally.poison > 0) {
      const damage = supportPreventDamage(
        b,
        ally.id,
        Math.round(
          ally.maxHP * 0.018 * (1 - Math.min(0.6, supportValue(b, ally.id, 'element') * 0.5)),
        ),
      );
      ally.hp = Math.max(0, ally.hp - damage);
      ally.poison--;
      b.messages.push(ally.name + '中毒，损失 ' + damage + ' 生命。');
    }
    if (ally.bound > 0) ally.bound--;
    if (ally.shieldTurns > 0 && --ally.shieldTurns === 0) ally.shield = 0;
  }
  tickSupport(b);
  b.turn++;
  if (s.hp <= 0 && !battleAllies(b).some((a) => a.hp > 0)) {
    loseBattle();
    return true;
  }
  prepareEnemyRound(b);
  b.messages = b.messages.slice(-120);
  return true;
}

function enemyResponse(b, guard, stun) {
  const move = intent();
  if (b.generatedBind > 0) {
    stun = true;
    b.generatedBind--;
  }
  b.enemyGuard = false;
  for (const key of Object.keys(b.aiCooldown))
    b.aiCooldown[key] = Math.max(0, b.aiCooldown[key] - 1);
  b.energy = Math.min(b.maxEnergy, b.energy + 8);
  if (stun) b.messages.push('对手被束缚，本回合无法行动。');
  else {
    let costs = {
      strike: 5,
      quick: 12,
      charge: 0,
      heavy: 24,
      guard: 0,
      venom: 18,
      recover: 24,
      crush: 18,
      feint: 12,
      drain: 18,
      bind: 20,
    };
    b.energy = Math.max(0, b.energy - costs[move]);
    b.enemyHistory.push(move);
    b.enemyHistory = b.enemyHistory.slice(-8);
    if (move === 'bind') {
      const ally = battleAllies(b).find((a) => a.id === b.enemyTarget && a.hp > 0);
      if (ally && Math.random() < hitRate(b.accuracy, ally.dodge)) {
        ally.bound = 2;
        b.messages.push(ally.name + '被束缚，下回合无法行动或替后排拦截。');
      } else b.messages.push('束缚未能控制住目标。');
      b.aiCooldown.bind = 4;
    } else if (move === 'charge') {
      b.enemyFocus = true;
      b.energy = Math.min(b.maxEnergy, b.energy + 22);
      b.aiCooldown.charge = 3;
      b.messages.push('对手调整呼吸并积蓄力量，随时可能发动重击。');
    } else if (move === 'guard') {
      b.enemyGuard = true;
      b.energy = Math.min(b.maxEnergy, b.energy + 14);
      b.aiCooldown.guard = 1;
      b.messages.push('对手收拢防御并回复气力，下一次直接伤害降低 62%。');
    } else if (move === 'recover') {
      let h = Math.round(b.max * (['healer', 'provisioner'].includes(b.brain) ? 0.07 : 0.045));
      b.hp = Math.min(b.max, b.hp + h);
      b.aiCooldown.recover = 4;
      b.messages.push('对手趁隙恢复 ' + h + ' 生命。');
    } else {
      let mult =
        move === 'heavy'
          ? b.enemyFocus
            ? 2.6
            : 1.8
          : move === 'quick'
            ? 1.15
            : move === 'venom'
              ? 0.85
              : move === 'feint'
                ? guard
                  ? 1.15
                  : 0.7
                : move === 'drain'
                  ? 0.8
                  : move === 'crush'
                    ? 1.15
                    : 1;
      let defend = guard;
      if (move === 'feint') defend = false;
      if (move === 'crush' && guard) {
        defend = false;
        mult *= 0.6;
      }
      let dmg = hurtPlayer((b.atk * mult * rand(92, 108)) / 100, defend);
      if (b.enemyHitTarget === 'player')
        b.messages.push('对手' + INTENTS[move].split(' · ')[0] + '，你损失 ' + dmg + ' 生命。');
      if (move === 'heavy') {
        b.enemyFocus = false;
        b.aiCooldown.heavy = 1;
      }
      if (move === 'venom') {
        b.aiCooldown.venom = 2;
        const target =
          b.enemyHitTarget === 'player'
            ? null
            : battleAllies(b).find((a) => a.id === b.enemyHitTarget);
        if (b.enemyHitLanded && (target ? target.strategy !== 'protect' : !guard)) {
          if (target) target.poison = 3;
          else b.playerPoison = 3;
          b.messages.push((target ? target.name : '你') + '陷入中毒，持续 3 回合。');
        }
      }
      if (move === 'drain') {
        b.aiCooldown.drain = 2;
        if (b.enemyHitLanded) {
          const target =
            b.enemyHitTarget === 'player'
              ? null
              : battleAllies(b).find((a) => a.id === b.enemyHitTarget);
          const lost = Math.min(target ? target.energy : s.mp, 14 + Math.floor(b.level * 0.08));
          if (target) target.energy -= lost;
          else s.mp -= lost;
          b.messages.push((target ? target.name : '你') + '魂力被扰乱，精力 −' + lost + '。');
        }
      }
      if (move === 'crush') b.aiCooldown.crush = 2;
      if (move === 'feint') b.aiCooldown.feint = 2;
    }
  }
}

function winBattle() {
  let b = s.battle;
  if (b.teamName) b.name = b.teamName;
  finishPartyBattle(b, true);
  if (s.hp <= 0) {
    s.hp = Math.ceil(hpMax() * 0.25);
    addEffect('wound', 3);
    log('队友赢得战斗，将你带回休整。');
  }
  s.battle = null;
  if (b.kind === 'escort') {
    log('完成' + b.name + '：魂环归委托伙伴，关系与默契提高，获得对方的人情。', 'level');
    message = '伙伴猎魂委托完成。';
    advance();
    return;
  }
  if (b.kind === 'hunt') {
    let r = {
      beastId: b.beastId,
      years: ringYears(s.rings.length, b.tier),
      tier: b.tier,
      protection: b.temporaryParty ? 0 : partyProtection(battleAllies(b), b.level),
    };
    s.pendingRing = r;
    let dropChance =
      r.years >= 100000 ? 1 : 0.12 + b.tier * 0.05 + Math.min(0.12, r.years / 500000);
    if (!b.temporaryParty && Math.random() < dropChance)
      grantBone(r.years, b.name + '猎魂掉落', undefined, b.beastId);
    if (atAcademy()) s.academy.contribution += 5;
    log(
      '战斗持续 ' +
        b.usedTurns +
        ' 回合，获得待吸收的 ' +
        r.years +
        ' 年魂环。请在魂环面板开始炼化。',
      'level',
    );
    message = '猎魂成功！魂环等待炼化。';
  } else if (b.kind === 'spar') {
    s.spars++;
    if (b.npcId) {
      let n = s.social.find((x) => x.id === b.npcId);
      if (n) {
        n.favor = clamp(n.favor + 4, -100, 100);
        n.rivalry = clamp(n.rivalry + 5, 0, 100);
      }
    }
    if (atAcademy()) s.academy.contribution += 3;
    s.gold += 8;
    xpGain(25 + s.talent * 2);
    log('切磋 ' + b.usedTurns + ' 回合后获胜。修为增长，金魂币 +8。', 'win');
    message = '切磋获胜。';
  } else if (b.kind === 'final') {
    s.ended = true;
    s.gold += 1000;
    log(
      s.age +
        ' 岁，你在 ' +
        b.usedTurns +
        ' 回合的巅峰试炼后，成为封号斗罗「' +
        soul().name +
        '」。',
      'level',
    );
    message = '达成结局：封号斗罗。';
  } else {
    s.wins++;
    let g = b.kind === 'tournament' ? 450 : 30 + s.level;
    s.gold += g;
    xpGain((25 + s.talent * 4 + s.level * 0.7) * (b.kind === 'tournament' ? 4 : 1.2));
    if (b.kind === 'tournament') {
      s.champion = true;
      s.herbs += 5;
    }
    log('经历 ' + b.usedTurns + ' 回合，你赢得了' + b.name + '的挑战。金魂币 +' + g + '。', 'win');
    message = '斗魂获胜！';
  }
  advance();
}

function loseBattle() {
  let b = s.battle;
  finishPartyBattle(b, false);
  s.battle = null;
  s.hp = Math.ceil(hpMax() * 0.25);
  if (b.kind === 'spar') {
    log('切磋落败，对方及时收手。先休息再练习。', 'loss');
    addEffect('wound', 3);
    message = '切磋落败，短暂疲劳。';
  } else {
    let lost = Math.min(s.gold, 20 + s.level);
    s.gold -= lost;
    addEffect('injury', 10);
    if (b.playerPoison > 0) addEffect('poison', 5);
    log(
      '你败给了' + b.name + '，被护送回' + loc().name + '。重伤，疗护开销 ' + lost + ' 金魂币。',
      'loss',
    );
    message = '重伤：攻击与修炼收益降低。请疗伤或休整。';
  }
  advance();
}
