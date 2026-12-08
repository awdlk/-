// 队伍、互动与战斗目标。party 是一次本地出战的预约；付费在邀请时扣除，出发前可逐人退费。
const PARTY_LIMIT = 3;
function partyMembers() {
  return !s.party ? [] : Array.isArray(s.party.members) ? s.party.members : [s.party];
}
function partyNPCs() {
  return partyMembers()
    .map((entry) => partyEntryNPC(entry))
    .filter(Boolean);
}
function partyNPC() {
  return partyNPCs()[0] || null;
}
function canInvite(n) {
  return (
    !!n &&
    partyMembers().length < PARTY_LIMIT &&
    !partyMembers().some((m) => m.npcId === n.id) &&
    !(n.injuredUntil > s.total)
  );
}
function invite(id, method = 'friend') {
  if (!freeAction()) return false;
  const n = nearbyContacts().find((n) => n.id === id);
  if (npcDefinition(n) && method === 'pay') {
    message =
      npcDisplayName(n) +
      '是有独立意志的重要人物，不接受付费雇佣。可以培养关系后邀请，或使用匿名雇佣服务。';
    return false;
  }
  if (!canInvite(n)) {
    message = '无法邀请：可能已在队伍中、队伍已满，或正在养伤。';
    return false;
  }
  let cost = 0,
    credit = 0;
  if (method === 'friend') {
    if (!canAskFriend(n) || n.nextInviteAt > s.total) return false;
    const certain = n.favor >= 60 && (n.level >= s.level + 7 || (n.rapport || 0) >= 60);
    if (!certain && Math.random() > invitationChance(n)) {
      n.nextInviteAt = s.total + 3;
      message =
        npcDisplayName(n) + '暂时不想参加这次行动。可以先共同修炼或外出，3 次经历后再邀请。';
      rememberInteraction(n, message);
      return false;
    }
  } else if (method === 'pay') {
    cost = inviteCost(n);
    if (s.gold < cost) return false;
  } else if (method === 'academy') {
    if (
      !atAcademy() ||
      n.role !== '导师' ||
      n.academy !== s.academy.id ||
      s.academy.contribution < 25
    )
      return false;
    credit = 25;
  } else if (method === 'offer') {
    if (s.socialOffer?.npcId !== id) return false;
  } else if (method === 'sect') {
    if (!n.sectOnly || !s.sect || partyNPCs().some((n) => n.sectOnly)) return false;
    if (s.total - s.sect.lastDispatch < 8) {
      message = '上次护卫出发后需间隔 8 次经历，再申请宗门派遣。';
      return false;
    }
    if (s.sect.contribution < sectInvitationCost(n)) {
      message = '宗门贡献不足。';
      return false;
    }
  } else return false;
  if (n.sectOnly && method !== 'sect') return false;
  const members = partyMembers();
  members.push({
    npcId: id,
    method,
    sectCredit: method === 'sect' ? sectInvitationCost(n) : 0,
    paid: cost,
    credit,
    location: s.location,
    strategy: 'balanced',
    position: n.type === '防御' ? 'front' : ['辅助', '食物'].includes(n.type) ? 'back' : 'middle',
  });
  s.party = { ...s.party, members, location: s.location };
  s.gold -= cost;
  if (method === 'sect') s.sect.contribution -= sectInvitationCost(n);

  if (credit) s.academy.contribution -= credit;
  log(
    '邀请' +
      npcDisplayName(n) +
      '参加下一场本地战斗，' +
      (cost ? '支付 ' + cost + ' 金币' : credit ? '支付 ' + credit + ' 贡献' : '好友免费') +
      '；出发前可取消退费。',
  );
  return true;
}
function dismissParty(id) {
  if (!freeAction() || !s.party) return false;
  if (!cancelPartyReservations(id).length) return false;
  if (s.party) s.party.location = s.location;
  message = '已取消邀请，未出发费用已退回。';
  return true;
}

