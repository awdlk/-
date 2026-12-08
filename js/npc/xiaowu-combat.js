// 小舞的固定战斗动作；与聊天或日程 Agent 无关，冷却、命中和精力仍由战斗规则结算。
function chooseXiaoWuSkill(b, ally, ready) {
  if (ally.id !== 'xiaowu' || !ready || ally.energy < 8) return null;
  ally.npcCooldowns ||= {};
  const available = (key) => !(ally.npcCooldowns[key] > b.turn);
  let skill = null;
  if (ally.ringCount >= 2 && (b.enemyFocus || b.nextMove === 'heavy') && available('charm'))
    skill = { id: 'charm', name: '魅惑', factor: 0.8, cooldown: 5 };
  else if (ally.ringCount >= 3 && ally.hp < ally.maxHP * 0.5 && available('teleport'))
    skill = { id: 'teleport', name: '瞬移', factor: 1, cooldown: 4 };
  else if (ally.ringCount >= 1 && available('waist'))
    skill = { id: 'waist', name: '腰弓', factor: 1.3, cooldown: 3 };
  if (!skill) return null;
  ally.energy -= 8;
  ally.npcCooldowns[skill.id] = b.turn + skill.cooldown;
  return skill;
}
function finishXiaoWuSkill(skill, b, ally, damage) {
  if (!skill) return;
  if (
    skill.id === 'charm' &&
    damage > 0 &&
    Math.random() < clamp(0.55 + (ally.level - b.level) * 0.015, 0.1, 0.8)
  ) {
    b.generatedBind = Math.max(b.generatedBind || 0, 1);
    b.messages.push('小舞的魅惑扰乱了对手，阻止其本回合行动。');
  }
  if (skill.id === 'teleport') applySupport(b, ally.id, 'speed', 0.25, 2, '小舞·瞬移');
}
