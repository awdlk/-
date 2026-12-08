// 琉璃塔的魂技按环位固定。增幅随已吸收魂环数量成长，年限降低精力消耗。
// 战斗采用回合制：九宝无敌神光的短时无敌映射为 1 回合，每战一次。
const PAGODA_SKILLS = [
  { skill: '力量增幅', buff: 'strength', detail: '提高目标的力量与直接伤害', cost: 12, cd: 2 },
  { skill: '速度增幅', buff: 'speed', detail: '提高目标速度，进而提高命中与闪避', cost: 14, cd: 2 },
  {
    skill: '魂力增幅',
    buff: 'soul',
    detail: '提高目标魂技威力，每回合额外恢复精力',
    cost: 18,
    cd: 3,
  },
  { skill: '防御增幅', buff: 'defense', detail: '提高目标防御', cost: 18, cd: 2 },
  {
    skill: '攻击增幅',
    buff: 'attack',
    detail: '提高目标的攻击伤害，可与力量增幅叠加',
    cost: 22,
    cd: 3,
  },
  {
    skill: '属性增幅',
    buff: 'element',
    detail: '增强属性伤害，并降低受到的毒、灼烧与元素攻击',
    cost: 26,
    cd: 3,
  },
  { skill: '琉璃真身', buff: 'avatar', detail: '自身后续琉璃魂技精力消耗减半', cost: 30, cd: 7 },
  {
    skill: '九宝神光护体',
    buff: 'barrier',
    detail: '抵挡九次低于封号层次的攻击；封号层次的攻击减伤 70%',
    cost: 45,
    cd: 10,
  },
  {
    skill: '九宝无敌神光',
    buff: 'invincible',
    detail: '目标免疫一回合伤害，每场战斗限用一次',
    cost: 60,
    cd: 99,
  },
];
function isPagoda(sp = soul()) {
  return !!sp && ['七宝琉璃塔', '九宝琉璃塔'].includes(sp.name);
}
function soulLevelCap() {
  return soul().name === '七宝琉璃塔' ? 79 : 99;
}
function pagodaSkill(ring, index) {
  const definition = PAGODA_SKILLS[index];
  const ageCoeff = Math.max(0.6, 1 + 0.22 * Math.log2(Math.max(50, ring.years) / 100));
  const amount = Math.min(1.1, 0.2 + Math.max(s.rings.length, index + 1) * 0.1);
  const avatar = !!(s.battle && supportValue(s.battle, 'player', 'avatar'));
  const targetCount =
    s.battle && s.battle.supportTarget === 'all' && soul().name === '九宝琉璃塔' && index !== 6
      ? battleAllies().filter((a) => a.hp > 0).length + (s.hp > 0 ? 1 : 0)
      : 1;
  const teamCost = 1 + Math.max(0, targetCount - 1) * 0.35;
  const squadCost = 1 - activeSquadBonus() * 2;
  const cost = Math.max(
    4,
    Math.ceil(
      (definition.cost / ageCoeff) * (avatar && index !== 6 ? 0.5 : 1) * teamCost * squadCost,
    ),
  );
  return {
    ...definition,
    skill:
      index === 6 ? (soul().name === '七宝琉璃塔' ? '七宝真身' : '九宝真身') : definition.skill,
    effect: 'pagoda',
    family: '辅助',
    name: BEASTS.find((b) => b.id === ring.beastId)?.name || '魂环',
    factor: 0,
    ageCoeff,
    slotCoeff: 1,
    bonus: 1,
    amount,
    cost,
    turns: index === 8 ? 1 : 3,
    desc:
      definition.detail +
      (index < 6
        ? '，增幅 ' +
          Math.round(amount * 100) +
          '%。' +
          (index === 2
            ? '每回合回复最大精力 ' + (amount * 10).toFixed(1) + '%。'
            : index === 5
              ? '受到的元素与中毒伤害减少 ' + Math.round(Math.min(0.6, amount * 0.5) * 100) + '%。'
              : '')
        : '。') +
      (index === 6
        ? '持续 3 回合，仅作用自身。'
        : index === 8
          ? '本次敌方行动结束后消退。'
          : '持续 3 回合。' +
            (soul().name === '九宝琉璃塔'
              ? '可选全队；每多一人消耗增加 35%。'
              : '一次选择一人，最多维持 3 位目标。')) +
      '本环年限使基础消耗 ÷' +
      ageCoeff.toFixed(2) +
      '。',
  };
}
function supportValue(b, targetId, key) {
  return Math.max(
    0,
    ...(b.supportBuffs || [])
      .filter((v) => v.targetId === targetId && v.key === key && v.turns > 0)
      .map((v) => v.amount),
  );
}
function applySupport(b, targetId, key, amount, turns, source = '琉璃塔') {
  b.supportBuffs ||= [];
  if (source === s.name && targetId !== 'player') {
    b.supportedIds ||= [];
    if (!b.supportedIds.includes(targetId)) b.supportedIds.push(targetId);
  }
  const existing = b.supportBuffs.find((v) => v.targetId === targetId && v.key === key);
  const buff = { targetId, key, amount, turns, source };
  if (key === 'barrier') buff.charges = 9;
  if (existing) Object.assign(existing, buff);
  else b.supportBuffs.push(buff);
}
function combatantStats(base, b, targetId) {
  const strength = supportValue(b, targetId, 'strength'),
    attack = supportValue(b, targetId, 'attack');
  const speed = Math.round(
    base.speed * (1 + supportValue(b, targetId, 'speed')) * (1 + activeSquadBonus(b)),
  );
  return {
    ...base,
    attack: Math.round(base.attack * (1 + strength) * (1 + attack)),
    defense: Math.round(base.defense * (1 + supportValue(b, targetId, 'defense'))),
    speed,
    accuracy: Math.min(0.995, base.accuracy + ((speed - base.speed) / (speed + 150)) * 0.2),
    dodge: Math.min(0.65, base.dodge + ((speed - base.speed) / (speed + 180)) * 0.3),
  };
}
function friendlyTarget(b = s.battle) {
  const id = b.supportTarget || 'player';
  return id === 'player'
    ? { id: 'player', name: s.name }
    : battleAllies(b).find((a) => a.id === id && a.hp > 0) || null;
}
function pagodaTargets(skill, b = s.battle) {
  if (skill.buff === 'avatar') return [{ id: 'player', name: s.name }];
  if (b.supportTarget === 'all' && soul().name === '九宝琉璃塔')
    return [{ id: 'player', name: s.name, hp: s.hp }, ...battleAllies(b)].filter((a) => a.hp > 0);
  const target = friendlyTarget(b);
  return target ? [target] : [];
}
function canCastPagoda(skill, b = s.battle) {
  const targets = pagodaTargets(skill, b);
  if (!targets.length) return false;
  if (soul().name === '七宝琉璃塔' && skill.buff !== 'avatar') {
    const active = new Set(
      (b.supportBuffs || [])
        .filter((v) => v.turns > 0 && v.key !== 'avatar')
        .map((v) => v.targetId),
    );
    targets.forEach((t) => active.add(t.id));
    if (active.size > 3) {
      message = '七宝最多维持 3 位目标。请先停止一位目标的辅助，或等其增幅结束。';
      return false;
    }
  }
  return true;
}
function castPagoda(skill, b = s.battle) {
  const value = skill.buff === 'invincible' ? 1 : skill.buff === 'avatar' ? 0.5 : skill.amount;
  for (const target of pagodaTargets(skill, b))
    applySupport(b, target.id, skill.buff, value, skill.turns, s.name);
  b.messages.push(
    skill.skill +
      ' → ' +
      pagodaTargets(skill, b)
        .map((t) => t.name)
        .join('、') +
      '：' +
      skill.desc,
  );
}