// 退费与移除预约一起结算；玩家取消、NPC 离队、旧存档迁移都走这里。
// 不检查玩家是否空闲，NPC 日程和迁移需要在玩家忙碌时释放预约。
function cancelPartyReservations(id) {
  const members = partyMembers(),
    removed = members.filter((m) => !id || m.npcId === id);
  if (!removed.length) return [];
  for (const entry of removed) {
    s.gold += entry.paid || 0;
    if (s.academy) s.academy.contribution += entry.credit || 0;
    if (s.sect) s.sect.contribution += entry.sectCredit || 0;
  }
  const remaining = members.filter((m) => id && m.npcId !== id);
  s.party = remaining.length ? { ...s.party, members: remaining } : null;
  return removed;
}
function setPartyPlan(id, key, value) {
  if (!freeAction() || !['position', 'strategy'].includes(key)) return false;
  if (
    !(
      key === 'position' ? ['front', 'middle', 'back'] : ['balanced', 'attack', 'protect']
    ).includes(value)
  )
    return false;
  const entry = partyMembers().find((m) => m.npcId === id);
  if (!entry) return false;
  entry[key] = value;
  return true;
}
function battleAllies(b = s.battle) {
  if (!b) return [];
  return Array.isArray(b.companions) ? b.companions : b.companion ? [b.companion] : [];
}
function attachParty(b) {
  b.temporaryParty = !!s.party?.temporary;
  b.fixedSquad = !!s.party?.fixed;
  const entries = partyMembers().filter((m) => m.location === s.location);
  if (entries.some((m) => m.method === 'sect') && s.sect) s.sect.lastDispatch = s.total;
  for (const entry of entries) {
    const npc = partyEntryNPC(entry);
    if (entry.method === 'friend' && npc?.favorsOwed > 0) npc.favorsOwed--;
  }
  b.fixedSquad =
    b.fixedSquad && !!s.squad && s.squad.ids.every((id) => entries.some((e) => e.npcId === id));
  b.companions = entries
    .map((m) => {
      const n = partyEntryNPC(m);
      return n ? createCompanion({ ...n, position: m.position }, m.strategy) : null;
    })
    .filter(Boolean);
  if (b.companions.length) {
    b.companion = b.companions[0]; // 兼容旧战斗存档；新逻辑统一通过 battleAllies 读取。
    b.protection = b.temporaryParty ? 0 : partyProtection(b.companions, b.level);
    s.party = null;
    b.messages.push(
      '队伍出发：' +
        b.companions.map((a) => a.name).join('、') +
        '。每位队员独立行动；先完成你的辅助或进攻，再由队友跟进。',
    );
  }
}
function partyProtection(allies, targetLevel = s.level) {
  return Math.min(
    0.25,
    allies
      .filter((a) => a.hp === undefined || a.hp > 0)
      .reduce((best, a) => Math.max(best, companionProtection(a, targetLevel)), 0) +
      Math.max(0, allies.filter((a) => a.hp === undefined || a.hp > 0).length - 1) * 0.01,
  );
}
function friendlyFormation(b) {
  const ranks = { front: 0, middle: 1, back: 2 };
  const allies = battleAllies(b)
    .filter((a) => a.hp > 0)
    .map((a) => ({ ...a, rank: ranks[a.position] ?? 1 }));
  if (s.hp > 0)
    allies.push({
      id: 'player',
      name: s.name,
      hp: s.hp,
      maxHP: hpMax(),
      type: soul().type,
      rank: ranks[b.playerPosition] ?? 2,
      threat: b.playerThreat || 0,
    });
  return allies;
}
function accessibleTargets(b, move = b.nextMove) {
  const all = friendlyFormation(b);
  if (!all.length) return [];
  if (['quick', 'venom', 'drain'].includes(move)) return all;
  if (move === 'bind') {
    const protectors = all.filter((a) => a.id !== 'player' && a.type === '防御' && !(a.bound > 0));
    if (protectors.length) return protectors;
  }
  const front = Math.min(...all.filter((a) => !(a.bound > 0)).map((a) => a.rank));
  return Number.isFinite(front) ? all.filter((a) => a.rank <= front) : all;
}
function chooseEnemyTarget(b) {
  const available = accessibleTargets(b);
  if (!available.length) return 'player';
  return weighted(
    available.map((a) => ({
      id: a.id,
      weight:
        1 +
        (a.threat || 0) +
        (a.hp / a.maxHP < 0.3 ? 2 : 0) +
        (b.brain === 'swift' && ['辅助', '食物'].includes(a.type) ? 4 : 0),
    })),
  ).id;
}
function resolveEnemyTarget(b) {
  const available = accessibleTargets(b);
  let id = available.some((a) => a.id === b.enemyTarget)
    ? b.enemyTarget
    : available[0]?.id || 'player';
  const target = friendlyFormation(b).find((a) => a.id === id);
  if (target && target.rank > 0 && b.nextMove !== 'bind') {
    const protector = battleAllies(b)
      .filter(
        (a) =>
          a.hp > 0 &&
          !(a.bound > 0) &&
          a.type === '防御' &&
          a.strategy === 'protect' &&
          a.position === 'front' &&
          a.id !== id &&
          a.energy >= 8,
      )
      .sort((a, c) => c.defense - a.defense)[0];
    if (protector) {
      protector.energy -= 8;
      b.messages.push(protector.name + '发动守护，替' + target.name + '承担本次攻击（精力 −8）。');
      id = protector.id;
    }
  }
  return id;
}
function changeFormation(b, targetId, position) {
  if (!['front', 'middle', 'back'].includes(position)) return false;
  if (targetId === 'player') {
    if (s.hp <= 0) return false;
    b.playerPosition = position;
  } else {
    const ally = battleAllies(b).find((a) => a.id === targetId && a.hp > 0);
    if (!ally) return false;
    ally.position = position;
  }
  b.messages.push(
    '调整站位：' +
      (targetId === 'player' ? s.name : battleAllies(b).find((a) => a.id === targetId).name) +
      '移至' +
      { front: '前排', middle: '中排', back: '后排' }[position] +
      '。',
  );
  return true;
}

