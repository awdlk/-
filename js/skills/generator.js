// 成功吸收后才生成；技能连同效果协议写入存档，战斗与读档不重新 roll。
function soulSkillContext(item, kind, index = 0) {
  const beast = BEASTS.find((entry) => entry.id === item.beastId);
  return {
    kind,
    years: item.years,
    beastId: item.beastId || '',
    beastName: beast?.name || item.source || '魂兽',
    beastEffect: beast?.effect || '',
    spirit: soul().name,
    spiritType: soul().type,
    pureSupport: isPagoda(),
    slot: item.slot || '',
    ringIndex: index + 1,
    existingSkills: [
      ...s.rings.map((ring) => ring.generatedSkill?.name || ring.legacySkill?.skill || ''),
      ...s.bones.filter((bone) => bone.absorbed).map((bone) => bone.generatedSkill?.name || ''),
    ].filter(Boolean),
  };
}
function finalizeSoulSkill(item, context, raw, source) {
  const checked = SoulSkillRules.validate(raw, context);
  item.generatedSkill = checked.ok ? checked.skill : SoulSkillRules.fallback(context);
  item.skillSource = checked.ok && source === 'model' ? 'model' : 'local';
  item.skillStatus = 'ready';
  item.skillContext = context;
}
function beginSoulSkillGeneration(item, kind, index = 0) {
  if (
    item.generatedSkill ||
    item.legacySkill ||
    item.skillStatus === 'pending' ||
    (kind === 'ring' && isPagoda())
  )
    return;
  s.skillSeq = (s.skillSeq || 0) + 1;
  item.skillId ||= 'skill-' + s.runId + '-' + s.skillSeq;
  const context = soulSkillContext(item, kind, index);
  item.skillContext = context;
  if (!aiEnabled('skills')) {
    finalizeSoulSkill(item, context, SoulSkillRules.fallback(context), 'local');
    return;
  }
  item.skillStatus = 'pending';
  save();
  generateSoulSkill(item, context);
}
async function generateSoulSkill(item, context) {
  const state = s,
    requestId = item.skillId;
  let result;
  try {
    result = await aiRequest('generate-soul-skill', { context }, requestId);
  } catch (_) {
    result = { skill: SoulSkillRules.fallback(context), source: 'local' };
  }
  if (
    s !== state ||
    item.skillStatus !== 'pending' ||
    !(context.kind === 'ring' ? s.rings : s.bones).includes(item)
  )
    return;
  finalizeSoulSkill(item, context, result.skill, result.source);
  log(
    '魂技「' +
      item.generatedSkill.name +
      '」已定型并存档。' +
      (item.skillSource === 'model' ? '模型方案已通过效果预算校验。' : '采用本地规则方案。'),
    'level',
  );
  render();
}
function storedSoulSkill(item) {
  if (item.legacySkill) return item.legacySkill;
  if (item.skillStatus === 'pending')
    return {
      skill: '正在领悟魂技',
      name: item.source || '魂环',
      desc: '魂技生成中；完成前不能施放。离线重开会以本地方案定型，不重复调用模型。',
      effect: 'pending',
      cost: 0,
      cd: 0,
      factor: 0,
      family: soul().type,
      ageCoeff: 1,
      slotCoeff: 1,
    };
  if (!item.generatedSkill) return null;
  const skill = item.generatedSkill;
  return {
    skill: skill.name,
    name: BEASTS.find((beast) => beast.id === item.beastId)?.name || item.source || item.name,
    desc: SoulSkillRules.describe(skill),
    flavor: skill.flavor,
    effect: 'generated',
    definition: skill,
    cost: skill.cost,
    cd: skill.cooldown,
    factor: 0,
    offensive: SoulSkillRules.offensive(skill),
    family: item.skillContext?.spiritType || soul().type,
    ageCoeff: SoulSkillRules.budget(item.years) / 40,
    slotCoeff: 1,
    source: item.skillSource,
  };
}
function normalizeStoredSoulSkills() {
  for (const [kind, items] of [
    ['ring', s.rings],
    ['bone', s.bones],
  ])
    for (const [index, item] of items.entries()) {
      if (kind === 'bone' && !item.absorbed) continue;
      if (kind === 'ring' && isPagoda()) continue;
      const context = soulSkillContext(item, kind, index);
      if (item.generatedSkill) {
        const checked = SoulSkillRules.validate(item.generatedSkill, context);
        if (!checked.ok)
          finalizeSoulSkill(item, context, SoulSkillRules.fallback(context), 'local');
        else {
          item.generatedSkill = checked.skill;
          item.skillStatus = 'ready';
        }
      } else if (item.skillStatus === 'pending')
        finalizeSoulSkill(item, context, SoulSkillRules.fallback(context), 'local');
      else if (!item.legacySkill)
        item.legacySkill = kind === 'ring' ? legacyRingSkill(item, index) : legacyBoneSkill(item);
    }
}
function validBeastYears(beast, years) {
  return !!beast && years >= (beast.minYears || 10);
}
