// 角色、魂骨、药圃和炼化进度的展示层。

function renderSpiritChoices() {
  const selected = $('chosen-soul').value;
  const available = filterSpiritCatalog($('soul-category').value, $('soul-search').value);
  $('chosen-soul').innerHTML = available.length
    ? available
        .map(
          (sp) =>
            '<option value="' +
            sp.id +
            '">' +
            esc(sp.name) +
            (sp.aliases.length ? '（' + esc(sp.aliases.join(' / ')) + '）' : '') +
            ' · ' +
            GRADES[sp.grade].name +
            ' · ' +
            sp.type +
            '系</option>',
        )
        .join('')
    : '<option value="">没有匹配的武魂</option>';
  $('chosen-soul').value = available.some((sp) => String(sp.id) === selected)
    ? selected
    : available.length
      ? String(available[0].id)
      : '';
  const disabled = $('soul-mode').value !== 'select' || !available.length;
  $('chosen-soul').disabled = disabled;
  $('confirm-soul').disabled = disabled;
  $('soul-catalog-count').textContent =
    '共 ' + SPIRITS.length + ' 种 · 当前匹配 ' + available.length + ' 种';
}

function showRoll() {
  showBackground();
  let sp = draftSoul();
  $('talent-step').disabled = !sp;
  $('begin').disabled = !sp || !validInnate(rolled && rolled.talent) || !draftBackground();
  $('roll-result').innerHTML = sp
    ? '<div class="roll-card" style="--rarity:' +
      GRADES[sp.grade].color +
      '"><span class="roll-mark">' +
      esc(sp.mark) +
      '</span><div><span class="eyebrow" style="color:' +
      GRADES[sp.grade].color +
      '">' +
      GRADES[sp.grade].name +
      ' · ' +
      sp.type +
      '系' +
      (sp.category ? ' · ' + sp.category : '') +
      (rolled.customSoul ? ' · 自定义' : '') +
      '</span><h2>' +
      esc(sp.name) +
      '</h2><p>' +
      (Number.isInteger(rolled.talent)
        ? '先天魂力 <strong>' + rolled.talent + '</strong> 级'
        : '武魂已确定，接下来决定先天魂力') +
      '</p><small>' +
      (rolled.talent
        ? '每年固定 24 次经历；基础天赋系数 ×' +
          aptitude(rolled.talent).toFixed(2) +
          '，影响修炼与炼化。'
        : sp.grade === 5
          ? '神话品质：随机模式固定先天 20 级。'
          : '魂力随机范围随武魂品质提升。') +
      '</small></div></div>'
    : '<div class="unawakened"><span class="choice-symbol">◇</span><h2>先确定你的武魂</h2><p>随机、手选或自定义，三种方式都可以。</p></div>';
  $('talent-roll').textContent = sp && sp.grade === 5 ? '确定先天魂力 · 20 级' : '随机先天魂力 ↻';
}

function showBackground() {
  const b = draftBackground();
  $('background-result').innerHTML = b
    ? '<h3>' +
      esc(b.name) +
      '</h3><p>' +
      esc(b.desc) +
      '</p><p>' +
      esc(backgroundEffects(b)) +
      '</p><small>初始金币 ' +
      b.gold +
      ' · 初始学识 ' +
      b.knowledge +
      '</small>'
    : '<p class="muted">请选择随机、自选或自定义背景，再确认出身。</p>';
}

function renderStats() {
  let p = playerStats(),
    b = s.battle;
  let dodgeBase = Math.min(0.65, p.dodge + (b && b.evade > 0 ? b.evadeBonus || 0.22 : 0)),
    dodge = b ? actualPlayerDodge(b) : p.dodge;
  let atk = Math.round(
    (p.attack + (b ? b.allyAttack || 0 : 0)) * (b && b.focus > 0 ? 1 + (b.focusAtk || 0.3) : 1),
  );
  $('knowledge-value').textContent = s.knowledge.toFixed(1);
  $('background-label').textContent = background().name;
  $('background-copy').textContent = background().desc + ' ' + backgroundEffects(background());
  $('combat-stats').innerHTML = [
    ['攻击', atk],
    ['防御', p.defense],
    ['速度', p.speed],
    ['暴击率', percent(p.crit)],
    ['暴击伤害', '150%'],
    [b ? '对位命中率' : '基础命中率', percent(b ? hitRate(p.accuracy, b.dodge) : p.accuracy)],
    [b ? '对位闪避率' : '基础闪避率', percent(dodge)],
    [b ? '本次看破率' : '基础看破率', percent(b ? b.readChance : p.insight)],
    ['天赋系数', '×' + talentCoef().toFixed(2)],
  ]
    .map((x) => '<div><span>' + x[0] + '</span><strong>' + x[1] + '</strong></div>')
    .join('');
  $('type-desc').textContent =
    soul().type +
    '系 · ' +
    TYPES[soul().type].desc +
    ' 攻击 ×' +
    TYPES[soul().type].atk.toFixed(2) +
    '，防御 ×' +
    TYPES[soul().type].def.toFixed(2) +
    '，速度 ×' +
    TYPES[soul().type].speed.toFixed(2);
}

