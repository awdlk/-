// 战斗展示：双方状态、同行战术与猎魂目标。

function hudMeter(label, value, max, cls) {
  return (
    '<div class="hud-meter ' +
    cls +
    '"><div><span>' +
    label +
    '</span><strong>' +
    value +
    ' / ' +
    max +
    '</strong></div><div class="meter"><i style="width:' +
    Math.max(0, Math.min(100, (value / max) * 100)) +
    '%"></i></div></div>'
  );
}

function renderHUD() {
  let hud = $('battle-hud');
  hud.hidden = !s.battle;
  if (!s.battle) {
    hud.innerHTML = '';
    return;
  }
  let b = s.battle,
    p = combatantStats(playerStats(), b, 'player');
  p.attack += isPagoda() ? 0 : b.allyAttack || 0;
  if (b.focus > 0) p.attack = Math.round(p.attack * (1 + (b.focusAtk || 0.3)));
  hud.innerHTML =
    '<div class="hud-side player"><div class="hud-title"><strong>' +
    esc(s.name) +
    '</strong><span>' +
    title() +
    ' · ' +
    s.level +
    ' 级</span></div>' +
    hudMeter('生命', s.hp, hpMax(), 'life') +
    hudMeter('精力', s.mp, mpMax(), 'spirit') +
    '<small>攻击 ' +
    p.attack +
    ' · 防御 ' +
    p.defense +
    ' · 速度 ' +
    p.speed +
    ' · 闪避 ' +
    percent(actualPlayerDodge(b)) +
    '</small><small>暴击 ' +
    percent(p.crit) +
    ' · 命中 ' +
    percent(hitRate(p.accuracy, b.dodge)) +
    ' · 看破 ' +
    percent(b.readChance) +
    '</small></div><div class="hud-side foe"><div class="hud-title"><strong>' +
    esc(b.name) +
    '</strong><span>' +
    b.style +
    '型 · ' +
    b.level +
    ' 级 · 回合 ' +
    b.turn +
    '</span></div>' +
    hudMeter('生命', b.hp, b.max, 'life') +
    hudMeter('精力', b.energy, b.maxEnergy, 'spirit') +
    '<small>攻击 ' +
    b.atk +
    ' · 防御 ' +
    b.defense +
    ' · 速度 ' +
    b.speed +
    ' · 暴击 ' +
    percent(b.crit) +
    '</small></div><div class="hud-intent"><span>' +
    (b.intentKnown ? '已看破' : '未看破') +
    '</span><strong>' +
    displayIntent() +
    '</strong></div>';
}

