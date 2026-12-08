// 人物互动与出战合约分开呈现。只有人物具有关系、记忆和生命周期。
function partyHTML() {
  const busy = !freeAction();
  const button = (data, text, off = false) =>
    '<button ' + data + (busy || off ? ' disabled' : '') + '>' + text + '</button>';
  const rows = partyMembers()
    .map((member) => {
      const npc = partyEntryNPC(member);
      if (!npc) return '';
      return (
        '<article class="party-member"><h4>' +
        esc(npcDefinition(npc) ? npcDisplayName(npc) : npc.name) +
        ' · ' +
        npc.level +
        ' 级 · ' +
        npc.type +
        '系</h4><div class="inline-buttons">' +
        [
          ['front', '前排'],
          ['middle', '中排'],
          ['back', '后排'],
        ]
          .map(([value, text]) =>
            button(
              'data-npc="' +
                esc(npc.id) +
                '" data-party-position="' +
                value +
                '" aria-pressed="' +
                (member.position === value) +
                '"',
              text,
            ),
          )
          .join('') +
        [
          ['balanced', '均衡'],
          ['attack', '进攻'],
          ['protect', '保护'],
        ]
          .map(([value, text]) =>
            button(
              'data-npc="' +
                esc(npc.id) +
                '" data-party-strategy="' +
                value +
                '" aria-pressed="' +
                (member.strategy === value) +
                '"',
              text,
            ),
          )
          .join('') +
        button('data-dismiss-member="' + esc(npc.id) + '"', '取消并退费') +
        '</div></article>'
      );
    })
    .join('');
  let html =
    '<section class="academy-current"><h3>出战队伍 · 主角 + ' +
    partyMembers().length +
    '/3 位同行</h3><p>每名同行独立攻击、消耗精力、承受伤害。前排防御魂师选择「保护」后，可以拦截针对后排的攻击；默契通过共同经历成长。</p>' +
    (rows || '<p class="muted">尚未预约队友。可以邀请同地的重要人物，或使用下面的援助服务。</p>') +
    '</section>';
  if (s.squad)
    html +=
      '<section class="academy-current"><h3>固定小队「' +
      esc(s.squad.name) +
      '」 · Lv.' +
      squadLevel() +
      '</h3><p>经验 ' +
      s.squad.experience +
      ' · 声望 ' +
      s.squad.reputation +
      '。队友仍有自己的生活，需要在同一地区召集。</p>' +
      button('data-gather-squad="true"', '召集队友', !!s.party) +
      button('data-disband-squad="ask"', '解散小队') +
      '</section>';
  else
    html +=
      '<section class="academy-current"><h3>组成固定小队</h3><p>邀请 1–3 位人物伙伴，关系 ≥60、默契 ≥20 后可成立；服务合约不能成为固定成员。</p><label for="squad-name">小队名称</label><input id="squad-name" maxlength="20" placeholder="为共同的旅途起个名字">' +
      button('data-form-squad="true"', '成立小队') +
      '</section>';
  return html;
}
function servicesHTML() {
  const busy = !freeAction() || partyMembers().length >= PARTY_LIMIT;
  const button = (kind, type, label, off = false) =>
    '<button data-service="' +
    kind +
    '" data-service-type="' +
    type +
    '" ' +
    (busy || off ? 'disabled' : '') +
    '>' +
    label +
    '</button>';
  let html =
    '<details class="academy-current"><summary>猎魂、学院与宗门援助</summary><p>这些是一次性出战合约，不作为固定路人角色。预约后可以编排站位、进攻或保护策略，出发前取消退费。</p>' +
    button('temporary', '强攻', '加入临时猎魂队 · 无预付', !!s.party) +
    '<p class="muted">临时队只帮助猎环，魂环归你，魂骨归协作队伍，不提供护法；普通雇佣、学院和宗门援助参与完整战斗与护法。</p><div class="inline-buttons">' +
    Object.keys(TYPES)
      .map((type) => {
        const quote = serviceQuote('hire', type);
        return button(
          'hire',
          type,
          quote.level + ' 级' + type + ' · ' + quote.gold + ' 金币',
          s.gold < quote.gold || !!s.party?.temporary,
        );
      })
      .join('') +
    '</div>';
  if (atAcademy())
    html +=
      '<h4>学院协作 · 每人 25 贡献</h4><div class="inline-buttons">' +
      ['强攻', '防御', '控制']
        .map((type) =>
          button(
            'academy',
            type,
            type + '援助',
            s.academy.contribution < 25 || !!s.party?.temporary,
          ),
        )
        .join('') +
      '</div>';
  if (s.sect)
    html +=
      '<h4>宗门贡献 ' +
      s.sect.contribution +
      '</h4><div class="inline-buttons"><button data-sect-action="task" ' +
      (busy ? 'disabled' : '') +
      '>联络任务 · 1 经历，贡献 +9、金币 +9</button>' +
      [
        ['glazed-guard', '强攻护卫'],
        ['glazed-shield', '防御护卫'],
        ['glazed-elder', '76 级控制客卿援助'],
      ]
        .map(
          ([id, text]) =>
            '<button data-sect-action="guard" data-npc="' +
            id +
            '" ' +
            (busy ||
            s.sect.contribution < sectInvitationCost({ id }) ||
            s.total - s.sect.lastDispatch < 8 ||
            s.party?.temporary
              ? 'disabled'
              : '') +
            '>' +
            text +
            ' · ' +
            sectInvitationCost({ id }) +
            ' 贡献</button>',
        )
        .join('') +
      '</div><p class="muted">每队最多一名宗门护卫，两次派遣出发需间隔 8 次经历。</p>';
  return html + '</details>';
}
function npcLocationText(n) {
  const locationName = (id) => LOCS.find((place) => place.id === id)?.name || id;
  if (n.active === false) return '当前未活跃';
  if (n.travel)
    return (
      locationName(n.travel.from) +
      ' → ' +
      locationName(n.travel.to) +
      '，剩余 ' +
      n.travel.remaining +
      ' 次经历'
    );
  return locationName(n.location);
}

