function worldNPCSummaryHTML() {
  const list = CHARACTER_LIST.map((character) => s.npcs[character.id]).filter(Boolean);
  list.sort((a, b) => {
    const aActive = a.active === false ? 1 : 0;
    const bActive = b.active === false ? 1 : 0;
    return (
      aActive - bActive ||
      npcAge(a) - npcAge(b) ||
      npcDisplayName(a).localeCompare(npcDisplayName(b))
    );
  });
  return (
    '<div class="world-npc-grid">' +
    list
      .map(
        (n) =>
          '<button class="world-npc-card ' +
          (s.selectedNPCId === n.id ? 'selected' : '') +
          '" data-world-npc="' +
          esc(n.id) +
          '"><b>' +
          esc(npcDisplayName(n)) +
          '</b><span>' +
          npcAge(n) +
          ' 岁 · ' +
          n.level +
          ' 级</span><small>' +
          esc(n.active === false ? '当前未活跃' : npcLocationText(n)) +
          '</small><small>' +
          esc(n.lastAction) +
          '</small></button>',
      )
      .join('') +
    '</div>'
  );
}

function worldTimelineHTML(n) {
  const character = npcDefinition(n);
  const profile = npcProfile(n);
  const done = new Set(n.completedEvents || []);
  const milestones = (character.milestones || [])
    .map(
      (event) =>
        '<article class="academy-current"><span class="eyebrow">' +
        event.age +
        ' 岁 · ' +
        (done.has(event.id) ? '已发生' : npcAge(n) >= event.age ? '已偏离或待结算' : '尚未到期') +
        '</span><h3>' +
        esc(event.text || event.id) +
        '</h3><p>' +
        (event.location
          ? '默认地点：' +
            esc(LOCS.find((place) => place.id === event.location)?.name || event.location) +
            '。'
          : '') +
        (event.travel ? '该节点通常包含一次离屏旅行。' : '') +
        '</p></article>',
    )
    .join('');
  const baseline = (character.baselineTimeline || [])
    .map((item) => '<li>' + esc(item) + '</li>')
    .join('');
  return (
    '<section class="academy-current"><div class="section-heading"><div><span class="eyebrow">' +
    esc(n.spirit) +
    ' · ' +
    esc(n.type) +
    '系</span><h2>' +
    esc(npcDisplayName(n)) +
    ' · ' +
    npcAge(n) +
    ' 岁 · ' +
    n.level +
    ' 级</h2></div><button data-select-npc="' +
    esc(n.id) +
    '">关系与交流 ↗</button></div><p><b>' +
    esc(profile.identity) +
    '</b><br>所在：' +
    esc(npcLocationText(n)) +
    '<br>目标：' +
    esc(profile.goals?.[0] || n.goal) +
    '<br>近况：' +
    esc(n.lastAction) +
    '<br>精力：' +
    n.energy +
    '/100 · 魂环 ' +
    n.rings.length +
    ' 枚 · 成长修为 ' +
    Math.round(n.exp) +
    '/' +
    npcTrainingNeed(n) +
    '</p><p><b>当前路线：</b>' +
    esc(n.route === 'player_intervention' ? '受玩家建议影响的新路线' : n.route) +
    '</p><p class="muted">' +
    esc(character.timelineRule) +
    '</p><details><summary>模型可参考的默认人生摘要</summary><ol>' +
    baseline +
    '</ol></details></section><div class="timeline-grid">' +
    (milestones || '<p class="muted">该人物目前没有预设里程碑，会继续依据人格与日程成长。</p>') +
    '</div>'
  );
}

function worldHTML() {
  initNPCs();
  if (!s.selectedNPCId || !s.npcs[s.selectedNPCId]) s.selectedNPCId = 'xiaowu';
  const n = s.npcs[s.selectedNPCId];
  return (
    '<div class="section-heading"><div><span class="eyebrow">A LIVING WORLD</span><h2>世界时间轴</h2></div><strong>' +
    esc(worldDate()) +
    '</strong></div><p class="intro">每次经历推进半个月，每年 24 次。26 位重要人物会在玩家修炼、研学、旅行或炼化时继续成长、处理关系与推进各自节点；奇遇和战斗回合不额外推进时间，关闭页面后不按现实时间补算。</p>' +
    worldNPCSummaryHTML() +
    worldTimelineHTML(n) +
    '<h3>世界纪事</h3><div class="chronicle">' +
    (s.world.events.length
      ? s.world.events
          .map(
            (event) =>
              '<article class="world-entry"><small>' +
              esc(event.date) +
              '</small><p>' +
              esc(event.text) +
              '</p></article>',
          )
          .join('')
      : '<p class="muted">下一次经历开始时，所有重要人物的日程都会继续推进。</p>') +
    '</div>'
  );
}