function battleHTML() {
  let b = s.battle;
  let ownStatus = [
    b.shield > 0 ? '护盾 ' + b.shield : '',
    b.focus > 0 ? '战意 ' + b.focus + ' 回合' : '',
    b.playerPoison > 0 ? '中毒 ' + b.playerPoison + ' 回合' : '',
    b.evade > 0 ? '疾影 ' + b.evade + ' 回合' : '',
    b.insightTurns > 0
      ? '洞察 ' + b.insightTurns + ' 回合 · 独立闪避 ' + percent(b.insightDodge)
      : '',
  ].filter(Boolean);
  let foeStatus = [
    b.enemyGuard ? '防御中' : '',
    b.enemyFocus ? '蓄力中' : '',
    b.enemyPoison ? '中毒' : '',
    b.enemyBurn ? '灼烧' : '',
    b.armorBreak ? '破甲' : '',
    b.generatedBind ? '束缚 ' + b.generatedBind + ' 回合' : '',
  ].filter(Boolean);
  let text =
    enemyTeamHTML(b) +
    '<div class="section-heading"><div><span class="eyebrow">TACTICAL COMBAT</span><h2>选择本回合的行动</h2></div><span class="battle-badge">第 ' +
    b.turn +
    ' 回合</span></div><div class="combat-status"><span>自身：' +
    (ownStatus.join(' · ') || '状态正常') +
    '</span><span>对手：' +
    (foeStatus.join(' · ') || '状态正常') +
    '</span></div><div class="battle-log" aria-live="polite">' +
    b.messages
      .slice(-12)
      .map((m) => '<p>' + esc(m) + '</p>')
      .join('') +
    '</div><div class="battle-actions">';
  const cb = (id, name, note, disabled = false) =>
    '<button data-combat="' +
    id +
    '" ' +
    (disabled || (s.hp <= 0 && id !== 'wait') ? 'disabled' : '') +
    '>' +
    name +
    '<small>' +
    note +
    '</small></button>';
  text +=
    (s.hp <= 0 ? cb('wait', '等待队友行动', '主角已倒下，队伍仍可争取胜利') : '') +
    cb(
      'attack',
      isPagoda() ? '琉璃塔 · 无直接攻击' : '普通攻击',
      isPagoda() ? '请使用固定魂技辅助队友' : '回复 7 精力',
      isPagoda(),
    ) +
    cb(
      'command',
      '指挥协同',
      '精力 −8 · 本回合队友命中 +8%',
      s.mp < 8 || !battleAllies(b).some((a) => a.hp > 0),
    ) +
    cb('guard', '防御', '减伤 73% · 回复 5 精力') +
    cb('observe', '观察敌情', '精力 −8 · 减伤 50% · 下次看破 +25%', s.mp < 8) +
    cb('focus', '专注调息', '回复 26 精力 · 无减伤') +
    cb(
      'innate',
      '武魂共鸣',
      b.cd.innate ? '冷却 ' + b.cd.innate + ' 回合' : '精力 −18 · 冷却 3 回合',
      isPagoda() || s.mp < 18 || b.cd.innate > 0,
    ) +
    cb(
      'medicine',
      '服用药草',
      '固定恢复 ' + herbHealing() + ' 生命 · 剩余 ' + s.herbs,
      s.herbs < 1 || s.hp >= hpMax(),
    );
  text +=
    '</div>' +
    supportTargetsHTML(b) +
    '<h3 class="soul-skill-heading">魂环技能 <small>' +
    s.rings.length +
    ' 个</small></h3><div class="battle-skills">' +
    (s.rings.length
      ? s.rings
          .map((r, i) => {
            let k = ringSkill(r, i),
              cd = b.cd['ring' + i] || 0;
            return (
              '<button class="combat-skill" data-skill="' +
              i +
              '" ' +
              (s.hp <= 0 || cd > 0 || s.mp < k.cost || (k.buff === 'invincible' && b.usedInvincible)
                ? 'disabled'
                : '') +
              '><span class="ring ' +
              ringColor(r.years) +
              '">' +
              (i + 1) +
              '</span><span><b>' +
              esc(k.skill) +
              '</b><small>' +
              (cd ? '冷却 ' + cd + ' 回合' : '精力 ' + k.cost + ' · 冷却 ' + k.cd + ' 回合') +
              '</small><em>' +
              esc(k.desc) +
              '</em></span></button>'
            );
          })
          .join('')
      : '<p class="muted">' +
        (isPagoda()
          ? '尚未获得魂环技能。纯辅助需同行配合，可用观察、防御和指挥帮助队友完成首环猎魂。'
          : '尚未获得魂环技能。可以用观察、防御与武魂共鸣应对首环挑战。') +
        '</p>') +
    '</div>';
  let equipped = BONE_SLOTS.filter((slot) => equippedBone(slot.id));
  if (equipped.length)
    text +=
      '<h3 class="soul-skill-heading">魂骨技能</h3><div class="battle-skills">' +
      equipped
        .map((slot) => {
          let bone = equippedBone(slot.id),
            k = boneSkill(bone),
            cd = b.cd['bone-' + slot.id] || 0;
          return (
            '<button class="combat-skill bone-combat" data-bone-skill="' +
            slot.id +
            '" ' +
            (s.hp <= 0 ||
            cd ||
            s.mp < k.cost ||
            (isPagoda() && (k.factor > 0 || k.offensive)) ||
            !canCastGenerated(k, b)
              ? 'disabled'
              : '') +
            '><span><b>' +
            slot.name +
            ' · ' +
            esc(k.skill) +
            '</b><small>' +
            (cd ? '冷却 ' + cd + ' 回合' : '精力 ' + k.cost + ' · 冷却 ' + k.cd + ' 回合') +
            '</small><em>' +
            esc(k.desc) +
            '</em></span></button>'
          );
        })
        .join('') +
      '</div>';
  text += formationHTML(b);
  text += companionHTML();
  text +=
    '<button class="full text-button" data-combat="flee">撤离战斗</button><p class="muted combat-tip">学识越高越容易看破。未看破时仍可参考上回合的蓄力、护守等表现，或用观察提高下一次看破率。看破成功获得 2–3 回合洞察，独立闪避在同级时为 50%，每差一级调整 1.5 个百分点（15%–70%），与基础闪避分别判定。双方生命与精力会保持在页面顶部。</p>';
  return text;
}

