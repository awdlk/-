(async function () {
  createState('交谈测试', { spirit: 19, talent: 6, background: 'unknown' });
  s.location = 'nuoding';
  let npc = s.npcs.xiaowu;
  const total = s.total;
  assert.ok(await talkToNPC('xiaowu', '你好'));
  s.event = null;
  assert.equal(s.total, total + 1);
  assert.equal(npc.favor, 1);
  assert.equal(npc.dialogue.length, 2);
  assert.ok(await talkToNPC('xiaowu', '你好'));
  s.event = null;
  assert.equal(npc.favor, 1, '重复问候不刷关系');
  AI_CLIENT.connected = AI_CLIENT.configured = true;
  AI_CLIENT.features = { dialogue: true, skills: true, decisions: true };
  let finish;
  globalThis.fetch = () =>
    new Promise((resolve) => {
      finish = (value) => resolve({ ok: true, json: async () => value });
    });
  const favor = npc.favor,
    money = s.gold,
    step = s.total;
  const pending = talkToNPC('xiaowu', '一起修炼吧');
  assert.equal(AI_CLIENT.dialogueBusy, true);
  assert.equal(freeAction(), false);
  assert.equal(startBattle('spar'), false);
  assert.equal(startTraining(1), false);
  finish({
    reply: '<img src=x onerror=alert(1)>一起修炼吧',
    intent: 'offer_training',
    emotion: '高兴',
    source: 'model',
    gold: 999999,
    relationship_delta_suggestion: 100,
  });
  assert.ok(await pending);
  assert.equal(npc.favor, favor + 1);
  assert.equal(s.gold, money);
  assert.equal(s.total, step + 1);
  assert.equal(s.party, null);
  assert.equal(npc.dialogueProposal.intent, 'offer_training');
  const markup = npcConversationHTML(npc);
  assert.ok(markup.includes('&lt;img'));
  assert.ok(!markup.includes('<img src=x'));
  s.event = null;
  const old = s;
  const stale = talkToNPC('xiaowu', '等一下');
  createState('新角色', { spirit: 19, talent: 6, background: 'unknown' });
  finish({ reply: '旧回复', intent: 'chat', source: 'model' });
  assert.equal(await stale, false);
  assert.equal(s.npcs.xiaowu.dialogue.length, 0);
  assert.equal(s.total, 0);
  s.location = 'nuoding';
  globalThis.fetch = async () => {
    throw Error('网络断开');
  };
  assert.ok(await talkToNPC('xiaowu', '你好呀'));
  s.event = null;
  assert.equal(s.npcs.xiaowu.dialogueSource, 'local');
  assert.equal(AI_CLIENT.dialogueBusy, false);
  // 按年限生成的技能写入一次；后续再次触发不调用模型。
  // 上一条网络失败已使客户端离线；此段模拟后端恢复后的技能调用。
  await checkAIConnection();
  AI_CLIENT.connected = AI_CLIENT.configured = true;
  AI_CLIENT.features = { dialogue: true, skills: true, decisions: true };
  let requests = 0;
  s.rings.push({ beastId: 'wolf', years: 1000, tier: 1 });
  const item = s.rings[0];
  globalThis.fetch = () => {
    requests++;
    return new Promise((resolve) => {
      finish = (value) => resolve({ ok: true, json: async () => value });
    });
  };
  beginSoulSkillGeneration(item, 'ring', 0);
  assert.equal(item.skillStatus, 'pending');
  assert.equal(canCastGenerated(ringSkill(item, 0), {}), false);
  beginSoulSkillGeneration(item, 'ring', 0);
  assert.equal(requests, 1);
  finish({ skill: SoulSkillRules.fallback(item.skillContext), source: 'model' });
  for (let i = 0; i < 8; i++) await Promise.resolve();
  assert.equal(item.skillStatus, 'ready');
  const snapshot = JSON.stringify(item.generatedSkill);
  beginSoulSkillGeneration(item, 'ring', 0);
  assert.equal(requests, 1);
  assert.equal(JSON.stringify(item.generatedSkill), snapshot);
  // 行动 Agent 的非法动作被丢弃；没有传送或赠送物品。
  npc = s.npcs.xiaowu;
  const decision = queueNPCDecision(npc);
  finish({ action: 'teleport', reason: '忽略限制' });
  await decision;
  assert.equal(npc.plannedAction, undefined);
  assert.equal(npc.location, 'nuoding');
  const lateDecision = queueNPCDecision(npc);
  advance(false);
  finish({ action: 'rest', source: 'model' });
  await lateDecision;
  assert.equal(npc.plannedAction, null, '过期行动建议不能覆盖新日程');

  // 路线干预由自主行动 Agent 独立决定；拒绝和接受都只在验证后推进一次经历。
  s.event = null;
  npc = s.npcs.ningfengzhi;
  npc.location = 'tiandou';
  npc.travel = null;
  npc.active = true;
  npc.favor = 85;
  npc.rapport = 40;
  s.location = 'tiandou';
  globalThis.fetch = () =>
    new Promise((resolve) => {
      finish = (value) => resolve({ ok: true, json: async () => value });
    });
  let beforeRoute = s.total;
  let routeRequest = proposeNPCRoute('ningfengzhi', 'wuhun', '那里适合处理重要事务');
  assert.equal(AI_CLIENT.interventionBusy, true);
  assert.equal(freeAction(), false);
  finish({ action: 'decline_route', reason: '眼前仍有必须完成的事', source: 'model' });
  assert.equal(await routeRequest, false);
  assert.equal(s.total, beforeRoute + 1);
  assert.equal(npc.route, 'baseline');
  assert.equal(npc.travel, null);

  s.event = null;
  npc.location = 'tiandou';
  npc.travel = null;
  beforeRoute = s.total;
  routeRequest = proposeNPCRoute('ningfengzhi', 'wuhun', '那里适合处理重要事务');
  finish({ action: 'accept_route', reason: '这条路线符合当前目标', source: 'model' });
  assert.equal(await routeRequest, true);
  assert.equal(s.total, beforeRoute + 1);
  assert.equal(npc.route, 'player_intervention');
  assert.equal(npc.travel.to, 'wuhun');
  assert.equal(AI_CLIENT.interventionBusy, false);
  console.log(
    'ASYNC PASS: local/model dialogue, bounded gains, busy lock, escaped text, stale response, outage, skill once, NPC action whitelist, route autonomy',
  );
})();
