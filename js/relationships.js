// 关系与默契来自共同经历；意愿是邀请时的临时计算，不新增长期属性条。
const ROLE_PREFERENCES = {
  强攻: ['辅助', '控制'],
  敏攻: ['辅助', '控制'],
  防御: ['辅助', '食物', '强攻'],
  控制: ['强攻', '敏攻'],
  辅助: ['强攻', '防御'],
  食物: ['强攻', '防御'],
};
function invitationChance(n) {
  if (n.favor >= 60 && (n.level >= s.level + 7 || (n.rapport || 0) >= 60)) return 1;
  const risk = Math.max(0, s.level + 7 - n.level) * 2;
  const utility = isPagoda() ? 25 : ['辅助', '食物'].includes(soul().type) ? 15 : 0;
  const preferred = ROLE_PREFERENCES[n.type].includes(soul().type) ? 8 : 0;
  const shared =
    Math.min(15, (n.sharedBattles || 0) * 3) + (n.favorsOwed > 0 ? 15 : 0) + (n.impressed ? 10 : 0);
  return clamp(
    (n.favor * 0.65 + (n.rapport || 0) * 0.25 + utility + preferred + shared - risk) / 100,
    0.05,
    0.98,
  );
}
function canAskFriend(n) {
  return n.favor >= 20 || (n.rapport || 0) >= 30 || n.favorsOwed > 0;
}
function npcExperience(n, xp) {
  if (npcDefinition(n)) return gainNPCExperience(n, xp);
  n.exp = (n.exp || 0) + Math.round(xp);
  while (n.exp >= xpNeed(n.level) && n.level < 89) {
    n.exp -= xpNeed(n.level);
    n.level++;
  }
}
function jointAction(id, kind) {
  if (!freeAction()) return false;
  const n = nearbyContacts().find((n) => n.id === id);
  if (!n || n.injuredUntil > s.total) return false;
  if (kind === 'hunt') return beginNPCQuest(n);
  if (kind === 'train') {
    if (s.mp < 18 || n.energy < 18 || gate() || s.level >= soulLevelCap()) return false;
    n.energy -= 12;
    const xp = Math.round(trainingBase() * 0.8),
      npcXP = Math.round((48 + n.level * 0.9) * aptitude(n.talent) * 0.8);
    s.mp -= 18;
    xpGain(xp);
    npcExperience(n, npcXP);
    n.favor = clamp(n.favor + 2, 0, 100);
    n.rapport = clamp((n.rapport || 0) + 2, 0, 100);
    message =
      '共同修炼：你获得 ' +
      xp +
      ' 修为，' +
      npcDisplayName(n) +
      '获得 ' +
      npcXP +
      ' 修为；关系 +2、默契 +2。';
  } else if (kind === 'outing') {
    const gold = rand(6, 12);
    s.gold += gold;
    const knowledge = addKnowledge(0.2);
    n.favor = clamp(n.favor + 4, 0, 100);
    n.rapport = clamp((n.rapport || 0) + 2, 0, 100);
    message =
      '一起在' +
      loc().region +
      '外出：金币 +' +
      gold +
      '、学识 +' +
      knowledge +
      '，关系 +4、默契 +2。';
    if (Math.random() < 0.1) {
      addEffect('wound', 2);
      message += '回程遇到险情，共同脱险，短暂疲劳 2 次经历；默契额外 +3。';
      n.rapport = clamp(n.rapport + 3, 0, 100);
    }
  } else if (kind === 'help') {
    const quest = npcQuest(n);
    if (quest.complete) return false;
    if (quest.kind === 'hunt') return beginNPCQuest(n);
    if (!(s.plants.ginseng > 0)) {
      message = '这次委托需要一株培元参，可以采集或在商城购买。';
      return false;
    }
    s.plants.ginseng--;
    n.completedQuests ||= [];
    n.completedQuests.push(quest.id);
    n.favor = clamp(n.favor + 8, 0, 100);
    n.rapport = clamp((n.rapport || 0) + 3, 0, 100);
    n.favorsOwed = (n.favorsOwed || 0) + 1;
    message =
      '帮助' + npcDisplayName(n) + '备齐修炼药材：培元参 −1，关系 +8、默契 +3，获得一份人情。';
  } else return false;
  markNPCJointAction(n, message);
  log(message);
  advance();
  return true;
}
function npcQuest(n) {
  const ring = Math.min(9, Math.ceil(n.level / 10));
  // 能自行凝聚魂环的人物只会委托补给，不要求玩家猎杀魂兽。
  const kind = npcDefinition(n)?.gameplay.selfCondensesRings
    ? 'supply'
    : n.level % 10 === 0 || n.level % 10 >= 8
      ? 'hunt'
      : 'supply';
  const id = kind + '-' + ring;
  return {
    id,
    kind,
    ring,
    targetLevel: ring * 10,
    complete: (n.completedQuests || []).includes(id),
    name: kind === 'hunt' ? '寻找第 ' + ring + ' 魂环' : '备齐修炼药材',
  };
}
function beginNPCQuest(n) {
  const quest = npcQuest(n);
  if (quest.complete || quest.kind !== 'hunt' || loc().hunt < quest.ring) {
    message = '对方尚未需要新魂环，或当地无法完成这个环位的猎魂。';
    return false;
  }
  if (partyMembers().length >= PARTY_LIMIT && !partyMembers().some((m) => m.npcId === n.id)) {
    message = '请为需要猎魂的同伴留一个队伍位置。';
    return false;
  }
  const years = ringYears(quest.ring - 1, 0),
    beast = huntableBeastsAt(s.location, years, n.type)[0];
  if (!beast) {
    message = '当地生态中没有适合这次委托的魂兽。';
    return false;
  }
  return startBattle('escort', beast.id, 0, { questNPC: n.id, quest });
}
function temporaryParty() {
  return reserveService('temporary');
}