function bonesHTML() {
  let r = studyReward(),
    p = playerStats(),
    busy = !!s.battle || !!s.event || !!s.training || !!s.absorption;
  let result =
    '<div class="section-heading"><div><span class="eyebrow">KNOWLEDGE & SOUL BONES</span><h2>学识与魂骨</h2></div></div><div class="knowledge-card"><div><span>当前学识</span><strong>' +
    s.knowledge +
    '</strong></div><p>研学系数 ×' +
    r.coef.toFixed(2) +
    '。每次研学获得 <b>' +
    r.knowledge +
    ' 学识、' +
    r.xp +
    ' 修为、' +
    r.gold +
    ' 金币</b>' +
    (r.contribution ? '，以及 ' + r.contribution + ' 学院贡献' : '') +
    '。<br>当前看破率 ' +
    percent(p.insight) +
    '，暴击率 ' +
    percent(p.crit) +
    '。学识上限 300，增加时逐渐递减，仅在战斗外学习获得；知识带来的看破加成为 66% × 学识 ÷（学识 +40）。</p></div><p class="intro">六个部位各装备一枚魂骨，提供常驻属性。成功炼化后，按魂兽来源、部位和年限预算生成独立技能并定型保存。猎魂可能掉落，十万年猎魂必掉；传说或神话奇遇、学院贡献兑换也可获取。新魂骨先炼化，成功后装备；失败保留魂骨但会疲劳。已炼化的魂骨可自由更换，不会删除。</p><div class="bone-slots">' +
    BONE_SLOTS.map((slot) => {
      let b = equippedBone(slot.id);
      return (
        '<article class="bone-slot"><span class="eyebrow">' +
        slot.name +
        '</span><h3>' +
        (b ? esc(b.name) : '未装备') +
        '</h3>' +
        (b
          ? '<p>' +
            b.years.toLocaleString() +
            ' 年 · ' +
            EVENT_RARITIES[boneRarity(b)].name +
            '</p><p>' +
            bonePassive(b) +
            '</p><small>' +
            '<b>' +
            esc(boneSkill(b).skill) +
            '</b><br>' +
            esc(boneSkill(b).desc) +
            '</small><button class="text-button" data-unbone="' +
            slot.id +
            '" ' +
            (busy ? 'disabled' : '') +
            '>卸下魂骨</button>'
          : '<p class="muted">' + slot.label + ' · 等待合适的魂骨</p>') +
        '</article>'
      );
    }).join('') +
    '</div><h3 class="inventory-title">魂骨收藏 · ' +
    s.bones.length +
    ' 枚</h3><div class="bone-inventory">' +
    (s.bones.length
      ? s.bones
          .slice()
          .sort((a, b) => b.years - a.years)
          .map((b) => {
            let equipped = (s.equipped || {})[b.slot] === b.id,
              k = boneSkill(b);
            return (
              '<article><div><span class="eyebrow" style="color:' +
              EVENT_RARITIES[boneRarity(b)].color +
              '">' +
              EVENT_RARITIES[boneRarity(b)].name +
              ' · ' +
              b.years.toLocaleString() +
              ' 年</span><h3>' +
              esc(b.name) +
              '</h3><p>' +
              bonePassive(b) +
              '</p><small>' +
              '<b>' +
              esc(k.skill) +
              '</b><br>' +
              esc(k.desc) +
              ' 精力 ' +
              k.cost +
              '，冷却 ' +
              k.cd +
              ' 回合。<br>来源：' +
              esc(b.source || '未记录') +
              '<br>' +
              (b.absorbed ? '已炼化' : absorptionPreview(absorptionInfo('bone', b.id))) +
              '</small></div><button data-equip-bone="' +
              b.id +
              '" ' +
              (busy || equipped ? 'disabled' : '') +
              '>' +
              (equipped ? '已装备' : b.absorbed ? '装备' : '开始炼化') +
              '</button></article>'
            );
          })
          .join('')
      : '<p class="muted">尚未获得魂骨。可以猎魂、寻找高品质奇遇，或加入学院积累 80 点贡献。</p>') +
    '</div>';
  return result;
}

