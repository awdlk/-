// 唯一的生成魂技执行器：只解释共享协议中列出的效果，不执行字符串或函数。
function canCastGenerated(skill, b) {
  if (skill.effect === 'pending') return false;
  if (skill.effect !== 'generated') return true;
  if (isPagoda() && SoulSkillRules.offensive(skill.definition)) return false;
  if (skill.definition.effects.some((effect) => effect.target === 'friendly')) {
    const target = friendlyTarget(b);
    if (!target || (target.id === 'player' && s.hp <= 0)) return false;
  }
  return true;
}
function castGeneratedSoulSkill(skill, b, power) {
  const definition = skill.definition;
  const target = friendlyTarget(b),
    player = target?.id === 'player';
  const actor = player ? s : target;
  const maximumHP = player ? hpMax() : target?.maxHP;
  const maximumEnergy = player ? mpMax() : target?.maxEnergy;
  let damage = 0;
  let landed = true;
  const hasDamage = definition.effects.some((effect) => effect.type === 'damage');
  for (const effect of definition.effects.filter((effect) => effect.type === 'damage')) {
    damage += hurtEnemy(power * effect.value * (skill.family === soul().type ? 1.08 : 1));
  }
  if (hasDamage) landed = damage > 0;
  else if (definition.effects.some((effect) => effect.target === 'enemy'))
    landed = Math.random() < hitRate(playerStats().accuracy, b.dodge);
  for (const effect of definition.effects) {
    if (effect.type === 'damage' || (effect.target === 'enemy' && !landed)) continue;
    const amount = effect.value;
    if (effect.type === 'poison') {
      b.enemyPoison = effect.turns;
      b.poisonDamage = Math.round(playerAtk() * amount);
    }
    if (effect.type === 'bind') {
      const chance = clamp(amount - Math.max(0, b.level - s.level) * 0.015, 0.05, 0.9);
      if (Math.random() < chance) {
        b.generatedBind = effect.turns;
        b.messages.push('魂技束缚成功，持续 ' + effect.turns + ' 回合。');
      } else b.messages.push('对手抵抗了魂技束缚。');
    }
    if (effect.type === 'armor_break') {
      b.armorBreak = effect.turns;
      b.breakBonus = amount;
    }
    if (effect.type === 'heal') {
      const value = Math.min(maximumHP - actor.hp, Math.round(maximumHP * amount));
      actor.hp += value;
      b.messages.push((player ? s.name : target.name) + '恢复 ' + value + ' 生命。');
    }
    if (effect.type === 'energy') {
      const key = player ? 'mp' : 'energy',
        value = Math.min(maximumEnergy - actor[key], Math.round(maximumEnergy * amount));
      actor[key] += value;
      b.messages.push((player ? s.name : target.name) + '恢复 ' + value + ' 精力。');
    }
    if (effect.type === 'shield') {
      const receiver = player ? b : actor;
      receiver.shield = Math.max(receiver.shield || 0, Math.round(maximumHP * amount));
      receiver.shieldTurns = effect.turns;
      b.messages.push((player ? s.name : target.name) + '获得 ' + receiver.shield + ' 护盾。');
    }
    const supportKey = { attack_up: 'strength', defense_up: 'defense', speed_up: 'speed' }[
      effect.type
    ];
    if (supportKey) applySupport(b, target.id, supportKey, amount, effect.turns, s.name);
    if (effect.target === 'friendly' && target.id !== 'player') {
      b.supportedIds ||= [];
      if (!b.supportedIds.includes(target.id)) b.supportedIds.push(target.id);
    }
  }
  if (!landed) b.messages.push('攻击未命中，敌方附加效果未生效。');
  return damage;
}