function huntModal() {
  if (!huntAllowed() || !freeAction()) return;
  const slot = s.rings.length,
    partners = partyNPCs(),
    ecology = ecologyForLocation(),
    localBeasts = beastsInRegion();
  const cards = localBeasts
    .map((beast) => {
      const tiers = [0, 1, 2]
        .map((tier) => {
          const years = ringYears(slot, tier);
          if (!beastHuntableYears(beast, years))
            return (
              '<button disabled><b>' +
              (beast.protected
                ? '珍稀生态保护'
                : years < (beast.minYears || 10)
                  ? '最低 ' + (beast.minYears || 10).toLocaleString() + ' 年'
                  : '当地稳定种群最高 ' + beast.maxYears.toLocaleString() + ' 年') +
              '</b><small>' +
              (beast.protected ? '仅可调查，不可常规猎取' : '当前环位年限不匹配') +
              '</small></button>'
            );
          const item = { beastId: beast.id, years, tier };
          const context = soulSkillContext(item, 'ring', slot);
          const fallback = SoulSkillRules.fallback(context);
          const skill = isPagoda()
            ? pagodaSkill(item, slot)
            : {
                skill: fallback.name,
                desc: SoulSkillRules.describe(fallback),
                cost: fallback.cost,
                cd: fallback.cooldown,
              };
          const info = absorptionInfo('ring', undefined, {
            ...item,
            protection: partyProtection(partners),
          });
          return (
            '<button data-hunt="' +
            beast.id +
            '" data-tier="' +
            tier +
            '"><span>' +
            ['稳妥', '标准', '越限'][tier] +
            '</span><b>' +
            years.toLocaleString() +
            ' 年</b><small>' +
            absorptionPreview(info) +
            '</small><em>' +
            esc(skill.desc) +
            '</em><small>精力 ' +
            skill.cost +
            ' · 冷却 ' +
            skill.cd +
            ' 回合' +
            (isPagoda() ? '' : ' · 预算 ' + SoulSkillRules.budget(years)) +
            '</small></button>'
          );
        })
        .join('');
      return (
        '<article class="hunt-card"><div class="hunt-heading"><h3>' +
        esc(beast.name) +
        '</h3><div><span>' +
        esc(beast.family) +
        '系</span><span class="eco-rarity rarity-' +
        beast.rarity +
        '">' +
        ecologyRarity(beast).name +
        '</span></div></div><p class="ecology-facts">' +
        esc(beast.habitat) +
        ' · ' +
        esc(beast.diet) +
        ' · ' +
        esc(beast.activity) +
        ' · ' +
        esc(beast.temperament) +
        '</p>' +
        (beast.lore ? '<p>' + esc(beast.lore) + '</p>' : '') +
        '<b class="skill-preview">' +
        (isPagoda() ? PAGODA_SKILLS[slot].skill : '本地方案预览；模型开启时在吸收成功后定型') +
        '</b><div class="hunt-tiers">' +
        tiers +
        '</div></article>'
      );
    })
    .join('');
  modal(
    '第 ' + (slot + 1) + ' 魂环 · ' + ecology.name,
    '<section class="ecology-summary"><div><span class="eyebrow">' +
      ecologySeason() +
      '季生态记录</span><h3>' +
      esc(ecology.name) +
      '</h3></div><p><b>' +
      esc(ecology.climate) +
      '</b> · ' +
      esc(ecology.terrain) +
      '<br>' +
      esc(ecology.desc) +
      '</p><strong>' +
      localBeasts.length +
      ' 种可调查魂兽</strong></section><p class="intro">' +
      (partners.length
        ? '同行：' + partners.map((npc) => esc(npc.name)).join('、')
        : '当前独自猎魂，可先邀请人物或申请援助') +
      '。名单只显示当地稳定种群；稀有度代表野外遇见难度，不直接提高魂环强度。成功吸收后生成魂技并永久保存；模型不能突破年限预算。<button data-temporary-party="true" ' +
      (s.party ? 'disabled' : '') +
      '>寻找临时猎魂队 · 无预付金币</button></p><div class="hunt-list">' +
      cards +
      '</div>',
  );
}