function herbsHTML() {
  let cards = HERB_BOOK.map((p) => {
    let owned = s.plants[p.id] || 0,
      used = s.consumedPlants.includes(p.id),
      q = absorptionInfo('plant', p.id);
    const price = buyPrice({ kind: 'plant', id: p.id });
    return (
      '<article class="skill-card"><span class="eyebrow" style="color:' +
      EVENT_RARITIES[p.rarity].color +
      '">' +
      EVENT_RARITIES[p.rarity].name +
      ' · ' +
      (p.kind === 'immortal' ? '仙草' : '药草') +
      '</span><h3>' +
      p.name +
      ' <small>×' +
      owned +
      '</small></h3><p>' +
      p.desc +
      '</p><small>' +
      (used
        ? '已成功炼化，永久效果生效'
        : q
          ? absorptionPreview(q)
          : '基础炼化 ' + p.steps + ' 次经历 · 最低 ' + p.level + ' 级') +
      '</small><div class="inline-buttons"><button data-absorb-kind="plant" data-absorb-key="' +
      p.id +
      '" ' +
      (!freeAction() || !q || s.level < p.level ? 'disabled' : '') +
      '>' +
      (used ? '已炼化' : '开始炼化') +
      '</button>' +
      (p.price
        ? '<button data-buy-plant="' +
          p.id +
          '" ' +
          (!freeAction() || s.gold < price ? 'disabled' : '') +
          '>购买 · ' +
          price +
          ' 金币</button>'
        : '') +
      '</div></article>'
    );
  }).join('');
  return (
    '<div class="section-heading"><div><span class="eyebrow">HERBS & REFINEMENT</span><h2>药圃与炼化</h2></div></div><div class="knowledge-card"><div><span>天赋系数</span><strong>×' +
    talentCoef().toFixed(2) +
    '</strong></div><p>每年固定 24 次经历。先天魂力 ' +
    s.talent +
    ' 级' +
    (s.talent < 4 ? '，处于低天赋惩罚区间' : '') +
    '；修炼基础收益乘此系数，炼化时长除以此系数，成功率还受年限、伤势、学识与护法影响。每种仙草成功效果仅能获得一次。</p></div><div class="academy-current"><h3>疗伤草药 · ' +
    s.herbs +
    ' 株</h3><p>普通草药制成即用药包，每株固定恢复 ' +
    herbHealing() +
    ' 生命；战斗消耗一回合。培元参、灵芝及仙草需要单独炼化。失败消耗药材并带来短暂疲劳，数值会在开始前显示。</p><div class="inline-buttons"><button data-action="medicine" ' +
    (!freeAction() || !s.herbs || s.hp >= hpMax() ? 'disabled' : '') +
    '>服用药包</button><button id="collect-plants" ' +
    (!freeAction() ? 'disabled' : '') +
    '>当地采药 · 1 经历</button></div><small>采集：62% 普通草药、26% 培元参、12% 紫纹灵芝（10 级前替换为培元参）。仙草来自传说、神话奇遇。</small></div><div class="skill-grid">' +
    cards +
    '</div>'
  );
}

function absorptionCard() {
  let a = s.absorption;
  if (!a) return '';
  return (
    '<section class="academy-current absorption-card"><span class="eyebrow">炼化进度 · ' +
    (s.event ? '等待回应奇遇' : a.running ? '进行中' : '已暂停') +
    '</span><h3>' +
    esc(a.name) +
    '</h3><p>已完成 ' +
    (a.planned - a.remaining) +
    ' / ' +
    a.planned +
    ' 次经历 · 本次成功率 ' +
    percent(a.chance) +
    '。每步消耗 3 精力（最低为 0），天赋与护法在开始时结算。炼化期间不触发奇遇。</p><div class="meter"><i style="width:' +
    ((a.planned - a.remaining) / a.planned) * 100 +
    '%"></i></div><div class="inline-buttons"><button id="toggle-absorption">' +
    (a.running ? '暂停炼化' : '继续炼化') +
    '</button>' +
    (a.planned === a.remaining ? '<button id="cancel-absorption">取消并退还材料</button>' : '') +
    '</div><small>离开页面不推进；重新打开后保持暂停。开始推进后需完成炼化，可随时暂停。</small></section>'
  );
}

function absorptionPreview(q) {
  return q
    ? '预计 ' +
        q.steps +
        ' 次经历 · 成功率 ' +
        percent(q.chance) +
        (s.level < q.level ? ' · 需 ' + q.level + ' 级' : '')
    : '';
}

function pendingRingHTML() {
  let r = s.pendingRing;
  if (!r) return '';
  let q = absorptionInfo('ring'),
    k = ringSkill(r, s.rings.length);
  return (
    '<section class="academy-current"><span class="eyebrow">猎魂已完成 · 待吸收</span><h3>' +
    r.years +
    ' 年 ' +
    k.name +
    '魂环</h3><p>' +
    esc(k.desc) +
    '</p><p>' +
    absorptionPreview(q) +
    '。失败会失去本枚魂环，需要重新猎取；不会损失既有魂环。</p><div class="inline-buttons"><button class="primary" data-absorb-kind="ring" ' +
    (!freeAction() ? 'disabled' : '') +
    '>开始吸收</button><button data-discard-ring="ask" ' +
    (!freeAction() ? 'disabled' : '') +
    '>放弃这枚魂环</button></div><small>放弃不消耗经历，但魂环会立即消散，之后可以重新猎魂。</small></section>'
  );
}
