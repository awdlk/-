// 页面入口：通用渲染、用户事件、计时与 localStorage 保存。
// 具体面板位于 views-*.js；不要直接在生成的 standalone.html 内长期维护代码。

const $ = (id) => document.getElementById(id);
let toastTimer,
  nextEventAt = Date.now() + rand(EVENT_SETTINGS.idleMinMs, EVENT_SETTINGS.idleMaxMs);
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );

function notify() {
  if (!message) return;
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 4500);
  message = '';
}

function save() {
  if (!s) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    $('save-status').textContent = '新版进度已保存在本机';
  } catch {
    $('save-status').textContent = '无法自动存档，请保持页面打开';
  }
}

function ringColor(y) {
  return y >= 100000 ? 'red' : y >= 10000 ? 'black' : y >= 1000 ? 'purple' : 'yellow';
}

function bar(id, v, m) {
  $(id + '-value').textContent = v + ' / ' + m;
  $(id + '-bar').style.width = Math.max(0, Math.min(100, (v / m) * 100)) + '%';
}

function actionButton(id, label, desc, icon, disabled = false) {
  return (
    '<button class="action" data-action="' +
    id +
    '" ' +
    (disabled ? 'disabled' : '') +
    '><span class="action-icon">' +
    icon +
    '</span><span><b>' +
    label +
    '</b><small>' +
    desc +
    '</small></span><span class="arrow">↗</span></button>'
  );
}

function entryHTML(e) {
  return (
    '<div class="entry ' +
    esc(e.type || 'story') +
    '"><span>' +
    e.age +
    ' 岁<br>经历 ' +
    e.step +
    '</span><p>' +
    esc(e.text) +
    '</p></div>'
  );
}

function awakeningModes() {
  const bm = $('background-mode').value;
  for (const mode of ['random', 'select', 'custom']) {
    $('background-' + mode + '-panel').hidden = bm !== mode;
    for (const field of $('background-' + mode + '-panel').querySelectorAll(
      'input,select,textarea,button',
    ))
      field.disabled = bm !== mode;
  }
  let sm = $('soul-mode').value,
    tm = $('talent-mode').value;
  for (let m of ['random', 'select', 'custom']) {
    $('soul-' + m + '-panel').hidden = sm !== m;
    for (const field of $('soul-' + m + '-panel').querySelectorAll('input,select,button'))
      field.disabled = sm !== m;
  }
  for (let m of ['random', 'select', 'custom']) {
    $('talent-' + m + '-panel').hidden = tm !== m;
    for (const field of $('talent-' + m + '-panel').querySelectorAll('input,select,button'))
      field.disabled = tm !== m;
  }
  renderSpiritChoices();
}

function setDraftSoul(d) {
  rolled = d;
  rolled.talent = null;
  showRoll();
}

function objective() {
  if (soul().name === '七宝琉璃塔' && s.level === 79)
    return '七宝琉璃塔已达 79 级上限；炼化绮罗郁金香可进化为九宝琉璃塔。';
  if (s.absorption) return '正在炼化，可暂停或等待完成；每一步计 1 次经历。';
  if (s.pendingRing) return '猎魂成功，魂环正在等待吸收。打开武魂与魂环开始炼化。';
  if (s.ended) return '已完成结局，仍可继续在各地生活与斗魂。';
  if (s.event) return '有新的奇遇等待回应；处理后继续当前计划。';
  if (s.training)
    return s.training.kind === 'study'
      ? '正在当地研学，可以随时结束计划。'
      : '正在闭关；遇到奇遇暂缓，处理后继续。';
  if (s.level === 99 && !gate())
    return s.location === 'wuhun'
      ? '前往巅峰试炼，完成你的封号之路。'
      : '抵达武魂城，参加最终的巅峰试炼。';
  if (gate())
    return huntAllowed()
      ? '准备第 ' + (s.rings.length + 1) + ' 魂环：选择魂兽、年限与将要学习的技能。'
      : '当前地区无法猎取所需魂环，请在行程中查看合适的猎魂地点。';
  if (s.location === 'village')
    return s.total < 3
      ? '先熟悉村中的生活，完成 3 次经历后可随长辈前往诺丁城。'
      : '可以随长辈前往诺丁城，进入学院并接触猎魂训练。';
  return (
    '在' + loc().name + '成长。下一次魂力瓶颈：' + (Math.floor(s.level / 10) + 1) * 10 + ' 级。'
  );
}