function supportDamageMultiplier(b, id, skill = false) {
  return (1 + (skill ? supportValue(b, id, 'soul') : 0)) * (1 + supportValue(b, id, 'element'));
}
function supportPreventDamage(b, id, raw) {
  if (supportValue(b, id, 'invincible')) {
    b.messages.push(
      '九宝无敌神光替' +
        (id === 'player' ? s.name : battleAllies(b).find((a) => a.id === id)?.name) +
        '挡下伤害。',
    );
    return 0;
  }
  const barrier = (b.supportBuffs || []).find(
    (v) => v.targetId === id && v.key === 'barrier' && v.turns > 0 && v.charges > 0,
  );
  if (barrier) {
    barrier.charges--;
    b.messages.push('九宝神光护体生效，剩余 ' + barrier.charges + ' 次。');
    return b.level < 91 ? 0 : raw * 0.3;
  }
  return raw;
}
function tickSupport(b) {
  for (const buff of b.supportBuffs || []) {
    if (buff.key === 'soul') {
      if (buff.targetId === 'player')
        s.mp = Math.min(mpMax(), s.mp + Math.ceil(mpMax() * 0.1 * buff.amount));
      else {
        const ally = battleAllies(b).find((a) => a.id === buff.targetId && a.hp > 0);
        if (ally)
          ally.energy = Math.min(
            ally.maxEnergy,
            ally.energy + Math.ceil(ally.maxEnergy * 0.1 * buff.amount),
          );
      }
    }
    buff.turns--;
  }
  b.supportBuffs = (b.supportBuffs || []).filter(
    (v) =>
      v.turns > 0 &&
      (v.targetId === 'player' || battleAllies(b).some((a) => a.id === v.targetId && a.hp > 0)),
  );
}
function evolvePagoda() {
  if (soul().name !== '七宝琉璃塔') return false;
  s.spirit = SPIRITS.find((sp) => sp.name === '九宝琉璃塔').id;
  s.customSoul = null;
  log('绮罗郁金香使七宝琉璃塔进化为九宝琉璃塔，解除 79 级与七环限制。', 'level');
  return true;
}

/** 治疗量与护盾由施法者属性决定，不能借高等级目标的血量凭空放大。 */
function castFriendlySkill(skill, b) {
  const target = friendlyTarget(b);
  const player = target.id === 'player';
  if (skill.effect === 'shield') {
    const shield = Math.round(hpMax() * skill.shieldRatio);
    const actor = player ? b : target;
    actor.shield = Math.max(actor.shield || 0, shield);
    actor.shieldTurns = 3;
    return target.name + '获得 ' + shield + ' 护盾（按施法者生命计算）。';
  }
  const restore = skill.effect === 'restore';
  const gain = healFriendly(
    b,
    target,
    hpMax() * skill.healRatio * (restore ? 0.4 : 1),
    restore ? mpMax() * skill.restoreRatio : 0,
  );
  if (player) b.playerPoison = 0;
  else target.poison = 0;
  return (
    target.name +
    '恢复 ' +
    gain.heal +
    ' 生命' +
    (restore ? '、' + gain.energy + ' 精力' : '') +
    '，净化中毒。'
  );
}
