// 对话 Agent 只生成语言和提议；关系、经历、组队、移动由游戏规则结算。
const NPC_DIALOGUE_INTENTS = [
  'chat',
  'offer_training',
  'offer_outing',
  'offer_party',
  'discuss_route',
];

function localNPCDialogue(n, text) {
  const profile = npcProfile(n);
  const name = npcDisplayName(n);
  const intent = /修炼|训练|切磋/.test(text)
    ? 'offer_training'
    : /猎魂|组队|同行/.test(text)
      ? 'offer_party'
      : /外出|走走|游历/.test(text)
        ? 'offer_outing'
        : /毕业|宗门|学院|史莱克|去向|路线/.test(text)
          ? 'discuss_route'
          : 'chat';
  const lines = {
    offer_training:
      n.energy < 25
        ? '我现在需要先恢复精力。等状态好些，再认真安排训练。'
        : '可以一起训练。先说好目标和方法，别让这一段时间白费。',
    offer_party:
      '先把目的地、目标和风险说清楚。我会按自己的判断决定是否同行，也会考虑队伍是否缺少我的位置。',
    offer_outing: '附近走走可以。若要远行，需要把路线、时间和各自的安排先谈清楚。',
    discuss_route:
      '未来的去向可以商量。我会听取你的建议，但也会结合自己的目标、重要关系和已经承担的责任作决定。',
    chat: !n.met
      ? '你好，我是' + name + '。我们先认识一下吧。'
      : n.favor >= 40
        ? '你来了。我最近正在考虑“' + (profile.goals[0] || n.goal) + '”。有什么想和我谈的？'
        : '又见面了。你最近的修炼和生活怎么样？',
  };
  const style = profile.speakingStyle?.[0] || '';
  return {
    reply: lines[intent],
    intent,
    emotion:
      n.energy < 25 ? '疲惫' : n.favor >= 40 ? (style.includes('冷') ? '克制' : '亲切') : '观察',
    source: 'local',
  };
}

async function talkToNPC(id, input) {
  if (!freeAction() || AI_CLIENT.dialogueBusy || AI_CLIENT.interventionBusy) return false;
  const n = s.npcs[id];
  const text = String(input || '').trim();
  if (!npcAvailable(n) || !text || text.length > 600) {
    message = '请在同一地区交谈，并输入 1–600 字内容。';
    return false;
  }
  const state = s;
  const revision = n.revision;
  const runId = s.runId;
  const requestId = 'chat-' + id + '-' + runId + '-' + s.world.tick + '-' + Date.now().toString(36);
  AI_CLIENT.dialogueBusy = true;
  AI_CLIENT.notice = npcDisplayName(n) + (aiEnabled('dialogue') ? '正在回应…' : '正在交谈…');
  render();
  let result = localNPCDialogue(n, text);
  try {
    if (!AI_CLIENT.connected) await checkAIConnection();
    if (s !== state || s.runId !== runId || n.revision !== revision || !npcAvailable(n))
      return false;
    if (aiEnabled('dialogue'))
      result = await aiRequest(
        'npc-dialogue',
        { context: npcPublicContext(n), message: text },
        requestId,
      );
  } catch (_) {
    result.fallbackReason = '模型连接失败，使用本地对话。';
  } finally {
    AI_CLIENT.dialogueBusy = false;
  }
  if (s !== state || s.runId !== runId || n.revision !== revision || !npcAvailable(n)) return false;
  if (
    typeof result.reply !== 'string' ||
    !result.reply.trim() ||
    result.reply.length > 800 ||
    !NPC_DIALOGUE_INTENTS.includes(result.intent)
  )
    result = localNPCDialogue(n, text);
  rememberDialogue(n, 'user', text);
  rememberDialogue(n, 'assistant', result.reply);
  const gain = n.lastPlayerText === text && s.world.tick - (n.lastChatTick ?? -100) < 4 ? 0 : 1;
  n.favor = clamp(n.favor + gain, 0, 100);
  n.met = true;
  n.lastPlayerText = text;
  n.lastChatTick = s.world.tick;
  n.mood = String(result.emotion || '平静').slice(0, 24);
  n.dialogueSource = result.source === 'model' ? 'model' : 'local';
  n.dialogueProposal =
    result.intent === 'chat' ? null : { intent: result.intent, expires: s.world.tick + 2 };
  markNPCJointAction(n, '与你交谈，关系 +' + gain);
  if (n.favor % 20 === 0 && gain)
    rememberNPC(n, '与你的关系达到 ' + n.favor + '，共同交谈让彼此更熟悉。', 4);
  log('你与' + npcDisplayName(n) + '交谈，关系 +' + gain + '。');
  message = result.fallbackReason || '交谈结束：经历 +1，关系 +' + gain + '。';
  AI_CLIENT.notice = n.dialogueSource === 'model' ? '本次为模型对话' : '本次为本地对话';
  advance();
  render();
  return true;
}