function renderEvent() {
  let target = $('encounter');
  if (!s.event) {
    target.hidden = true;
    target.innerHTML = '';
    return;
  }
  let e = EVENTS.find((x) => x.id === s.event.id),
    r = EVENT_RARITIES[e.rarity];
  target.hidden = false;
  let cannotPay = ['buyherb', 'manual'].includes(e.effect) && s.gold < e.amount;
  target.innerHTML =
    '<div class="event-head"><span class="eyebrow" style="color:' +
    r.color +
    '">' +
    r.name +
    '奇遇' +
    (s.event.guaranteed ? ' · 十次保底' : '') +
    (e.negative ? ' · 负面事件' : '') +
    ' · ' +
    esc(s.event.region) +
    '</span><span class="muted">不计年度经历</span></div><h2>' +
    e.name +
    '</h2><p>' +
    e.text +
    '</p><div class="event-choices"><button class="event-choice ' +
    (e.negative ? '' : 'primary') +
    '" data-event="yes" ' +
    (cannotPay ? 'disabled' : '') +
    '><b>' +
    e.yes +
    '</b><small>' +
    eventPreview(e, true) +
    (cannotPay ? ' 金币不足。' : '') +
    '</small></button><button class="event-choice" data-event="no"><b>' +
    e.no +
    '</b><small>' +
    eventPreview(e, false) +
    '</small></button></div>';
  target.style.borderColor = r.color;
}

