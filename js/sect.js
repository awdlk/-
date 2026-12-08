// 宗门人脉是出身授予的社会资源；护卫与客卿使用自身魂力参战。
function sectAffiliation() {
  return background().affiliation || 'none';
}
function ensureSect() {
  if (!['glazed', 'glazed_heir'].includes(sectAffiliation())) return;
  s.sect ||= { contribution: 0, lastDispatch: -100 };
}

function sectAction(action, id) {
  if (!freeAction() || sectAffiliation() === 'none') return false;
  ensureSect();
  if (action === 'task') {
    s.sect.contribution += 9;
    s.gold += 9;
    log('完成宗门联络任务：宗门贡献 +9、金币 +9。');
    advance();
    return true;
  }
  if (
    action !== 'guard' ||
    partyMembers().length >= PARTY_LIMIT ||
    s.party?.temporary ||
    partyNPCs().some((n) => n.sectOnly) ||
    s.total - s.sect.lastDispatch < 8
  )
    return false;
  const profiles = {
    'glazed-guard': ['强攻', sectAffiliation() === 'glazed_heir' ? 51 : 41],
    'glazed-shield': ['防御', sectAffiliation() === 'glazed_heir' ? 55 : 43],
    'glazed-elder': ['控制', 76],
  };
  if (!profiles[id]) return false;
  const cost = sectInvitationCost({ id });
  if (s.sect.contribution < cost) return false;
  const [type, level] = profiles[id];
  s.serviceSeq = (s.serviceSeq || 0) + 1;
  const serviceId = 'sect-service-' + s.serviceSeq;
  const service = {
    id: serviceId,
    service: true,
    sectOnly: true,
    name: type + '系宗门护卫',
    type,
    level,
    spirit: type === '防御' ? '玄甲盾' : type === '控制' ? '青藤' : '破魂枪',
    favor: 0,
    rapport: 0,
    location: s.location,
  };
  const members = partyMembers();
  members.push({
    npcId: serviceId,
    service,
    method: 'sect',
    sectCredit: cost,
    paid: 0,
    credit: 0,
    location: s.location,
    strategy: 'protect',
    position: 'front',
  });
  s.party = { ...s.party, members, location: s.location };
  s.sect.contribution -= cost;
  message = '宗门已安排 ' + level + ' 级' + type + '系护卫，出发前可取消。';
  return true;
}

function sectInvitationCost(n) {
  if (n.id === 'glazed-elder') return 40;
  return sectAffiliation() === 'glazed_heir' ? 0 : 8;
}
