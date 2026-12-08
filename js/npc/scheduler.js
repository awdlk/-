// 所有人物共用“到期且未处理”调度器，跨年与读档不会漏掉或重复节点。
function completeNPCEvent(n, id, text) {
  n.completedEvents.push(id);
  rememberNPC(n, text, 5, 'milestone');
  if (!NPC_RUNTIME.silent) worldRecord(n.id, text, 'milestone');
}
function planNPCTravel(n, location, stage, goal) {
  if (n.location === location) {
    n.stage = stage || n.stage;
    n.goal = goal || n.goal;
    return;
  }
  cancelNPCReservation(n.id);
  n.travel = {
    from: n.location,
    to: location,
    remaining: 2,
    startedAt: s.world.tick,
    stage: stage || n.stage,
    goal: goal || n.goal,
  };
  n.lastAction = '正在前往' + (LOCS.find((place) => place.id === location)?.name || location);
  if (!NPC_RUNTIME.silent)
    worldRecord(
      n.id,
      npcDisplayName(n) +
        '启程前往' +
        (LOCS.find((place) => place.id === location)?.name || location) +
        '，预计一个月后抵达。',
    );
}
function cancelNPCReservation(id) {
  if (!id) return;
  const removed = cancelPartyReservations(id);
  if (removed.length && !NPC_RUNTIME.silent)
    log(npcDisplayName(s.npcs[id]) + '已有新行程，预约取消并退款。');
}
function applyNPCTimeline(n) {
  const character = npcDefinition(n);
  for (const event of character.milestones) {
    if (
      npcAge(n) < event.age ||
      n.completedEvents.includes(event.id) ||
      (event.whenFlag && !n.storyFlags[event.whenFlag]) ||
      (event.unlessFlag && n.storyFlags[event.unlessFlag])
    )
      continue;
    if (n.id === 'xiaowu' && event.id === 'graduate' && n.storyFlags.routePromised) {
      n.storyFlags.graduated = true;
      if (n.favor >= 60 && n.graduationDecision?.action !== 'apply_shrek') {
        n.route = 'player_sect';
        planNPCTravel(n, 'tiandou', 'sect', '在七宝琉璃宗客居，同时保持自己的选择');
        completeNPCEvent(n, event.id, '小舞毕业后选择履行与你的宗门客居约定。');
        continue;
      }
    }
    if (n.id === 'xiaowu' && event.id === 'advanced' && n.route === 'player_sect') {
      n.stage = 'sect';
      n.goal = '在宗门路线中独立修炼并保持旧友联系';
      completeNPCEvent(n, event.id, '小舞继续宗门客居路线，没有被拉回默认时间线。');
      continue;
    }
    if (event.relationships)
      for (const [id, value] of Object.entries(event.relationships))
        n.externalBonds[id] = Math.max(Number(n.externalBonds[id]) || 0, value);
    if (event.flags) Object.assign(n.storyFlags, event.flags);
    if (event.id === 'graduate') n.storyFlags.graduated = true;
    // 玩家建议已经被人物接受后，后续默认里程碑仍会留下纪事和关系影响，
    // 但不能把人物强制拉回原作地点或覆盖其新目标。
    if (n.route === 'player_intervention' && event.location) {
      completeNPCEvent(
        n,
        event.id,
        npcDisplayName(n) +
          '走到了默认节点“' +
          (event.text || event.id) +
          '”，但决定继续当前的新路线。',
      );
      continue;
    }
    if (event.location && (event.travel || n.location !== event.location))
      planNPCTravel(n, event.location, event.stage, event.goal);
    else {
      n.stage = event.stage || n.stage;
      n.goal = event.goal || n.goal;
    }
    completeNPCEvent(n, event.id, event.text || npcDisplayName(n) + '进入新的人生阶段。');
  }
}
function stepNPCTravel(n) {
  if (!n.travel || n.travel.startedAt === s.world.tick || --n.travel.remaining > 0) return;
  const travel = n.travel;
  n.location = travel.to;
  n.stage = travel.stage;
  n.goal = travel.goal;
  n.travel = null;
  if (!NPC_RUNTIME.silent)
    worldRecord(
      n.id,
      npcDisplayName(n) +
        '抵达' +
        (LOCS.find((place) => place.id === n.location)?.name || n.location) +
        '，开始' +
        n.goal +
        '。',
      'milestone',
    );
}
function npcRoutinePattern(n) {
  const profile = npcProfile(n);
  if (profile.corePersonality.includes('重视理论') || profile.identity.includes('导师'))
    return ['study', 'work', 'study', 'social', 'train', 'rest'];
  if (n.level >= 70) return ['work', 'train', 'study', 'social', 'train', 'rest'];
  return ['train', 'class', 'train', 'social', 'train', 'rest'];
}
function finishNPCRing(n) {
  const game = npcDefinition(n).gameplay,
    index = n.rings.length;
  n.rings.push({
    years: game.ringYears[index],
    skill: game.ringNames[index] || '第 ' + (index + 1) + ' 魂技',
    source: game.selfCondensesRings ? 'self' : 'offscreen',
  });
  gainNPCExperience(n, 0);
  const verb = game.selfCondensesRings ? '完成魂环凝聚' : '借助自己的关系和资源完成猎魂';
  rememberNPC(n, verb + '，取得第 ' + n.rings.length + ' 枚魂环。', 4, 'growth');
  if (!NPC_RUNTIME.silent)
    worldRecord(n.id, npcDisplayName(n) + verb + '，当前 ' + n.level + ' 级。');
}
function runNPCRoutine(n) {
  const game = npcDefinition(n).gameplay,
    profile = npcProfile(n);
  n.active = profile.active ?? game.active;
  n.goal = profile.goals?.[0] || n.goal;
  n.personality = profile.corePersonality?.[0] || n.personality;
  if (!n.active) {
    n.lastAction = profile.identity || '暂时无法行动';
    return;
  }
  if (n.travel) {
    n.lastAction = '赶路途中，保存精力';
    n.energy = Math.min(100, n.energy + 8);
    return;
  }
  if (n.busyUntil >= s.world.tick || (s.battle && battleAllies().some((ally) => ally.id === n.id)))
    return;
  if (n.injuredUntil > s.total) {
    n.lastAction = '养伤休息';
    n.energy = Math.min(100, n.energy + 20);
    return;
  }
  if (n.condensing > 0) {
    n.lastAction = game.selfCondensesRings ? '闭关凝聚魂环' : '进行自己的猎魂行程';
    if (!--n.condensing) finishNPCRing(n);
    return;
  }
  if (n.rings.length < Math.min(9, Math.floor(n.level / 10))) {
    n.condensing = 2;
    n.lastAction = game.selfCondensesRings ? '寻找安静处闭关' : '联系自己的猎魂资源';
    cancelNPCReservation(n.id);
    return;
  }
  const proposed = n.plannedAction,
    fallback = npcRoutinePattern(n)[s.world.tick % 6];
  const action =
    n.energy < 20
      ? 'rest'
      : proposed &&
          proposed.expires >= s.world.tick &&
          allowedNPCActions(n).includes(proposed.action)
        ? proposed.action
        : fallback;
  n.plannedAction = null;
  const xp =
    (35 + n.level * 0.7) * aptitude(n.talent) * game.growthRate * WORLD_CALENDAR.rewardMultiplier;
  if (action === 'rest') {
    n.energy = Math.min(100, n.energy + 32);
    n.lastAction = '休整调息';
    n.mood = '放松';
  } else if (['train', 'class', 'study'].includes(action)) {
    const before = n.level;
    gainNPCExperience(n, xp * (action === 'train' ? 1 : 0.72));
    n.energy = Math.max(0, n.energy - (action === 'train' ? 9 : 5));
    if (action !== 'train') n.knowledge = Math.round((n.knowledge + 0.15) * 100) / 100;
    n.lastAction =
      action === 'train' ? '自主修炼' : action === 'class' ? '参加当前阶段课程' : '研究与整理知识';
    n.mood = '专注';
    if (n.level > before && n.level % 5 === 0 && !NPC_RUNTIME.silent)
      worldRecord(n.id, npcDisplayName(n) + '在持续修炼中达到 ' + n.level + ' 级。');
  } else if (action === 'work') {
    gainNPCExperience(n, xp * 0.35);
    n.energy = Math.max(0, n.energy - 6);
    n.lastAction = '处理与“' + (profile.goals?.[0] || '当前目标') + '”有关的事务';
    n.mood = '认真';
  } else if (action === 'social') {
    n.energy = Math.min(100, n.energy + 8);
    n.lastAction = '维护对自己重要的关系';
    n.mood = '平静';
    const first = Object.entries(npcDefinition(n).baseProfile.relationshipPriorities)
      .filter(([id, weight]) => CHARACTERS[id] && weight > 0)
      .sort((a, b) => b[1] - a[1])[0];
    if (first)
      n.externalBonds[first[0]] = Math.min(100, (Number(n.externalBonds[first[0]]) || 0) + 0.5);
  }
}