function render() {
  document.body.classList.toggle('in-battle', !!(s && s.battle));
  $('setup').hidden = !!s;
  $('game').hidden = !s;
  if (!s) {
    showRoll();
    notify();
    return;
  }
  $('player-name').textContent = s.name;
  $('player-class').textContent = title() + ' · ' + soul().type + '系';
  $('spirit-name').textContent = soul().name;
  $('spirit-mark').textContent = soul().mark;
  $('level').textContent = String(s.level).padStart(2, '0');
  $('day').textContent = worldDate() + ' · ' + s.yearStep + '/' + yearNeed() + ' 经历';
  $('age').textContent = s.age + ' 岁';
  $('gold').textContent = s.gold;
  $('herbs').textContent = s.herbs;
  $('talent').textContent = '先天魂力 ' + s.talent + ' 级 · ' + GRADES[soul().grade].name + '武魂';
  bar('hp', s.hp, hpMax());
  bar('mp', s.mp, mpMax());
  bar('xp', s.exp, xpNeed());
  $('xp-label').textContent =
    !gate() && s.level === 99
      ? '修为已达巅峰'
      : gate()
        ? '等待魂环 · 修为 ' + s.exp + ' / ' + xpNeed()
        : '修为 ' + s.exp + ' / ' + xpNeed();
  $('rings-mini').innerHTML = Array.from(
    {
      length: 9,
    },
    (_, i) =>
      '<span class="ring ' +
      (s.rings[i] ? ringColor(s.rings[i].years) : 'empty') +
      '" title="' +
      (s.rings[i]
        ? s.rings[i].years + ' 年 · ' + esc(ringSkill(s.rings[i], i).skill)
        : '尚未获得') +
      '">' +
      (i + 1) +
      '</span>',
  ).join('');
  $('statuses').innerHTML = s.effects.length
    ? s.effects
        .map(
          (e) =>
            '<span class="status-chip ' +
            EFFECTS[e.id].kind +
            '" title="' +
            EFFECTS[e.id].desc +
            '">' +
            EFFECTS[e.id].name +
            ' · ' +
            e.left +
            ' 次经历</span>',
        )
        .join('')
    : '<span class="muted">状态良好</span>';
  $('chapter-tag').textContent = '所在区域 / ' + loc().region;
  $('chapter-title').textContent = s.ended ? '传说仍在继续' : loc().name;
  $('chapter-copy').textContent = loc().desc;
  $('chapter-track').innerHTML = LOCS.map(
    (l) =>
      '<span class="' + (l.id === s.location ? 'reached' : '') + '" title="' + l.name + '"></span>',
  ).join('');
  $('objective').textContent = objective();
  $('year-bar').style.width = (s.yearStep / yearNeed()) * 100 + '%';
  $('year-note').textContent =
    '每年固定 24 次经历（每次半个月）· 天赋系数 ×' +
    talentCoef().toFixed(2) +
    ' · 奇遇不计入年度经历';
  $('wins').textContent = s.wins + ' 胜 / 切磋 ' + s.spars + ' 胜';
  $('honor').textContent = s.ended
    ? '大陆传说'
    : s.champion
      ? '大赛冠军'
      : s.age < 12
        ? '初学魂师'
        : '行路之人';
  $('shop').disabled = !!s.battle || !!s.event || !!s.training || !!s.absorption;
  for (const b of document.querySelectorAll('[data-screen]')) {
    let on = b.dataset.screen === screen;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  }
  renderEvent();
  renderTraining();
  renderStats();
  renderHUD();
  $('pity-note').textContent =
    '已触发 ' +
    (s.encounterCount || 0) +
    ' 次奇遇 · 再触发 ' +
    (10 - ((s.encounterCount || 0) % 10)) +
    ' 次，必遇传说或神话奇遇';
  let content = '';
  let busy = !freeAction();
  if (s.battle) content = battleHTML();
  else if (screen === 'journey') {
    content =
      '<div class="section-heading"><div><span class="eyebrow">LIFE IN ' +
      (s.location === 'village' ? 'THE VILLAGE' : 'DOULUO') +
      '</span><h2>在' +
      loc().name +
      '的日子</h2></div><span class="muted">每次主要行动计 1 次经历</span></div><div class="actions">' +
      actionButton(
        'training',
        '安排闭关',
        '1 / 10 / 20 / 24 次经历 · 自动休整',
        '◈',
        busy || gate() || s.level >= soulLevelCap(),
      ) +
      actionButton('rest', '休整调息', '回满精力 · 恢复 50% 生命', '☾', busy) +
      actionButton(
        'study',
        '当地研学',
        '每次学识 +' + studyReward().knowledge + ' · 修为 +' + studyReward().xp,
        '▤',
        busy,
      ) +
      actionButton(
        'spar',
        s.location === 'village' ? '村中切磋' : '友好切磋',
        '基础实战练习 · 落败不会重伤',
        '⚔',
        busy,
      ) +
      (loc().arena
        ? actionButton(
            'arena',
            '大斗魂场',
            '正式斗魂 · 需 12 岁、20 级',
            '♜',
            busy || s.age < 12 || s.level < 20,
          )
        : '') +
      (loc().arena
        ? actionButton(
            'team-battle',
            '组队斗魂',
            '敌方三人独立行动 · 可选择同级 / +5 / +10 级',
            '⚔',
            busy || s.age < 12 || s.level < 20 || !partyMembers().length,
          )
        : '') +
      actionButton(
        'explore',
        s.location === 'village' ? '村边走走' : '区域游历',
        '范围：' + loc().region,
        '⌁',
        busy,
      ) +
      actionButton(
        'hunt',
        '猎魂准备',
        gate()
          ? huntAllowed()
            ? '选择魂兽与新魂技'
            : '需前往更合适的猎魂地点'
          : '魂力达到十级瓶颈时可猎魂',
        '◎',
        busy || !huntAllowed(),
      ) +
      actionButton('travel', '安排下一段行程', '按年龄与实力解锁地点', '↗', busy) +
      actionButton(
        'heal',
        '请医者疗伤',
        '18 金币 · 清除负面状态并回满生命',
        '✚',
        busy || s.gold < 18,
      ) +
      actionButton(
        'medicine',
        '服用药草',
        '固定恢复 ' + herbHealing() + ' 生命 · 不计经历',
        '✧',
        busy || s.herbs < 1 || s.hp >= hpMax(),
      ) +
      (s.location === 'tiandou' && !s.champion
        ? actionButton(
            'tournament',
            '魂师大赛',
            '40 级开放 · 强敌考验技能搭配',
            '♜',
            busy || s.level < 40,
          )
        : '') +
      (s.location === 'wuhun' && s.level === 99 && s.rings.length === 9 && !s.ended
        ? actionButton('final', '巅峰试炼', '九环封号的最终考验', '✦', busy)
        : '') +
      '</div><p class="ambient-note">✧ 奇遇会在行动后，或页面可见时停留 60–100 秒后出现。战斗与弹窗期间暂缓，不会离线推进。</p><div class="recent"><div class="section-heading"><h3>身边发生的事</h3><button class="text-button" data-screen="journal">完整纪事 ↗</button></div>' +
      s.log.slice(0, 5).map(entryHTML).join('') +
      '</div>';
  } else if (screen === 'rings') {
    content =
      '<div class="section-heading"><div><span class="eyebrow">SOUL SKILL COLLECTION</span><h2>武魂与独立魂技</h2></div><span class="muted">' +
      s.rings.length +
      ' / ' +
      (soul().name === '七宝琉璃塔' ? 7 : 9) +
      ' 枚魂环</span></div><p class="intro">每枚魂环提供一个独立技能。七宝与九宝琉璃塔按环位获得固定辅助魂技，魂环年限降低消耗；其他武魂在吸收成功时生成魂技，年限决定效果预算；同系直接伤害额外提高 8%。技能定型后不会重抽，模型不可用则采用本地方案。同类持续状态刷新时间，不叠加层数。</p><div class="skill-grid">' +
      Array.from(
        {
          length: soul().name === '七宝琉璃塔' ? 7 : 9,
        },
        (_, i) => {
          let r = s.rings[i],
            k = r ? ringSkill(r, i) : null;
          return (
            '<article class="skill-card ' +
            (!r ? 'locked' : '') +
            '"><div class="skill-title"><span class="ring large ' +
            (r ? ringColor(r.years) : 'empty') +
            '">' +
            (i + 1) +
            '</span><div><h3>' +
            (k ? esc(k.skill) : '第 ' + (i + 1) + ' 魂技') +
            '</h3><small>' +
            (r
              ? r.years.toLocaleString() + ' 年 · ' + esc(k.name)
              : (i + 1) * 10 + ' 级获取对应魂环') +
            '</small></div></div><p>' +
            (k ? esc(k.desc) : '成功吸收后，按照武魂、魂兽特征和年限预算生成并保存魂技。') +
            '</p>' +
            (k
              ? '<div class="skill-meta">年限效果 / 预算 ×' +
                k.ageCoeff.toFixed(2) +
                ' · 环位 ×' +
                k.slotCoeff.toFixed(2) +
                '<br>精力 ' +
                k.cost +
                ' · 冷却 ' +
                k.cd +
                ' 回合 · ' +
                k.family +
                '系</div>'
              : '') +
            '</article>'
          );
        },
      ).join('') +
      '</div>';
  } else if (screen === 'bones') content = bonesHTML();
  else if (screen === 'academy') content = academyHTML();
  else if (screen === 'herbs') content = herbsHTML();
  else if (screen === 'social') content = socialHTML();
  else if (screen === 'world') content = worldHTML();
  else if (screen === 'ai') content = aiHTML();
  else if (screen === 'market') content = marketHTML();
  else if (screen === 'map') content = mapHTML();
  else
    content =
      '<div class="section-heading"><div><span class="eyebrow">CHRONICLE</span><h2>成长纪事</h2></div><span class="muted">保留最近 150 条</span></div><div class="chronicle">' +
      s.log.map(entryHTML).join('') +
      '</div>';
  $('main-content').innerHTML =
    (s.battle
      ? ''
      : absorptionCard() + (screen === 'rings' || screen === 'journey' ? pendingRingHTML() : '')) +
    content;
  save();
  notify();
}
const percent = (n) => (n * 100).toFixed(1) + '%';