function actualPlayerDodge(b = s.battle) {
  let p = combatantStats(playerStats(), b, 'player'),
    base =
      1 - hitRate(b.accuracy, Math.min(0.65, p.dodge + (b.evade > 0 ? b.evadeBonus || 0.22 : 0)));
  return 1 - (1 - base) * (1 - (b.insightTurns > 0 ? b.insightDodge : 0));
}

function companionHTML() {
  const b = s.battle;
  return battleAllies(b)
    .map((ally) => {
      const p = combatantStats(ally, b, ally.id);
      return (
        '<section class="companion-panel"><div class="section-heading"><h3>同行 · ' +
        esc(ally.name) +
        (ally.hp <= 0 ? ' · 倒下' : '') +
        '</h3><small>' +
        ally.level +
        ' 级 · ' +
        ally.type +
        '系 · ' +
        ({ front: '前排', middle: '中排', back: '后排' }[ally.position] || '中排') +
        '</small></div>' +
        hudMeter('生命', ally.hp, ally.maxHP, 'life') +
        hudMeter('精力', ally.energy, ally.maxEnergy, 'spirit') +
        '<p>攻击 ' +
        p.attack +
        ' · 防御 ' +
        p.defense +
        ' · 速度 ' +
        p.speed +
        '</p>' +
        '<p class="muted">' +
        [
          ally.bound > 0 ? '束缚 ' + ally.bound + ' 回合' : '',
          ally.poison > 0 ? '中毒 ' + ally.poison + ' 回合' : '',
          ally.shield > 0 ? '护盾 ' + ally.shield : '',
        ]
          .filter(Boolean)
          .join(' · ') +
        '</p>' +
        supportStatusHTML(b, ally.id) +
        '<p>' +
        esc(ally.lastAction) +
        '</p><div class="inline-buttons">' +
        [
          ['balanced', '均衡协同'],
          ['attack', '优先进攻'],
          ['protect', '优先保护'],
        ]
          .map(
            ([id, label]) =>
              '<button data-ally="' +
              esc(ally.id) +
              '" data-companion-strategy="' +
              id +
              '" aria-pressed="' +
              (ally.strategy === id) +
              '" ' +
              (ally.hp <= 0 ? 'disabled' : '') +
              '>' +
              label +
              '</button>',
          )
          .join('') +
        '</div></section>'
      );
    })
    .join('');
}
function supportTargetsHTML(b) {
  if (!battleAllies(b).length && !isPagoda()) return '';
  return (
    '<section class="support-targets"><h3>辅助目标</h3><p class="muted">琉璃增幅、治疗、补给与护盾作用于所选友方；真身与自身战意仍作用自身。选择目标、调整战术不消耗回合。</p><div class="inline-buttons">' +
    (soul().name === '九宝琉璃塔'
      ? '<button data-support-target="all" aria-pressed="' +
        (b.supportTarget === 'all') +
        '">全队 · 仅琉璃魂技</button>'
      : '') +
    [{ id: 'player', name: s.name, hp: s.hp }, ...battleAllies(b)]
      .map(
        (a) =>
          '<button data-support-target="' +
          esc(a.id) +
          '" aria-pressed="' +
          ((b.supportTarget || 'player') === a.id) +
          '" ' +
          (a.hp <= 0 ? 'disabled' : '') +
          '>' +
          esc(a.name) +
          (a.hp <= 0 ? ' · 倒下' : '') +
          '</button>',
      )
      .join('') +
    '</div>' +
    supportStatusHTML(b, 'player') +
    '</section>'
  );
}
function supportStatusHTML(b, id) {
  const buffs = (b.supportBuffs || []).filter((v) => v.targetId === id);
  return buffs.length
    ? '<p class="buff-list">' +
        buffs
          .map((v) => {
            const name = PAGODA_SKILLS.find((k) => k.buff === v.key)?.skill || v.key;
            return (
              esc(name) +
              ' ' +
              v.turns +
              ' 回合' +
              (v.key === 'barrier' ? ' / ' + v.charges + ' 次' : '')
            );
          })
          .join(' · ') +
        '<button data-cancel-support="' +
        esc(id) +
        '">停止维持</button></p>'
    : '';
}

