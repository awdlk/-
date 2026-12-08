// 学院课程、师生关系与排名视图。

function academyHTML() {
  let a = academy(),
    busy = !freeAction();
  let html =
    '<div class="section-heading"><div><span class="eyebrow">ACADEMY LIFE</span><h2>学院与培养</h2></div></div>';
  if (a) {
    let q = s.academy,
      r = academyGrant(),
      tier = ACADEMY_TIERS[a.tier],
      ed = education();
    html +=
      '<section class="academy-current"><span class="eyebrow">' +
      tier.name +
      ' · ' +
      RANKS[q.rank] +
      ' · ' +
      (atAcademy() ? '当前在校' : '在外活动，出勤暂停') +
      '</span><h3>' +
      a.name +
      '</h3><div class="academy-numbers"><div>环境倍率<strong>×' +
      tier.environment.toFixed(2) +
      '</strong></div><div>学院贡献<strong>' +
      q.contribution +
      '</strong></div><div>培养机会<strong>' +
      percent(academyChance()) +
      '</strong></div></div><p>环境倍率仅作用于校内修炼和学习。培养额外修炼 +' +
      q.rank * 6 +
      '%，导师修炼 +' +
      Math.round(academyMentorBonus() * 100) +
      '%。每 8 次在校经历补给金币 ' +
      r.gold +
      '、药草 ' +
      r.herbs +
      '、学识 ' +
      r.knowledge +
      '、贡献 ' +
      r.contribution +
      '。</p><p>距补给 ' +
      (8 - (q.attendance % 8)) +
      ' 次；学院奇遇 ' +
      (12 - (q.attendance % 12)) +
      ' 次；培养考核 ' +
      (24 - (q.attendance % 24)) +
      ' 次。每次在校主要经历贡献 +1。学院不自动占用额外经历。</p><p>实战 ' +
      ed.combat +
      '/30（命中、闪避各最多 +3%） · 体能 ' +
      ed.fitness +
      '/30（生命最多 +7.5%、速度 +3%） · 专项 ' +
      ed.specialty +
      '/30（本系优势最多 +9%、炼化 +3%）。</p></section>';
    let act = (id, name, desc, off = false) =>
      '<button class="action" data-academy-action="' +
      id +
      '" ' +
      (busy || !atAcademy() || off ? 'disabled' : '') +
      '><span><b>' +
      name +
      '</b><small>' +
      desc +
      '</small></span></button>';
    html +=
      '<h3>在校主动活动 · 各 1 次经历</h3><div class="actions">' +
      act(
        'tutor',
        q.tutor ? '已申请教学辅导' : '申请教学辅导',
        '30 贡献 · 校内修炼 +5%，重点培养后 +8%，不计经历',
        q.tutor || q.contribution < 30,
      ) +
      act(
        'theory',
        '理论课',
        '学识 +' + knowledgeGain(0.9 * WORLD_CALENDAR.rewardMultiplier * tier.environment),
      ) +
      act(
        'soul',
        '魂力课',
        '12 精力 · 修炼收益 80% + 少量学识',
        s.mp < 12 || gate() || s.level >= 99,
      ) +
      act('combat', '实战课', '积累实战熟练度', ed.combat >= 30) +
      act('fitness', '体能课', '积累体能', ed.fitness >= 30) +
      act('specialty', soul().type + '专项课', '强化本系能力与炼化', ed.specialty >= 30) +
      act(
        'library',
        '图书馆',
        '8 贡献 · 学识 +' + knowledgeGain(2.2 * WORLD_CALENDAR.rewardMultiplier * tier.environment),
        q.contribution < 8,
      ) +
      act(
        'mimic',
        '拟态修炼室',
        '10 贡献、18 精力 · 本次修炼额外 ×1.25',
        a.tier < 2 || q.contribution < 10 || s.mp < 18 || gate() || s.level >= 99,
      ) +
      act('task', '学院任务', '金币 +' + (15 + a.tier * 5) + '、贡献 +8') +
      act('workstudy', '勤工俭学', '金币 +12') +
      '</div><div class="inline-buttons"><button data-screen="social">人物与学院援助 ↗</button><button id="academy-hunt" ' +
      (busy ||
      !!s.party ||
      !atAcademy() ||
      !huntAllowed() ||
      s.rings.length >= a.hunt ||
      q.contribution < 30
        ? 'disabled'
        : '') +
      '>学院猎魂队 · 30 贡献</button></div><p class="muted">学院猎魂队仅寻找与你系别契合的稳妥年限魂兽，安排防御系同行，吸收成功率额外 +14 个百分点；仍需你亲自参战、炼化。可猎前 ' +
      a.hunt +
      ' 环。</p><div class="academy-current"><h3>年度排名</h3><p>评分 = 魂力 ×3 + 切磋胜场 ×2 + 课程次数 ×2 + 学识（最多100）+ 大赛冠军30。每年结算一次贡献：首名30、前三18、其余8。</p><ol class="ranking-list">' +
      academyRanking()
        .map(
          (x) =>
            '<li class="' +
            (x.self ? 'self' : '') +
            '"><span>' +
            esc(x.name) +
            (x.self ? '（你）' : '') +
            '</span><b>' +
            x.score +
            '</b></li>',
        )
        .join('') +
      '</ol>' +
      (q.lastRanking
        ? '<small>上次结算：' +
          q.lastRanking.age +
          ' 岁，第 ' +
          q.lastRanking.place +
          ' 名，贡献 +' +
          q.lastRanking.reward +
          '。</small>'
        : '') +
      '</div><label class="field-label" for="academy-bone-slot">魂骨兑换 · 80 贡献，1,000 年，需炼化</label><div class="academy-exchange"><select id="academy-bone-slot">' +
      BONE_SLOTS.map(
        (x) => '<option value="' + x.id + '">' + x.name + ' · ' + x.label + '</option>',
      ).join('') +
      '</select><button id="exchange-bone" ' +
      (busy || !atAcademy() || q.contribution < 80 ? 'disabled' : '') +
      '>兑换魂骨</button></div>';
  } else
    html +=
      '<p class="intro">普通、中级、高级、顶级学院提供 ×1.00 / ×1.10 / ×1.25 / ×1.35 的修炼环境。加入后解锁课程、教学辅导、协作援助和年度考核。重要人物目前只开放小舞。初级学院允许无钱的角色工读入学。</p>';
  html +=
    '<h3 class="inventory-title">招生与转学</h3><div class="academy-grid">' +
    ACADEMIES.map((x) => {
      let reason = academyAdmission(x);
      return (
        '<article><span class="eyebrow">' +
        ACADEMY_TIERS[x.tier].name +
        ' · 环境 ×' +
        ACADEMY_TIERS[x.tier].environment.toFixed(2) +
        '</span><h3>' +
        x.name +
        '</h3><p>' +
        x.rule +
        '</p><small>位于' +
        LOCS.find((l) => l.id === x.location).name +
        '。入学 ' +
        x.fee +
        ' 金币；转学保留贡献，出勤和培养重评。</small><button class="full" data-join-academy="' +
        x.id +
        '" ' +
        (!canJoinAcademy(x) ? 'disabled' : '') +
        '>' +
        (a && a.id === x.id
          ? '已加入'
          : s.location !== x.location
            ? '需前往所在地'
            : reason ||
              (s.gold < x.fee && x.id !== 'nuoding' ? '金币不足' : a ? '申请转学' : '申请入学')) +
        '</button></article>'
      );
    }).join('') +
    '</div>';
  return html;
}
