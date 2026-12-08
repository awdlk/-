// 开局配置：先天魂力合法范围与自定义背景。与战斗中的当前魂力等级分别校验。
const INNATE_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20];
const BACKGROUND_MODS = {
  train: '修炼收益',
  study: '研学收益',
  atk: '攻击',
  def: '防御',
  speed: '速度',
  hp: '最大生命',
  mp: '最大精力',
  discount: '商店折扣',
  academy: '学院培养',
};
function validInnate(value) {
  return Number.isInteger(value) && value >= 1 && value <= 99 && !(value >= 11 && value <= 19);
}
function customBackground(name, desc, gold, knowledge, mods = {}, affiliation = 'none') {
  name = String(name).trim();
  desc = String(desc).trim();
  if (
    !name ||
    name.length > 20 ||
    desc.length > 200 ||
    !Number.isInteger(gold) ||
    gold < 0 ||
    gold > 10000 ||
    !Number.isFinite(knowledge) ||
    knowledge < 0 ||
    knowledge > 30
  )
    return null;
  if (
    Object.keys(mods).some(
      (key) =>
        !Object.hasOwn(BACKGROUND_MODS, key) ||
        !Number.isFinite(mods[key]) ||
        mods[key] < -0.5 ||
        mods[key] > 0.5,
    )
  )
    return null;
  return {
    affiliation: ['none', 'glazed', 'glazed_heir'].includes(affiliation) ? affiliation : 'none',
    id: 'custom',
    name,
    desc: desc || '由你设定的出身。',
    gold,
    knowledge: round1(knowledge),
    mods: { ...mods },
  };
}
function validCustomBackground(value) {
  return (
    !!value &&
    !!customBackground(
      value.name,
      value.desc,
      value.gold,
      value.knowledge,
      value.mods,
      value.affiliation,
    )
  );
}
function draftBackground() {
  return typeof rolledBackground === 'object' && validCustomBackground(rolledBackground)
    ? rolledBackground
    : BACKGROUNDS.find((b) => b.id === rolledBackground);
}
function backgroundEffects(bg) {
  return (
    Object.entries(bg.mods)
      .filter(([, value]) => value)
      .map(
        ([key, value]) =>
          (BACKGROUND_MODS[key] ||
            { accuracy: '命中', dodge: '闪避', herb: '药草治疗' }[key] ||
            key) +
          ' ' +
          (value > 0 ? '+' : '') +
          (key === 'herb' ? value : Math.round(value * 100) + '%'),
      )
      .join(' · ') || '无额外属性修正'
  );
}