function activeNPCStageNames(n) {
  const age = npcAge(n);
  const flags = n.storyFlags || {};
  return Object.entries(npcDefinition(n)?.stageOverrides || {})
    .filter(([, override]) => {
      if (override.minAge != null && age < override.minAge) return false;
      if (override.maxAge != null && age > override.maxAge) return false;
      if (override.whenFlag && !flags[override.whenFlag]) return false;
      if (override.unlessFlag && flags[override.unlessFlag]) return false;
      return true;
    })
    .map(([name]) => name);
}

function npcRosterHTML() {
  const list = CHARACTER_LIST.map((character) => s.npcs[character.id]).filter(Boolean);
  list.sort((a, b) => {
    const aNear = npcAvailable(a) ? 0 : a.active === false ? 2 : 1;
    const bNear = npcAvailable(b) ? 0 : b.active === false ? 2 : 1;
    return (
      aNear - bNear || npcAge(a) - npcAge(b) || npcDisplayName(a).localeCompare(npcDisplayName(b))
    );
  });
  return (
    '<aside class="npc-roster"><h3>重要人物 · ' +
    list.length +
    '</h3><p class="muted">同地人物优先显示。离开视野后，他们仍会成长和行动。</p><div class="npc-roster-list">' +
    list
      .map((n) => {
        const selected = s.selectedNPCId === n.id;
        const status = npcAvailable(n)
          ? '同地可见'
          : n.active === false
            ? '未活跃'
            : n.travel
              ? '旅途中'
              : npcLocationText(n);
        return (
          '<button class="npc-roster-item ' +
          (selected ? 'selected' : '') +
          '" data-select-npc="' +
          esc(n.id) +
          '"><b>' +
          esc(npcDisplayName(n)) +
          '</b><small>' +
          npcAge(n) +
          ' 岁 · ' +
          n.level +
          ' 级 · ' +
          esc(status) +
          '</small></button>'
        );
      })
      .join('') +
    '</div></aside>'
  );
}