function bonePassive(b) {
  let slot = BONE_SLOTS.find((x) => x.id === b.slot),
    value = slot.base * bonePower(b);
  let names = {
    atk: '攻击',
    def: '防御',
    speed: '速度',
    hp: '最大生命',
    mp: '最大精力',
  };
  return (
    names[slot.stat] +
    ' +' +
    (slot.stat === 'mp' ? Math.round(value) : percent(value)) +
    (slot.id === 'head' ? ' · 看破率 +' + percent(0.04 * bonePower(b)) : '')
  );
}

function modal(title, body) {
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = body;
  $('modal').showModal();
}

function renderTraining() {
  const box = $('training-status');
  box.hidden = !s.training;
  if (!s.training) return;
  let t = s.training;
  box.innerHTML =
    '<div><h3>' +
    (t.kind === 'study' ? '当地研学' : '闭关修炼') +
    ' · ' +
    (s.event ? '等待回应奇遇' : t.running ? '进行中' : '已暂停') +
    '</h3><p>已完成 ' +
    (t.planned - t.remaining) +
    ' / ' +
    t.planned +
    ' 次经历；修炼 ' +
    t.trained +
    '、休整 ' +
    t.rested +
    '、研学 ' +
    t.studied +
    '。</p></div><div><button id="toggle-training">' +
    (t.running ? '暂停计划' : '继续计划') +
    '</button><button id="cancel-training">结束计划</button></div>';
}

function trainingModal(kind = 'train') {
  if (s.training || s.battle || s.event || s.absorption) return;
  modal(
    kind === 'study' ? '安排当地研学' : '安排闭关修炼',
    '<p class="intro">' +
      (kind === 'study'
        ? '每次预计获得 ' +
          studyReward().knowledge +
          ' 学识、' +
          studyReward().xp +
          ' 修为、' +
          studyReward().gold +
          ' 金币。学识增长后，后续收益也会提高；计划完成后获得凝神。'
        : '修炼期间精力不足会自动休整，休整也占一次经历。到达魂环瓶颈会提前结束。') +
      '遇到奇遇时暂停，处理后自动继续。切到后台或打开弹窗会暂缓。</p><label class="field-label" for="training-length">计划消耗的经历次数</label><select id="training-length"><option value="1">1 次</option><option value="10" selected>10 次</option><option value="20">20 次</option><option value="24">24 次（一年）</option><option value="' +
      (yearNeed() - s.yearStep) +
      '">直到下一岁 · ' +
      (yearNeed() - s.yearStep) +
      ' 次</option></select><button class="primary full" data-start-training="' +
      kind +
      '" style="margin-top:18px">开始' +
      (kind === 'study' ? '研学' : '闭关') +
      '</button>',
  );
}