function finishPartyBattle(b, won) {
  for (const a of battleAllies(b)) {
    const n = s.social.find((n) => n.id === a.id);
    if (!n) continue;
    const helped = won && b.questNPC === n.id;
    const rapport = helped ? 8 : won ? (b.kind === 'hunt' ? 6 : 4) : 1;
    const favor = helped ? 15 : won ? 4 : -1;
    n.rapport = clamp((n.rapport || 0) + (b.temporaryParty ? 1 : rapport), 0, 100);
    n.favor = clamp(n.favor + favor, -100, 100);
    n.sharedBattles = (n.sharedBattles || 0) + 1;
    n.energy = Math.round(clamp(a.energy / a.maxEnergy, 0, 1) * 100);
    markNPCJointAction(n, won ? '与你并肩作战获胜' : '与你共同撤离战场');
    if (won) gainNPCExperience(n, (35 + n.level * 0.7) * aptitude(n.talent));
    if ((b.supportedIds || []).includes(n.id) && !n.impressed) {
      n.impressed = true;
      n.favor = clamp(n.favor + 4, -100, 100);
      rememberInteraction(n, '你的辅助让他感受到明显提升，关系额外 +4，今后更愿意组队。');
    }
    if (a.hp <= 0) n.injuredUntil = s.total + 4;
    if (helped) {
      n.completedQuests ||= [];
      n.completedQuests.push(b.quest.id);
      n.level = Math.max(n.level, b.quest.targetLevel);
      n.favorsOwed = (n.favorsOwed || 0) + 1;
      rememberInteraction(
        n,
        '你陪他取得第 ' + b.quest.ring + ' 魂环：关系 +15、默契 +8，记下一份人情。',
      );
    }
    rememberInteraction(n, won ? '并肩作战获胜，关系与默契提高。' : '一起撤回休整，记住这次配合。');
  }
  if (b.fixedSquad && s.squad) {
    s.squad.experience += won ? 25 : 8;
    s.squad.reputation += won ? 5 : 0;
    if (won) s.squad.wins++;
  }
}

function rememberInteraction(n, text) {
  if (n.id === 'xiaowu') rememberNPC(n, text, 3);
}