function npcConversationHTML(n) {
  const character = npcDefinition(n);
  const profile = npcProfile(n);
  const name = npcDisplayName(n);
  const available = npcAvailable(n);
  const busy = !freeAction() || AI_CLIENT.dialogueBusy || AI_CLIENT.interventionBusy;
  const p = soulStats(n.level, n.type);
  const quest = npcQuest(n);
  const proposal =
    n.dialogueProposal && n.dialogueProposal.expires >= s.world.tick ? n.dialogueProposal : null;
  const control = (attributes, label, off = false) =>
    '<button ' +
    attributes +
    (busy || !available || off ? ' disabled' : '') +
    '>' +
    label +
    '</button>';
  const priorities = Object.entries(profile.relationshipPriorities || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([id, weight]) => {
      const other = CHARACTERS[id];
      return esc(other?.name || id) + '：' + weight;
    })
    .join(' · ');
  const stageNames = activeNPCStageNames(n);
  const routeOptions = LOCS.filter(
    (place) => place.id !== n.location && npcAge(n) >= place.minAge && n.level >= place.minLv,
  )
    .map((place) => '<option value="' + esc(place.id) + '">' + esc(place.name) + '</option>')
    .join('');
  const memories = relevantNPCMemories(n);

  return (
    '<article class="npc-profile"><div class="section-heading"><div><span class="eyebrow">' +
    esc(n.spirit) +
    ' · ' +
    esc(n.type) +
    '系</span><h2>' +
    esc(name) +
    ' <small>' +
    npcAge(n) +
    ' 岁 · ' +
    n.level +
    ' 级</small></h2></div><button data-world-npc="' +
    esc(n.id) +
    '">查看人生轨迹 ↗</button></div>' +
    '<p><b>' +
    esc(profile.identity) +
    '</b><br>所在：' +
    esc(npcLocationText(n)) +
    (available ? ' · 可以见面' : '') +
    '<br>当前阶段：' +
    esc(stageNames.join('、') || n.stage) +
    '<br>目标：' +
    esc(profile.goals?.[0] || n.goal) +
    '<br>近况：' +
    esc(n.lastAction) +
    '</p><div class="academy-numbers"><div>关系<strong>' +
    n.favor +
    ' · ' +
    relation(n) +
    '</strong></div><div>战斗默契<strong>' +
    n.rapport +
    '/100</strong></div><div>精力<strong>' +
    n.energy +
    '/100</strong></div></div><p>攻击 ' +
    p.attack +
    ' · 防御 ' +
    p.defense +
    ' · 速度 ' +
    p.speed +
    ' · 魂环 ' +
    n.rings.length +
    ' 枚 · 学识 ' +
    Math.round((n.knowledge || 0) * 10) / 10 +
    '</p><div class="tag-row">' +
    (profile.corePersonality || []).map((tag) => '<span>' + esc(tag) + '</span>').join('') +
    '</div>' +
    (n.active === false
      ? '<p class="muted">该人物当前处于沉睡、隐匿或尚未进入可行动阶段。世界条件改变后，人物书的阶段覆盖会重新决定其状态。</p>'
      : '') +
    '<div class="inline-buttons">' +
    control(
      'data-joint="train" data-npc="' + esc(n.id) + '"',
      '共同修炼 · 1 经历',
      s.mp < 18 || gate() || s.level >= soulLevelCap() || n.energy < 18,
    ) +
    control('data-joint="outing" data-npc="' + esc(n.id) + '"', '一起外出 · 1 经历') +
    control(
      'data-joint="help" data-npc="' + esc(n.id) + '"',
      quest.complete ? '本阶段委托已完成' : esc(quest.name),
      quest.complete,
    ) +
    control(
      'data-invite="friend" data-npc="' + esc(n.id) + '"',
      '邀请组队 · ' + Math.round(invitationChance(n) * 100) + '%',
      !canInvite(n) || !canAskFriend(n) || n.nextInviteAt > s.total,
    ) +
    '</div><p class="muted">共同修炼会同时推进成长与默契；重要人物不接受付费雇佣，是否同行由关系、默契、队伍价值和风险共同决定。</p>' +
    '<section class="npc-dialogue"><h3>与' +
    esc(name) +
    '交谈</h3><p class="muted">有效交谈消耗 1 次经历、关系 +1；对话 Agent 只负责说话，所有数值与行动仍由游戏规则结算。</p><div class="dialogue-lines" aria-live="polite">' +
    ((n.dialogue || [])
      .map(
        (line) =>
          '<div class="dialogue-line ' +
          (line.role === 'user' ? 'player-line' : 'npc-line') +
          '"><b>' +
          (line.role === 'user' ? esc(s.name) : esc(name)) +
          '</b><p>' +
          esc(line.text) +
          '</p></div>',
      )
      .join('') ||
      '<p class="muted">' +
        (available
          ? '你们还没有交谈记录，可以从最近的生活或修炼开始。'
          : '需要先与对方处在同一地区；人物的生活不会因玩家缺席而暂停。') +
        '</p>') +
    '</div><label for="npc-chat-input">想对' +
    esc(name) +
    '说什么？</label><textarea id="npc-chat-input" maxlength="600" rows="3" ' +
    (busy || !available ? 'disabled' : '') +
    ' placeholder="谈谈近况、修炼、队伍或未来去向……"></textarea><div class="inline-buttons">' +
    control(
      'data-npc-talk="' + esc(n.id) + '"',
      AI_CLIENT.dialogueBusy ? '正在回应…' : '发送 · 1 经历',
    ) +
    '<span class="muted">' +
    esc(aiModelStatusText('dialogue')) +
    '</span></div>' +
    (proposal
      ? '<p class="npc-proposal">' +
        esc(name) +
        '提出了' +
        ({
          offer_training: '共同修炼',
          offer_outing: '一起外出',
          offer_party: '商量组队',
          discuss_route: '讨论未来去向',
        }[proposal.intent] || '一项建议') +
        '。</p>' +
        control(
          'data-npc-proposal="' + esc(n.id) + '"',
          proposal.intent === 'discuss_route' ? '前往路线建议' : '接受提议并按规则结算',
        )
      : '') +
    '</section>' +
    '<details class="npc-route-panel"><summary>人生路线建议</summary><p>关系达到 60 后，可以提出目的地建议。对方会依据人格、目标、重要关系和风险独立决定；接受后默认人生轨迹才会改变。</p><label for="npc-route-target">建议目的地</label><select id="npc-route-target">' +
    routeOptions +
    '</select><label for="npc-route-reason">理由</label><input id="npc-route-reason" maxlength="180" placeholder="例如：那里更适合你的修炼与职责"><button data-npc-route-proposal="' +
    esc(n.id) +
    '" ' +
    (busy || !available || n.favor < 60 || !routeOptions ? 'disabled' : '') +
    '>' +
    (AI_CLIENT.interventionBusy ? '正在考虑…' : '提出建议 · 1 经历') +
    '</button></details>' +
    (n.id === 'xiaowu'
      ? '<details><summary>小舞的毕业客居约定</summary><p>11 岁、关系 ≥70、玩家有七宝琉璃宗背景时，可邀请她毕业后到宗门客居；毕业时关系仍需 ≥60。</p>' +
        control(
          'data-npc-route="promise"',
          '约定毕业后宗门客居',
          npcAge(n) !== 11 ||
            n.favor < 70 ||
            sectAffiliation() === 'none' ||
            n.storyFlags.routePromised,
        ) +
        control(
          'data-npc-route="release"',
          '取消客居约定',
          !n.storyFlags.routePromised || n.storyFlags.graduated,
        ) +
        '</details>'
      : '') +
    '<details><summary>人物书与共同记忆</summary><p><b>说话：</b>' +
    esc((profile.speakingStyle || []).join('；')) +
    '</p><p><b>行为规则：</b>' +
    esc((profile.behavioralRules || []).join('；')) +
    '</p><p><b>社交取向：</b>' +
    esc(profile.socialMindset || '') +
    '</p><p><b>关系决策权重（不是好感）：</b>' +
    (priorities || '暂无') +
    '</p><p><b>共同记忆：</b></p>' +
    (memories.length
      ? memories.map((text) => '<p>' + esc(text) + '</p>').join('')
      : '<p class="muted">暂无共同记忆。</p>') +
    '<p class="muted">秘密只供模型内部决策；人物未在剧情中主动公开前，不会显示在这里。</p></details></article>'
  );
}

function socialHTML() {
  ensureContacts();
  const valid = s.selectedNPCId && s.npcs[s.selectedNPCId];
  if (!valid) {
    const nearby = CHARACTER_LIST.map((character) => s.npcs[character.id]).find(npcAvailable);
    s.selectedNPCId = nearby?.id || 'xiaowu';
  }
  const selected = s.npcs[s.selectedNPCId];
  return (
    '<div class="section-heading"><div><span class="eyebrow">PEOPLE & COMPANIONS</span><h2>人物与同行</h2></div><button data-screen="ai">模型连接 ↗</button></div><p class="intro">26 位重要人物共用人物书、阶段覆盖、世界时间轴和自主行动规则。人物性格保持连续；没有显著干预时倾向默认轨迹，关系和事件足以改变人生时会产生分支。</p>' +
    '<div class="npc-social-layout">' +
    npcRosterHTML() +
    '<div class="npc-social-main">' +
    npcConversationHTML(selected) +
    partyHTML() +
    servicesHTML() +
    stageTableHTML() +
    '</div></div>'
  );
}

function npcModal(id) {
  if (!s.npcs[id]) return;
  s.selectedNPCId = id;
  screen = 'social';
  render();
}
