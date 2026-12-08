// 每位队友独立结算精力、行动、增幅和承伤；掩护在每轮重新计算。
function companionTurn(b) {
  b.allyGuard = 0;
  b.allyAttack = 0;
  b.allyWeaken = 0;
  b.allyTargetChance = 0;
  for (const ally of battleAllies(b)) {
    if (ally.hp <= 0 || !ensureLivingEnemy(b)) continue;
    if (ally.bound > 0) {
      ally.lastAction = '被束缚，无法行动或保护后排';
      b.messages.push(ally.name + '被束缚，本回合无法行动。');
      continue;
    }
    companionAct(b, ally);
  }
}
function weakestFriendly(b) {
  return [{ id: 'player', name: s.name, hp: s.hp, maxHP: hpMax() }, ...battleAllies(b)]
    .filter((a) => a.hp > 0)
    .sort((a, c) => a.hp / a.maxHP - c.hp / c.maxHP)[0];
}
function healFriendly(b, target, amount, energy = 0) {
  if (!target) return { heal: 0, energy: 0 };
  const player = target.id === 'player',
    actor = player ? s : target;
  const heal = Math.max(
    0,
    Math.min((player ? hpMax() : actor.maxHP) - actor.hp, Math.round(amount)),
  );
  actor.hp += heal;
  const restored = Math.max(
    0,
    Math.min(
      (player ? mpMax() : actor.maxEnergy) - (player ? s.mp : actor.energy),
      Math.round(energy),
    ),
  );
  if (player) s.mp += restored;
  else actor.energy += restored;
  return { heal, energy: restored };
}
function companionAct(b, ally) {
  ally.energy = Math.min(
    ally.maxEnergy,
    ally.energy + Math.max(5, Math.round(ally.maxEnergy * 0.035)),
  );
  const cost = Math.max(10, Math.round(ally.maxEnergy * 0.06)),
    ready = ally.energy >= cost;
  if (ready) ally.energy -= cost;
  const strength = ready ? 1 : 0.45,
    offense = ally.strategy === 'attack',
    protect = ally.strategy === 'protect';
  const p = combatantStats(ally, b, ally.id),
    type = ally.type,
    notes = [];
  const cover = Math.round(
    p.defense *
      (type === '防御' ? 0.9 : ['辅助', '食物'].includes(type) ? 0.22 : 0.3) *
      strength *
      (protect ? 1.6 : offense ? 0.55 : 1),
  );
  b.allyGuard += cover;
  let damage = 0;
  const npcSkill = chooseXiaoWuSkill(b, ally, ready);
  if (npcSkill) notes.push(npcSkill.name);
  if (isPagoda({ name: ally.spirit })) {
    if (ready) {
      const target = battleAllies(b)
        .filter((a) => a.hp > 0 && a.id !== ally.id)
        .sort((a, c) => c.attack - a.attack)[0];
      const targetId = target?.id || 'player';
      const count = Math.max(1, Math.min(6, Math.floor(ally.level / 10)));
      const keys = ['strength', 'speed', 'soul', 'defense', 'attack', 'element'];
      const key = keys[(b.turn - 1) % count];
      applySupport(b, targetId, key, Math.min(1.1, 0.2 + count * 0.1), 3, ally.name);
      notes.push(
        '施加' + PAGODA_SKILLS[(b.turn - 1) % count].skill + ' → ' + (target?.name || s.name),
      );
    } else notes.push('精力不足，调整气息');
  } else {
    let factor =
      ({ 强攻: 1.1, 敏攻: 0.95, 控制: 0.6, 防御: 0.65, 辅助: 0.3, 食物: 0.3 }[type] || 1) *
      strength *
      (offense ? 1.3 : protect ? 0.65 : 1);
    factor *= supportDamageMultiplier(b, ally.id, ready) * (npcSkill?.factor || 1);
    const hits = type === '敏攻' && ready ? 2 : 1;
    for (let i = 0; i < hits; i++) {
      if (
        Math.random() >
        hitRate(
          Math.min(0.995, p.accuracy + (ally.rapport || 0) * 0.001 + (b.command ? 0.08 : 0)),
          b.dodge,
        )
      )
        continue;
      const raw = ((p.attack * factor) / hits) * (Math.random() < ally.crit ? 1.5 : 1);
      const hit = Math.max(
        1,
        Math.round(raw * (b.enemyGuard ? 0.38 : 1) * (1 - damageReduction(b.defense, b.level))),
      );
      b.hp = Math.max(0, b.hp - hit);
      damage += hit;
    }
    notes.push(damage ? '协击 ' + damage : '协击被闪避');
    finishXiaoWuSkill(npcSkill, b, ally, damage);
    if (ready && ['辅助', '食物'].includes(type)) {
      const target = weakestFriendly(b),
        gain = healFriendly(
          b,
          target,
          p.attack * (type === '食物' ? 0.8 : 0.75),
          type === '食物' ? ally.maxEnergy * 0.1 : 0,
        );
      notes.push(
        '照应' + (target?.name || '队伍') + '：生命 +' + gain.heal + '、精力 +' + gain.energy,
      );
      if (type === '辅助' && !isPagoda())
        b.allyAttack = Math.max(b.allyAttack, Math.round(p.attack * 0.35));
      if (type === '食物') b.allyWeaken = Math.max(b.allyWeaken, 0.12);
    }
    if (ready && type === '控制') {
      b.allyWeaken = Math.max(
        b.allyWeaken,
        clamp(0.18 + (ally.level - b.level) * 0.008, 0.06, 0.45),
      );
      const drain = Math.min(b.energy, Math.max(3, Math.round(ally.maxEnergy * 0.04)));
      b.energy -= drain;
      notes.push('压制输出 ' + Math.round(b.allyWeaken * 100) + '%、削减精力 ' + drain);
    }
  }
  ally.threat = clamp(
    (ally.threat || 0) * 0.75 +
      (damage / b.max) * 12 +
      (type === '辅助' || type === '食物' ? 1 : 0),
    0,
    12,
  );
  notes.push('掩护 ' + cover);
  if (!ready && !isPagoda({ name: ally.spirit })) notes.push('精力不足，保留基础攻防');
  ally.lastAction = notes.join(' · ');
  b.messages.push(ally.name + '：' + ally.lastAction + '。');
}
function hurtCompanion(rawDamage, ally = s.battle.companion) {
  const b = s.battle,
    p = combatantStats(ally, b, ally.id);
  b.enemyAttackHit = false;
  b.enemyHitLanded = false;
  b.enemyHitTarget = ally.id;
  if (Math.random() > hitRate(b.accuracy, p.dodge)) {
    b.messages.push(ally.name + '闪避了反击。');
    return 0;
  }
  let raw = supportPreventDamage(b, ally.id, rawDamage);
  if (raw <= 0) return 0;
  const damage = Math.max(
    1,
    Math.round(
      raw *
        (Math.random() < b.crit ? 1.5 : 1) *
        (ally.strategy === 'protect' ? 0.65 : 1) *
        (1 - damageReduction(p.defense, ally.level)),
    ),
  );
  b.enemyHitLanded = true;
  const absorbed = Math.min(ally.shield || 0, damage);
  ally.shield = Math.max(0, (ally.shield || 0) - absorbed);
  ally.hp = Math.max(0, ally.hp - (damage - absorbed));
  if (absorbed) b.messages.push(ally.name + '的护盾吸收 ' + absorbed + ' 伤害。');
  b.messages.push(
    ally.name +
      '承担反击，损失 ' +
      damage +
      ' 生命。' +
      (ally.hp <= 0 ? '失去战斗能力，行动与护法停止。' : ''),
  );
  if (ally.hp <= 0 && !battleAllies(b).some((a) => a.hp > 0)) {
    b.allyGuard = 0;
    b.allyAttack = 0;
    b.allyWeaken = 0;
  }
  return 0;
}