function guide() {
  modal(
    '魂师手札 · 游玩说明',
    '<div class="guide-copy"><h3>天赋与日历</h3><p>每年固定 24 次经历，每次约半个月。基础修炼与研学收益提高约 15%。6 级先天魂力的基础天赋为 ×1.00，11–19 已取消；六翼天使随机为先天 20 级。低天赋修炼较慢、炼化时间更长，成功率更低。奇遇不计经历，炼化时不会触发奇遇。</p><h3>小舞与世界</h3><p>当前仅实现小舞这一位重要人物。她会在玩家行动后自行上课、修炼、休息，长大后毕业、旅行、改变所在学院。唐三只作为外部关系记录。到「世界时间轴」查看行踪；同一地区才能交谈、共同修炼或邀请。关系与默契通过共同经历积累。11 岁时具备宗门背景并与她关系达到 70，可约定另一条毕业路线。</p><h3>聊天与模型</h3><p>聊天只负责角色回应和提出意图，接受提议后再由游戏执行行动。API Key 留在源码目录的 .env 中填写；启动本地 Node 后端后访问本地页面。离线文件仍可游玩。新魂环、魂骨在吸收成功后生成一次魂技，校验预算并存档，不会在每场战斗重新生成。</p><h3>琉璃塔与队伍</h3><p>七宝、九宝没有直接攻击，按环位获得固定辅助魂技。七宝最多 79 级、七环，绮罗郁金香可使其进化为九宝。七宝最多辅助 3 个目标，九宝可覆盖全队。玩家最多带 3 位同行，队员独立攻击、消耗精力、承受伤害。防御系前排选择保护可拦截后排攻击；束缚保护者后拦截失效。固定小队需要 1–3 位关系 ≥60、默契 ≥20 的人物伙伴；队友也有自己的日程，不会随玩家瞬移。</p><h3>援助与战斗</h3><p>没有朋友也能通过临时猎魂队、付费雇佣、学院和宗门援助继续游戏。无名援助作为一次性合约，不进入人物关系库；取消未出发的预约会退费。临时队不预收费，魂环归玩家、魂骨归协作队伍，不提供吸收护法。学识在战斗外增长，影响看破和暴击；同级看破获得持续 2–3 回合、独立 50% 概率闪避，魂力差会改变概率。</p><h3>资源与奇遇</h3><p>修炼和研学支持 1 / 10 / 20 / 24 次，精力不足自动休整。魂环、魂骨、仙草需要炼化；草药恢复固定 60 生命。泰坦巨猿族群以万年起步，二明为十万年，低环位不能猎取。商城可买卖，天斗与武魂城有拍卖。奇遇分普通、稀有、史诗、传说、神话，第 10 次必为传说或神话。</p></div>',
  );
}