function formationHTML(b) {
  if (!battleAllies(b).length) return '';
  return (
    '<details class="formation-panel"><summary>调整阵型 · 每次消耗本回合行动与 4 精力</summary><p class="muted">普通近战先攻击最靠前且未被束缚的队员。突进、远程与干扰可绕过前排；前排防御队友的保护战术可以拦截。</p>' +
    [{ id: 'player', name: s.name, hp: s.hp, position: b.playerPosition }, ...battleAllies(b)]
      .map(
        (a) =>
          '<div class="party-member"><b>' +
          esc(a.name) +
          '</b><div class="inline-buttons">' +
          [
            ['front', '前排'],
            ['middle', '中排'],
            ['back', '后排'],
          ]
            .map(
              ([value, label]) =>
                '<button data-formation-target="' +
                esc(a.id) +
                '" data-formation-position="' +
                value +
                '" aria-pressed="' +
                (a.position === value) +
                '" ' +
                (s.hp <= 0 || s.mp < 4 || a.hp <= 0 || a.position === value ? 'disabled' : '') +
                '>' +
                label +
                '</button>',
            )
            .join('') +
          '</div></div>',
      )
      .join('') +
    '</details>'
  );
}

function enemyTeamHTML(b) {
  if (!b.enemies) return '';
  saveEnemy(b);
  return (
    '<section class="enemy-team"><h3>' +
    esc(b.teamName) +
    '</h3><p class="muted">敌人分别行动，可以切换集火目标；已知意图和生命不会重掷。</p><div class="academy-grid">' +
    b.enemies
      .map(
        (e) =>
          '<article><h4>' +
          esc(e.name) +
          ' · ' +
          e.level +
          ' 级</h4>' +
          hudMeter('生命', e.hp, e.max, 'life') +
          hudMeter('精力', e.energy, e.maxEnergy, 'spirit') +
          '<p>' +
          esc(e.style) +
          '系 · ' +
          (e.hp <= 0 ? '已击倒' : e.intentKnown ? esc(INTENTS[e.nextMove]) : '意图未看破') +
          '</p><button data-enemy-target="' +
          esc(e.enemyId) +
          '" aria-pressed="' +
          (e.enemyId === b.enemyId) +
          '" ' +
          (e.hp <= 0 ? 'disabled' : '') +
          '>' +
          (e.hp <= 0 ? '已击倒' : e.enemyId === b.enemyId ? '当前集火目标' : '选择为集火目标') +
          '</button></article>',
      )
      .join('') +
    '</div></section>'
  );
}
function teamBattleModal() {
  if (!freeAction()) return;
  modal(
    '组队斗魂 · 选择挑战',
    '<p>己方主角与已邀请队友，对阵防御、强攻、控制三名魂师。等级越高，属性按境界增长。当前队伍：' +
      partyNPCs()
        .map((n) => esc(n.name) + ' ' + n.level + ' 级')
        .join('、') +
      '</p><div class="inline-buttons">' +
      [0, 1, 2]
        .map(
          (t) =>
            '<button data-team-battle="true" data-tier="' +
            t +
            '">' +
            ['同级切磋', '越级挑战 +5', '极限挑战 +10'][t] +
            ' · 对手 ' +
            Math.min(99, s.level + [0, 5, 10][t]) +
            ' 级</button>',
        )
        .join('') +
      '</div>',
  );
}