function acceptNPCProposal(id) {
  if (!freeAction()) return false;
  const n = s.npcs[id];
  const proposal = n?.dialogueProposal;
  if (!npcAvailable(n) || !proposal || proposal.expires < s.world.tick) return false;
  let ok = false;
  if (proposal.intent === 'offer_training') ok = jointAction(id, 'train');
  if (proposal.intent === 'offer_outing') ok = jointAction(id, 'outing');
  if (proposal.intent === 'offer_party') ok = invite(id, 'friend');
  if (proposal.intent === 'discuss_route') {
    message = '请在人物面板的“人生路线建议”中选择目的地；对方会自行判断是否接受。';
    render();
    return false;
  }
  if (ok) n.dialogueProposal = null;
  return ok;
}

function localRouteDecision(n, target) {
  const profile = npcProfile(n);
  let score = n.favor + n.rapport * 0.35;
  if (npcAge(n) < 12 && target !== n.location) score -= 24;
  if (profile.fears?.some((fear) => fear.includes('失去') || fear.includes('危险'))) score -= 4;
  if (profile.goals?.some((goal) => goal.includes('游历') || goal.includes('成长'))) score += 6;
  return score >= 70 ? 'accept_route' : 'decline_route';
}

async function proposeNPCRoute(id, target, reason) {
  if (!freeAction() || AI_CLIENT.dialogueBusy || AI_CLIENT.interventionBusy) return false;
  const n = s.npcs[id];
  const place = LOCS.find((entry) => entry.id === target);
  if (
    !npcAvailable(n) ||
    !place ||
    target === n.location ||
    n.favor < 60 ||
    npcAge(n) < place.minAge ||
    n.level < place.minLv
  ) {
    message = '需与人物在同一地区、关系达到 60，并选择不同的有效目的地，才能提出路线建议。';
    return false;
  }
  const state = s;
  const revision = n.revision;
  const runId = s.runId;
  const tick = s.world.tick;
  const context = npcPublicContext(n);
  context.routeProposal = {
    target,
    targetName: place.name,
    reason: String(reason || '希望今后能在该地区共同发展').slice(0, 180),
  };
  let result = {
    action: localRouteDecision(n, target),
    reason: '根据当前关系、年龄、目标和既有责任作出的本地判断',
    source: 'local',
  };
  AI_CLIENT.interventionBusy = true;
  AI_CLIENT.notice = npcDisplayName(n) + '正在考虑路线建议…';
  render();
  try {
    if (!AI_CLIENT.connected) await checkAIConnection();
    if (s !== state || s.runId !== runId || n.revision !== revision) return false;
    if (aiEnabled('decisions'))
      result = await aiRequest(
        'npc-decision',
        { context, allowedActions: ['accept_route', 'decline_route'] },
        'route-' + id + '-' + runId + '-' + tick,
      );
  } catch (_) {
    result.reason = '模型连接失败，按人物规则作出本地判断';
  } finally {
    AI_CLIENT.interventionBusy = false;
  }
  if (
    s !== state ||
    s.runId !== runId ||
    s.world.tick !== tick ||
    n.revision !== revision ||
    !['accept_route', 'decline_route'].includes(result.action)
  )
    return false;

  const name = npcDisplayName(n);
  if (result.action === 'accept_route') {
    n.route = 'player_intervention';
    n.storyFlags.playerRouteAccepted = true;
    n.storyFlags.playerRouteTarget = target;
    rememberNPC(
      n,
      '你建议前往' + place.name + '，' + name + '结合自己的目标后决定接受。',
      5,
      'route',
    );
    planNPCTravel(n, target, '玩家干预后的新阶段', '在' + place.name + '寻找适合自己的道路');
    worldRecord(n.id, name + '接受了玩家的路线建议，人生轨迹开始偏离默认路线。', 'milestone');
    message = name + '接受了建议。' + String(result.reason || '');
  } else {
    rememberNPC(
      n,
      '你建议前往' + place.name + '，但' + name + '根据自身目标与责任选择拒绝。',
      4,
      'route',
    );
    worldRecord(n.id, name + '听取了玩家的路线建议，但决定维持自己的安排。');
    message = name + '拒绝了建议。' + String(result.reason || '');
  }
  n.dialogueProposal = null;
  markNPCJointAction(n, '与你讨论人生路线');
  advance();
  render();
  return result.action === 'accept_route';
}