document.addEventListener('change', (e) => {
  if (e.target.id === 'soul-category') {
    renderSpiritChoices();
    return;
  }
  if (e.target.id === 'background-mode') {
    rolledBackground = null;
    awakeningModes();
    showRoll();
  } else if (e.target.id === 'chosen-background' || e.target.id.startsWith('custom-background-')) {
    rolledBackground = null;
    showRoll();
  } else if (e.target.id === 'soul-mode') {
    rolled = null;
    awakeningModes();
    showRoll();
  } else if (e.target.id === 'talent-mode') {
    if (rolled) rolled.talent = null;
    awakeningModes();
    showRoll();
  }
});
$('soul-search').addEventListener('input', renderSpiritChoices);
document.addEventListener('click', (e) => {
  let b = e.target.closest('button');
  if (!b || b.disabled) return;
  let d = b.dataset;
  if (b.id === 'confirm-background') {
    rolledBackground = $('chosen-background').value;
    showRoll();
    return;
  }
  if (b.id === 'confirm-custom-background') {
    const mods = {};
    for (const key of Object.keys(BACKGROUND_MODS))
      mods[key] = Number($('custom-background-' + key).value) / 100;
    const bg = customBackground(
      $('custom-background-name').value,
      $('custom-background-desc').value,
      Number($('custom-background-gold').value),
      Number($('custom-background-knowledge').value),
      mods,
      $('custom-background-affiliation').value,
    );
    if (!bg) {
      message = '请填写背景名称，并检查金币、学识及属性修正的范围。';
      notify();
      return;
    }
    rolledBackground = bg;
    showRoll();
    return;
  }
  if (b.id === 'background-roll') {
    rolledBackground = rollBackground();
    showRoll();
    return;
  }
  if (b.id === 'soul-roll') {
    setDraftSoul(rollSoul());
    return;
  }
  if (b.id === 'confirm-soul' || b.id === 'confirm-custom-soul') {
    let mode = $('soul-mode').value;
    if (mode === 'select') {
      const value = $('chosen-soul').value;
      let id = Number(value);
      if (value !== '' && Number.isInteger(id) && SPIRITS[id])
        setDraftSoul({
          spirit: id,
          customSoul: null,
          talent: null,
        });
    } else if (mode === 'custom') {
      let sp = customSoul(
        $('custom-soul-name').value,
        Number($('custom-grade').value),
        $('custom-type').value,
      );
      if (!sp) {
        message = '请填写 1–16 字的武魂名称，并选择品质与系别。';
        notify();
        return;
      }
      setDraftSoul({
        spirit: -1,
        customSoul: sp,
        talent: null,
      });
    }
    return;
  }
  if (b.id === 'talent-roll') {
    if (!draftSoul()) return;
    rolled.talent = rollTalent();
    showRoll();
    return;
  }
  if (b.id === 'confirm-talent' || b.id === 'confirm-custom-talent') {
    if (!draftSoul()) return;
    let mode = $('talent-mode').value,
      value = Number($(mode === 'custom' ? 'custom-talent' : 'chosen-talent').value);
    if (!validInnate(value)) {
      message = '先天魂力只接受 1–10 或 20–99 的整数；11–19 已取消。';
      notify();
      return;
    }
    rolled.talent = value;
    showRoll();
    return;
  }
  if (b.id === 'help') {
    guide();
    return;
  }
  if (b.id === 'modal-close') {
    $('modal').close();
    return;
  }
  if (d.closeModal) {
    $('modal').close();
    return;
  }
  if (d.screen) {
    screen = d.screen;
    render();
    return;
  }
  if (!s) return;
  if (d.selectNpc) {
    if (s.npcs[d.selectNpc]) {
      s.selectedNPCId = d.selectNpc;
      screen = 'social';
    }
    render();
    return;
  }
  if (d.worldNpc) {
    if (s.npcs[d.worldNpc]) s.selectedNPCId = d.worldNpc;
    screen = 'world';
    render();
    return;
  }
  if (d.mapTown) {
    if (worldMapTown(d.mapTown)) s.mapFocus = d.mapTown;
    screen = 'map';
    render();
    return;
  }
  if (d.npcTalk) {
    talkToNPC(d.npcTalk, $('npc-chat-input').value).catch(() => {
      AI_CLIENT.dialogueBusy = false;
      message = '交谈暂时未完成，请再试一次。';
      render();
    });
    return;
  }
  if (d.npcRouteProposal) {
    proposeNPCRoute(
      d.npcRouteProposal,
      $('npc-route-target').value,
      $('npc-route-reason').value,
    ).catch(() => {
      AI_CLIENT.interventionBusy = false;
      message = '路线建议暂时未完成，请再试一次。';
      render();
    });
    return;
  }
  if (d.npcProposal) {
    acceptNPCProposal(d.npcProposal);
    render();
    return;
  }
  if (d.npcRoute) {
    if (d.npcRoute === 'promise') proposeXiaoWuRoute();
    else releaseXiaoWuPromise();
    render();
    return;
  }
  if (d.service) {
    reserveService(d.service, d.serviceType);
    render();
    return;
  }
  if (d.aiCheck) {
    checkAIConnection().then(() => render());
    return;
  }
  if (d.exportSave) {
    exportCharacter();
    return;
  }
  if (d.importSave) {
    previewCharacterImport($('import-save').files?.[0]);
    return;
  }
  if (d.confirmImport) {
    confirmCharacterImport();
    return;
  }
  if (
    (AI_CLIENT.dialogueBusy || AI_CLIENT.interventionBusy) &&
    b.id !== 'reset' &&
    b.id !== 'confirm-reset'
  )
    return;
  if (d.marketBuy) {
    buyMarketItem(d.marketBuy, Number(d.quantity || 1));
    render();
    return;
  }
  if (d.marketSell) {
    sellMarketItem(d.marketSell, d.itemId, Number(d.quantity || 1));
    render();
    return;
  }
  if (d.auction) {
    auctionAction(d.lot, d.auction);
    render();
    return;
  }
  if (d.enemyTarget) {
    if (s.battle) selectEnemy(s.battle, d.enemyTarget);
    render();
    return;
  }
  if (d.teamBattle) {
    if (startBattle('team', 'snake', Number(d.tier))) $('modal').close();
    render();
    return;
  }
  if (d.joint) {
    jointAction(d.npc, d.joint);
    $('modal').close();
    render();
    return;
  }
  if (d.temporaryParty) {
    temporaryParty();
    $('modal').close();
    render();
    return;
  }
  if (d.formSquad) {
    formSquad($('squad-name').value);
    render();
    return;
  }
  if (d.gatherSquad) {
    gatherSquad();
    render();
    return;
  }
  if (d.disbandSquad === 'ask') {
    modal(
      '解散固定小队？',
      '<p>小队经验与声望将清除，成员个人关系和默契保留。</p><button data-disband-squad="confirm">确认解散</button>',
    );
    return;
  }
  if (d.disbandSquad === 'confirm') {
    disbandSquad();
    $('modal').close();
    render();
    return;
  }
  if (d.socialOffer) {
    respondSocialOffer(d.socialOffer === 'yes');
    render();
    return;
  }
  if (d.sectAction) {
    sectAction(d.sectAction, d.npc);
    render();
    return;
  }
  if (d.formationPosition) {
    combat('position', { targetId: d.formationTarget, position: d.formationPosition });
    render();
    return;
  }
  if (d.cancelSupport) {
    if (s.battle)
      s.battle.supportBuffs = (s.battle.supportBuffs || []).filter(
        (v) => v.targetId !== d.cancelSupport,
      );
    render();
    return;
  }
  if (d.npcDetails) {
    npcModal(d.npcDetails);
    return;
  }
  if (d.dismissMember) {
    dismissParty(d.dismissMember);
    render();
    return;
  }
  if (d.partyPosition || d.partyStrategy) {
    setPartyPlan(
      d.npc,
      d.partyPosition ? 'position' : 'strategy',
      d.partyPosition || d.partyStrategy,
    );
    render();
    return;
  }
  if (d.supportTarget) {
    const allowed =
      d.supportTarget === 'all'
        ? soul().name === '九宝琉璃塔'
        : d.supportTarget === 'player'
          ? s.hp > 0
          : battleAllies().some((a) => a.id === d.supportTarget && a.hp > 0);
    if (s.battle && allowed) s.battle.supportTarget = d.supportTarget;
    render();
    return;
  }
  if (d.companionStrategy) {
    const ally = battleAllies().find((a) => a.id === d.ally) || (d.ally ? null : battleAllies()[0]);
    if (ally && ally.hp > 0 && ['balanced', 'attack', 'protect'].includes(d.companionStrategy))
      ally.strategy = d.companionStrategy;
    render();
    return;
  }
  if (b.id === 'toggle-absorption' && s.absorption) {
    s.absorption.running = !s.absorption.running;
    render();
    return;
  }
  if (b.id === 'cancel-absorption') {
    cancelAbsorption();
    render();
    return;
  }
  if (d.discardRing === 'ask' && s.pendingRing) {
    const beast = BEASTS.find((entry) => entry.id === s.pendingRing.beastId);
    modal(
      '放弃这枚魂环？',
      '<p>这枚 ' +
        s.pendingRing.years +
        ' 年' +
        esc(beast?.name || '魂兽') +
        '魂环会立即消散，无法找回。</p><div class="inline-buttons"><button data-discard-ring="confirm">确认放弃</button><button data-close-modal="true">保留魂环</button></div>',
    );
    return;
  }
  if (d.discardRing === 'confirm') {
    discardPendingRing();
    $('modal').close();
    render();
    return;
  }
  if (d.absorbKind) {
    startAbsorption(d.absorbKind, d.absorbKey);
    render();
    return;
  }
  if (d.buyPlant) {
    buyPlant(d.buyPlant);
    render();
    return;
  }
  if (b.id === 'collect-plants') {
    collectPlants();
    render();
    return;
  }
  if (d.social) {
    if (d.social === 'chat') {
      npcModal(d.npc);
      return;
    }
    if (d.social === 'help') jointAction(d.npc, 'help');
    else socialAction(d.npc, d.social);
    render();
    return;
  }
  if (d.invite) {
    invite(d.npc, d.invite);
    render();
    return;
  }
  if (b.id === 'dismiss-party') {
    dismissParty();
    render();
    return;
  }
  if (d.academyAction) {
    academyAction(d.academyAction);
    render();
    return;
  }
  if (b.id === 'academy-hunt') {
    academyHunt();
    render();
    return;
  }
  if (b.id === 'toggle-training' && s.training) {
    s.training.running = !s.training.running;
    render();
    return;
  }
  if (b.id === 'cancel-training' && s.training) {
    finishTraining('你主动结束了计划');
    render();
    return;
  }
  if (d.startTraining) {
    let length = Number($('training-length').value);
    if (startTraining(length, d.startTraining)) $('modal').close();
    render();
    return;
  }
  if (d.action) {
    let a = d.action;
    if (s.battle || s.event || s.training || s.absorption || AI_CLIENT.dialogueBusy) return;
    if (a === 'team-battle') {
      teamBattleModal();
      return;
    }
    if (a === 'hunt') {
      huntModal();
      return;
    }
    if (a === 'travel') {
      screen = 'map';
      render();
      return;
    }
    if (a === 'training' || a === 'study') {
      trainingModal(a === 'study' ? 'study' : 'train');
      return;
    }
    ({
      train,
      rest,
      explore,
      heal,
      medicine: useMedicine,
      spar: () => startBattle('spar'),
      arena: () => startBattle('arena'),
      tournament: () => startBattle('tournament'),
      final: () => startBattle('final'),
    })[a]?.();
  } else if (d.equipBone) equipBone(d.equipBone);
  else if (d.unbone) unequipBone(d.unbone);
  else if (d.boneSkill) combat('bone', d.boneSkill);
  else if (d.joinAcademy) joinAcademy(d.joinAcademy);
  else if (b.id === 'exchange-bone') exchangeBone($('academy-bone-slot').value);
  else if (d.combat) combat(d.combat);
  else if (d.skill !== undefined) combat('skill', Number(d.skill));
  else if (d.hunt) {
    if (startBattle('hunt', d.hunt, Number(d.tier))) $('modal').close();
  } else if (d.travel) {
    if (!s.training) {
      travel(d.travel);
      screen = 'journey';
    }
  } else if (d.event) {
    chooseEvent(d.event === 'yes');
    nextEventAt = Date.now() + rand(EVENT_SETTINGS.idleMinMs, EVENT_SETTINGS.idleMaxMs);
  } else if (b.id === 'shop') {
    screen = 'market';
    render();
    return;
  } else if (b.id === 'buy-herb') {
    buyHerb();
    $('modal').close();
  } else if (b.id === 'reset') {
    modal(
      '重新觉醒？',
      '<p class="intro">这会覆盖你当前角色的进度。确定要开始新人生吗？</p><button class="danger full" id="confirm-reset">清除当前进度，重新觉醒</button>',
    );
    return;
  } else if (b.id === 'confirm-reset') {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    s = null;
    rolled = null;
    rolledBackground = null;
    screen = 'journey';
    $('modal').close();
  }
  render();
});
$('character-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!draftSoul() || !validInnate(rolled.talent) || !draftBackground()) return;
  createState($('name-input').value, {
    ...rolled,
    background: rolledBackground,
  });
  screen = 'journey';
  nextEventAt = Date.now() + rand(EVENT_SETTINGS.idleMinMs, EVENT_SETTINGS.idleMaxMs);
  render();
});

