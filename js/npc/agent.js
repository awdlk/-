// 自主行动 Agent 只选择合法日程；不负责说话，也不能直接修改等级、地点或背包。
function allowedNPCActions(n) {
  if (n.energy < 20) return ['rest'];
  const profile = npcProfile(n);
  const actions = ['train', 'social', 'rest'];
  if (npcAge(n) < 22 || /学员|学生|求学/.test(n.stage + profile.identity)) actions.push('class');
  if (
    profile.corePersonality.includes('理性') ||
    profile.corePersonality.includes('聪明') ||
    profile.values.some((value) => /理论|知识|判断/.test(value))
  )
    actions.push('study');
  if (npcAge(n) >= 16 || /宗主|教皇|院长|导师|长老|领袖|供奉/.test(profile.identity))
    actions.push('work');
  return [...new Set(actions)];
}

async function queueNPCDecision(n) {
  if (
    AI_CLIENT.migrating ||
    !aiEnabled('decisions') ||
    AI_CLIENT.decisionBusy ||
    n.travel ||
    n.condensing ||
    n.active === false
  )
    return;
  AI_CLIENT.decisionBusy = true;
  const state = s;
  const runId = s.runId;
  const tick = s.world.tick;
  const graduation =
    n.id === 'xiaowu' && npcAge(n) === 11 && s.world.actionInYear >= 12 && !n.storyFlags.graduated;
  const allowedActions = graduation
    ? n.storyFlags.routePromised && n.favor >= 60
      ? ['honor_promise', 'apply_shrek']
      : ['apply_shrek']
    : allowedNPCActions(n);
  try {
    const result = await aiRequest(
      'npc-decision',
      { context: npcPublicContext(n), allowedActions },
      'decision-' + n.id + '-' + runId + '-' + tick,
    );
    if (
      s !== state ||
      s.runId !== runId ||
      s.world.tick !== tick ||
      !allowedActions.includes(result.action)
    )
      return;
    if (graduation) {
      n.graduationDecision = { action: result.action, tick, source: result.source };
      const decision =
        result.action === 'honor_promise' ? '毕业后履行宗门客居约定' : '毕业后报考史莱克';
      rememberNPC(n, '临近毕业，经过思考倾向于' + decision + '。', 5, 'route');
      worldRecord(n.id, npcDisplayName(n) + '认真考虑了毕业去向，倾向于' + decision + '。');
    } else {
      n.plannedAction = { action: result.action, expires: tick + 1 };
    }
    n.lastDecision = {
      source: result.source,
      reason: String(result.reason || '').slice(0, 140),
      tick,
    };
    save();
  } catch (_) {
    /* 本地日程会继续执行，模型服务失败不会暂停世界。 */
  } finally {
    AI_CLIENT.decisionBusy = false;
  }
}

function proposeXiaoWuRoute() {
  if (!freeAction()) return false;
  const n = s.npcs.xiaowu;
  if (
    !npcAvailable(n) ||
    npcAge(n) < 11 ||
    npcAge(n) >= 12 ||
    sectAffiliation() === 'none' ||
    n.favor < 70
  ) {
    message =
      '需与 11 岁的小舞在同一地区、关系达到 70，并拥有七宝琉璃宗背景，才能提出毕业后客居宗门的约定。';
    return false;
  }
  if (n.storyFlags.routePromised) return false;
  n.storyFlags.routePromised = true;
  n.graduationDecision = null;
  rememberNPC(
    n,
    '你邀请她毕业后到七宝琉璃宗客居，她认真考虑后答应；这是你们共同作出的约定。',
    5,
    'route',
  );
  markNPCJointAction(n, '与你商定毕业后的宗门路线');
  worldRecord(
    n.id,
    '小舞答应毕业后前往七宝琉璃宗客居。若毕业时关系仍达到 60，她将改变默认路线。',
    'milestone',
  );
  advance();
  return true;
}

function releaseXiaoWuPromise() {
  if (!freeAction()) return false;
  const n = s.npcs.xiaowu;
  if (!npcAvailable(n) || !n.storyFlags.routePromised || n.storyFlags.graduated) return false;
  n.storyFlags.routePromised = false;
  n.graduationDecision = null;
  rememberNPC(n, '你尊重她自己的求学选择，双方取消了宗门客居约定。', 4, 'route');
  markNPCJointAction(n, '与你重新商量毕业去向');
  advance();
  return true;
}
