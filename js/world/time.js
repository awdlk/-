// 游戏唯一时钟：一次经历 = 半个月；战斗回合、聊天等待、奇遇选择不另走时间。
const WORLD_CALENDAR = Object.freeze({
  actionsPerYear: 24,
  actionsPerMonth: 2,
  rewardMultiplier: 1.15,
});

// 世界年份和年度进度统一从 tick 派生；迁移补算只改世界时钟，不改玩家年龄。
function worldTimeAt(value) {
  const tick = Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
  return {
    tick,
    year: Math.floor(tick / WORLD_CALENDAR.actionsPerYear),
    actionInYear: tick % WORLD_CALENDAR.actionsPerYear,
  };
}
function setWorldTime(tick) {
  Object.assign(s.world, worldTimeAt(tick));
}
function syncPlayerCalendar() {
  s.age = s.world.year + 6;
  s.yearStep = s.world.actionInYear;
}
function worldDate(world = s.world) {
  return (
    '第 ' +
    (world.year + 1) +
    ' 年 · ' +
    (Math.floor(world.actionInYear / WORLD_CALENDAR.actionsPerMonth) + 1) +
    ' 月' +
    (world.actionInYear % WORLD_CALENDAR.actionsPerMonth ? '下半月' : '上半月')
  );
}
function initWorld() {
  if (!s.world) {
    const year = Math.max(0, Math.floor(s.age || 6) - 6);
    const actionInYear = clamp(Math.floor(s.yearStep || 0), 0, WORLD_CALENDAR.actionsPerYear - 1);
    s.world = {
      version: 1,
      tick: year * WORLD_CALENDAR.actionsPerYear + actionInYear,
      events: [],
    };
  }
  s.world.actionsPerYear = WORLD_CALENDAR.actionsPerYear;
  setWorldTime(s.world.tick);
  s.world.events ||= [];
  syncPlayerCalendar();
  s.runId ||= 'life-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
function worldRecord(npcId, text, kind = 'life') {
  const event = { tick: s.world.tick, date: worldDate(), npcId, text, kind };
  s.world.events.unshift(event);
  s.world.events = s.world.events.slice(0, 100);
  log('【世界】' + text, kind === 'milestone' ? 'level' : undefined);
}
function tickWorld() {
  initWorld();
  const previousYear = s.world.year;
  setWorldTime(s.world.tick + 1);
  syncPlayerCalendar();
  tickNPCs();
  if (s.world.year > previousYear) {
    yearlySocial();
    log('又是一年。你已满 ' + s.age + ' 岁；世界中的人也在继续自己的生活。', 'level');
  }
}