function ambientTick(now = Date.now()) {
  if (document.hidden) {
    nextEventAt = now + rand(EVENT_SETTINGS.idleMinMs, EVENT_SETTINGS.idleMaxMs);
    return false;
  }
  if (!s || s.battle || s.event || s.absorption || AI_CLIENT.dialogueBusy || $('modal').open) {
    nextEventAt = now + rand(EVENT_SETTINGS.idleMinMs, EVENT_SETTINGS.idleMaxMs);
    return false;
  }
  if (now >= nextEventAt) {
    nextEventAt = now + rand(EVENT_SETTINGS.idleMinMs, EVENT_SETTINGS.idleMaxMs);
    if (triggerEvent('停留期间')) {
      render();
      return true;
    }
  }
  return false;
}
setInterval(() => ambientTick(), 1000);
setInterval(() => {
  if (!document.hidden && !$('modal').open && s) {
    if (s.absorption && absorptionStep()) render();
    else if (s.training && trainingStep()) render();
  }
}, 550);
document.addEventListener('visibilitychange', () => {
  nextEventAt = Date.now() + rand(EVENT_SETTINGS.idleMinMs, EVENT_SETTINGS.idleMaxMs);
});
try {
  let raw = localStorage.getItem(KEY);
  if (raw) {
    let candidate = JSON.parse(raw);
    if (validState(candidate)) {
      s = candidate;
      normalizeCurrentSave();
    } else message = '新版存档无法读取。原数据已保留，请重新觉醒。';
  }
} catch {
  message = '本机存档不可用，仍可在当前页面游玩。';
}
$('soul-category').innerHTML =
  '<option value="">全部分类</option>' +
  SPIRIT_CATEGORIES.map(
    (category) => '<option value="' + esc(category) + '">' + esc(category) + '</option>',
  ).join('');
$('chosen-talent').innerHTML = INNATE_LEVELS.map(
  (level) =>
    '<option value="' +
    level +
    '">先天魂力 ' +
    level +
    ' 级 · 天赋 ×' +
    aptitude(level).toFixed(2) +
    '</option>',
).join('');
$('chosen-background').innerHTML = BACKGROUNDS.map(
  (bg) => '<option value="' + bg.id + '">' + esc(bg.name) + '</option>',
).join('');
awakeningModes();
render();

startAIConnectionMonitor(() => {
  if (screen === 'ai') render();
});
