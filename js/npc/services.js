// 无名服务是一次性出战合约，不进入人物库、不生成关系或人生时间轴。
function partyEntryNPC(entry) {
  return entry.service || s.social.find((npc) => npc.id === entry.npcId);
}
function serviceQuote(kind, type = '强攻') {
  if (!TYPES[type]) return null;
  if (kind === 'temporary')
    return {
      level: Math.min(89, Math.max(11, s.level + 1)),
      gold: 0,
      credit: 0,
      name: '临时猎魂协作',
      type: '强攻',
    };
  if (kind === 'hire') {
    const regionalCap =
      { village: 11, nuoding: 25, sotuo: 45, forest: 65, tiandou: 79, wuhun: 89 }[s.location] || 65;
    const level = Math.min(regionalCap, Math.max(11, s.level + 5));
    return {
      level,
      gold: Math.round(12 + level * 1.6),
      credit: 0,
      name: type + '系雇佣援助',
      type,
    };
  }
  if (kind === 'academy' && atAcademy())
    return {
      level: Math.min(89, 20 + academy().tier * 12),
      gold: 0,
      credit: 25,
      name: '学院协作援助',
      type,
    };
  return null;
}
function reserveService(kind, type = '强攻') {
  if (!freeAction() || partyMembers().length >= PARTY_LIMIT || s.party?.temporary) return false;
  const quote = serviceQuote(kind, type);
  if (
    !quote ||
    s.gold < quote.gold ||
    (quote.credit && (!s.academy || s.academy.contribution < quote.credit)) ||
    (kind === 'temporary' && s.party)
  )
    return false;
  s.serviceSeq = (s.serviceSeq || 0) + 1;
  const id = 'service-' + s.serviceSeq;
  const service = {
    id,
    service: true,
    name: quote.name,
    type: quote.type,
    level: quote.level,
    spirit: {
      强攻: '铁剑',
      敏攻: '疾风狼',
      控制: '青藤',
      防御: '玄甲盾',
      辅助: '治愈权杖',
      食物: '恢复香肠',
    }[quote.type],
    talent: 6,
    age: 25,
    favor: 0,
    rapport: 0,
    role: '服务',
    location: s.location,
  };
  const members = partyMembers();
  members.push({
    npcId: id,
    service,
    method: kind,
    paid: quote.gold,
    credit: quote.credit,
    location: s.location,
    strategy: kind === 'temporary' || quote.type === '防御' ? 'protect' : 'balanced',
    position: ['强攻', '防御'].includes(quote.type)
      ? 'front'
      : ['辅助', '食物'].includes(quote.type)
        ? 'back'
        : 'middle',
  });
  s.party = { ...s.party, members, location: s.location, temporary: kind === 'temporary' };
  s.gold -= quote.gold;
  if (quote.credit) s.academy.contribution -= quote.credit;
  message =
    '已预约' +
    quote.name +
    '（' +
    quote.level +
    ' 级）。出发前可取消退费。' +
    (kind === 'temporary'
      ? '仅限猎环，魂骨归协作队伍，不提供吸收护法。'
      : '参与每回合攻击与防御，并在获胜后提供吸收护法。');
  log(message);
  return true;
}
