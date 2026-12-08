/* 浏览器与本地后端共享的魂技协议。模型只提交数据，不运行模型返回的代码。 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SoulSkillRules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const VERSION = 1;
  const EFFECTS = {
    damage: { target: 'enemy', max: 4, price: 35 },
    poison: { target: 'enemy', max: 0.8, price: 40, timed: true },
    bind: { target: 'enemy', max: 0.8, price: 80, timed: true },
    armor_break: { target: 'enemy', max: 0.45, price: 90, timed: true },
    heal: { target: 'friendly', max: 0.4, price: 180 },
    shield: { target: 'friendly', max: 0.55, price: 140, timed: true },
    energy: { target: 'friendly', max: 0.3, price: 180 },
    attack_up: { target: 'friendly', max: 0.65, price: 85, timed: true },
    defense_up: { target: 'friendly', max: 0.5, price: 100, timed: true },
    speed_up: { target: 'friendly', max: 0.3, price: 150, timed: true },
  };
  const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
  function budget(years) {
    return years < 100
      ? 20
      : years < 500
        ? 40
        : years < 1000
          ? 55
          : years < 3000
            ? 75
            : years < 10000
              ? 100
              : years < 50000
                ? 140
                : years < 100000
                  ? 180
                  : 250;
  }
  function offensive(skill) {
    return !!skill?.effects?.some((effect) => EFFECTS[effect.type]?.target === 'enemy');
  }
  function effectPrice(effect) {
    const rule = EFFECTS[effect.type];
    return rule.price * effect.value * (rule.timed ? effect.turns : 1);
  }
  function validate(input, context) {
    if (!input || typeof input !== 'object' || Array.isArray(input))
      return { ok: false, error: '魂技必须是 JSON 对象' };
    if (!isNumber(context?.years) || context.years < 10 || context.years > 1000000)
      return { ok: false, error: '魂兽年限无效' };
    if (
      typeof input.name !== 'string' ||
      !input.name.trim() ||
      input.name.length > 28 ||
      typeof input.flavor !== 'string' ||
      input.flavor.length > 180
    )
      return { ok: false, error: '名称或描述长度不合规' };
    const limit = budget(context.years);
    const minimumCost = Math.max(10, Math.ceil(limit / 5));
    if (
      !Number.isInteger(input.cost) ||
      input.cost < minimumCost ||
      input.cost > minimumCost + 30 ||
      !Number.isInteger(input.cooldown) ||
      input.cooldown < 2 ||
      input.cooldown > 7
    )
      return { ok: false, error: '精力消耗或冷却不合规' };
    if (!Array.isArray(input.effects) || input.effects.length < 1 || input.effects.length > 3)
      return { ok: false, error: '每项魂技需要 1–3 个受支持效果' };
    const effects = [],
      seen = new Set();
    for (const effect of input.effects) {
      const rule = effect && Object.hasOwn(EFFECTS, effect.type) && EFFECTS[effect.type];
      if (
        !rule ||
        seen.has(effect.type) ||
        effect.target !== rule.target ||
        !isNumber(effect.value) ||
        effect.value <= 0 ||
        effect.value > rule.max
      )
        return { ok: false, error: '效果、目标或强度不合规' };
      if (
        !Number.isInteger(effect.turns) ||
        effect.turns < 1 ||
        effect.turns > (rule.timed ? (effect.type === 'bind' ? 2 : 3) : 1)
      )
        return { ok: false, error: '持续回合不合规' };
      if (effect.type === 'bind' && input.cooldown < effect.turns + 2)
        return { ok: false, error: '控制技能需要足够冷却' };
      effects.push({
        type: effect.type,
        target: rule.target,
        value: Math.round(effect.value * 1000) / 1000,
        turns: effect.turns,
      });
      seen.add(effect.type);
    }
    const spent = effects.reduce((total, effect) => total + effectPrice(effect), 0);
    if (spent > limit + 0.01) return { ok: false, error: '效果超过年限预算' };
    if (context.pureSupport && effects.some((effect) => effect.target === 'enemy'))
      return { ok: false, error: '纯辅助武魂不能获得攻击或敌方控制魂技' };
    return {
      ok: true,
      skill: {
        version: VERSION,
        name: input.name.trim(),
        flavor: input.flavor.trim(),
        cost: input.cost,
        cooldown: input.cooldown,
        effects,
        budget: limit,
        spent: Math.round(spent * 10) / 10,
      },
    };
  }
  function fallback(context) {
    const limit = budget(context.years),
      unit = limit * 0.85;
    const support = context.pureSupport || ['辅助', '食物'].includes(context.spiritType);
    let type = support
      ? context.kind === 'bone' && context.slot === 'torso'
        ? 'shield'
        : 'heal'
      : context.kind === 'bone'
        ? {
            head: 'speed_up',
            torso: 'shield',
            leftArm: 'armor_break',
            rightArm: 'damage',
            leftLeg: 'speed_up',
            rightLeg: 'heal',
          }[context.slot] || 'shield'
        : {
            poison: 'poison',
            root: 'bind',
            break: 'armor_break',
            heal: 'heal',
            shield: 'shield',
            restore: 'energy',
            evade: 'speed_up',
            focus: 'attack_up',
            burn: 'poison',
          }[context.beastEffect] || 'damage';
    const rule = EFFECTS[type],
      turns = rule.timed ? (type === 'bind' ? 1 : 3) : 1;
    const effects = [
      {
        type,
        target: rule.target,
        value: Math.floor(Math.min(rule.max, unit / rule.price / turns) * 1000) / 1000,
        turns,
      },
    ];
    const remaining = limit * 0.9 - effects.reduce((sum, effect) => sum + effectPrice(effect), 0);
    if (
      remaining > 12 &&
      type !== 'damage' &&
      !support &&
      ['poison', 'bind', 'armor_break'].includes(type)
    )
      effects.unshift({
        type: 'damage',
        target: 'enemy',
        value: Math.floor(Math.min(2, remaining / 35) * 1000) / 1000,
        turns: 1,
      });
    let spare = limit * 0.94 - effects.reduce((sum, effect) => sum + effectPrice(effect), 0);
    if (spare > 8 && effects.length < 3) {
      const secondary = support
        ? type === 'shield'
          ? 'heal'
          : 'shield'
        : type === 'damage'
          ? 'armor_break'
          : 'defense_up';
      const secondRule = EFFECTS[secondary],
        secondTurns = secondRule.timed ? 3 : 1;
      if (!effects.some((effect) => effect.type === secondary))
        effects.push({
          type: secondary,
          target: secondRule.target,
          value:
            Math.floor(Math.min(secondRule.max, spare / secondRule.price / secondTurns) * 1000) /
            1000,
          turns: secondTurns,
        });
    }
    const names = {
      damage: '破势',
      poison: '蚀息',
      bind: '缚影',
      armor_break: '裂甲',
      heal: '生息',
      shield: '守护',
      energy: '归元',
      attack_up: '战意',
      defense_up: '坚壁',
      speed_up: '逐风',
    };
    const raw = {
      name: (context.beastName || '魂力').slice(0, 14) + '·' + names[type],
      flavor: '融合' + (context.beastName || '魂兽') + '的特性与自身武魂形成的稳定魂技。',
      cost: Math.max(10, Math.ceil(limit / 5)),
      cooldown: type === 'bind' ? 4 : 3,
      effects,
    };
    return validate(raw, context).skill;
  }
  function describe(skill) {
    return (
      skill.effects
        .map((effect) => {
          const pct = Math.round(effect.value * 1000) / 10 + '%';
          const labels = {
            damage: '造成自身攻击 ' + pct + ' 的伤害',
            poison: '每回合造成自身攻击 ' + pct + ' 的中毒伤害',
            bind: '基础 ' + pct + ' 概率束缚（每高 1 级抗性增加 1.5 个百分点）',
            armor_break: '目标受到的直接伤害增加 ' + pct,
            heal: '恢复所选友方最大生命 ' + pct,
            shield: '给予所选友方最大生命 ' + pct + ' 的护盾',
            energy: '恢复所选友方最大精力 ' + pct,
            attack_up: '所选友方攻击提高 ' + pct,
            defense_up: '所选友方防御提高 ' + pct,
            speed_up: '所选友方速度提高 ' + pct,
          };
          return (
            labels[effect.type] +
            (EFFECTS[effect.type].timed ? '，持续 ' + effect.turns + ' 回合' : '')
          );
        })
        .join('；') + '。'
    );
  }
  return { VERSION, EFFECTS, budget, offensive, validate, fallback, describe };
});