function fixedSquad() {
  return s.squad || null;
}
function squadLevel() {
  return s.squad ? Math.min(10, 1 + Math.floor(s.squad.experience / 100)) : 0;
}
function activeSquadBonus(b = s.battle) {
  return b?.fixedSquad ? Math.min(0.1, squadLevel() * 0.01) : 0;
}
function formSquad(name) {
  if (!freeAction() || s.squad) return false;
  name = String(name).trim();
  const members = partyNPCs();
  if (
    !name ||
    name.length > 20 ||
    members.length < 1 ||
    members.some(
      (n) =>
        n.favor < 60 || (n.rapport || 0) < 20 || n.service || n.role === '临时伙伴' || n.sectOnly,
    )
  ) {
    message = '固定小队需 1–3 位已邀请伙伴，每人关系 ≥60、默契 ≥20，并填写 1–20 字队名。';
    return false;
  }
  const ids = members.map((n) => n.id);
  dismissParty();
  s.squad = { name, ids, experience: 0, reputation: 0, wins: 0 };
  log(
    '你们成立了固定魂师小队「' +
      name +
      '」。成员仍有自己的日程；在同一地区可以召集，毕业后关系与默契保留。',
    'level',
  );
  return true;
}
function gatherSquad() {
  if (!freeAction() || !s.squad || s.party) return false;
  const members = s.squad.ids.map((id) => s.social.find((n) => n.id === id)).filter(Boolean);
  if (members.some((n) => n.injuredUntil > s.total)) {
    message = '有固定队友仍在养伤，请休整几次经历后再召集。';
    return false;
  }
  if (!members.length || members.some((n) => !npcAvailable(n))) {
    message = '队友正在异地或忙碌，请先在世界时间轴查看行踪，前往同一地区后再召集。';
    return false;
  }
  s.party = {
    location: s.location,
    fixed: true,
    members: members.map((n) => ({
      npcId: n.id,
      paid: 0,
      credit: 0,
      location: s.location,
      strategy: 'balanced',
      position: n.type === '防御' ? 'front' : ['辅助', '食物'].includes(n.type) ? 'back' : 'middle',
    })),
  };
  message = '固定小队已集结。';
  return true;
}
function disbandSquad() {
  if (!freeAction() || !s.squad) return false;
  s.squad = null;
  message = '已解散固定小队，个人关系、默契和经历仍保留。';
  return true;
}
function maybeSocialOffer() {
  if (
    !atAcademy() ||
    s.absorption ||
    s.battle ||
    s.socialOffer ||
    s.total - (s.lastSocialOffer ?? -20) < 12
  )
    return false;
  if (Math.random() > (isPagoda() ? 0.3 : 0.12)) return false;
  const candidates = nearbyContacts().filter(
    (n) => npcDefinition(n) && !(n.injuredUntil > s.total) && canInvite(n),
  );
  if (!candidates.length) return false;
  const n = candidates.sort(
    (a, b) =>
      Number(ROLE_PREFERENCES[b.type].includes(soul().type)) -
      Number(ROLE_PREFERENCES[a.type].includes(soul().type)),
  )[0];
  s.socialOffer = {
    npcId: n.id,
    text: isPagoda()
      ? '你的辅助表现让我印象很深，下次实战一起组队吧。'
      : '刚才的训练配合不错，下次一起出发吗？',
  };
  s.lastSocialOffer = s.total;
  log(npcDisplayName(n) + '向你发出了组队邀请。');
  return true;
}
function respondSocialOffer(accept) {
  if (!freeAction() || !s.socialOffer) return false;
  if (!accept) {
    s.socialOffer = null;
    return true;
  }
  const n = nearbyContacts().find((n) => n.id === s.socialOffer.npcId);
  if (!canInvite(n)) return false;
  const ok = invite(n.id, 'offer');
  if (ok) s.socialOffer = null;
  return ok;
}
