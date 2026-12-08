// 重构后的跨系统约束：日期边界、退款幂等、忙碌锁与预览无副作用。
createState('重构回归', { spirit: 19, talent: 10, background: 'unknown' });
s.world.tick = 23;
initWorld();
assert.equal(worldDate(), '第 1 年 · 12 月下半月');
advance(false);
assert.equal(worldDate(), '第 2 年 · 1 月上半月');
assert.equal(s.age, 7);
assert.equal(s.yearStep, 0);
const npc = s.npcs.tangsan;
const npcSnapshot = JSON.stringify(npc);
assert.equal(stepNPCLifecycle(npc), false);
assert.equal(JSON.stringify(npc), npcSnapshot, '同一刻不能重复增加经验与记忆');

// 历史补算即使被损坏的人物数据打断，也必须恢复玩家的真实时间和战斗。
const calendarBefore = { ...s.world };
const playerAgeBefore = s.age;
const battleBefore = { test: '保留原战斗引用' };
s.battle = battleBefore;
const brokenNPC = createNPC(CHARACTERS.tangsan);
brokenNPC.completedEvents = null;
assert.throws(() => catchUpNewNPC(brokenNPC, 144));
assert.equal(s.battle, battleBefore);
assert.equal(s.age, playerAgeBefore);
assert.deepEqual(s.world, calendarBefore);
s.battle = null;

// NPC 自主离队和玩家解散调用同一退款事务，金币、学院贡献、宗门贡献不能重复返还。
const previousSilent = NPC_RUNTIME.silent;
NPC_RUNTIME.silent = true;
s.academy = { contribution: 40 };
s.sect = { contribution: 30 };
const goldBefore = s.gold;
s.party = {
  location: s.location,
  fixed: true,
  members: [
    { npcId: 'tangsan', paid: 30, credit: 7, sectCredit: 2 },
    { npcId: 'xiaowu', paid: 50, credit: 9, sectCredit: 3 },
  ],
};
cancelNPCReservation();
assert.equal(partyMembers().length, 2, '缺少人物 ID 时不能误取消全队');
cancelNPCReservation('tangsan');
cancelNPCReservation('tangsan');
assert.equal(s.gold, goldBefore + 30);
assert.equal(s.academy.contribution, 47);
assert.equal(s.sect.contribution, 32);
assert.equal(partyMembers().length, 1);
assert.equal(s.party.fixed, true);
assert.ok(dismissParty());
assert.equal(dismissParty(), false);
assert.equal(s.gold, goldBefore + 80);
assert.equal(s.academy.contribution, 56);
assert.equal(s.sect.contribution, 35);
NPC_RUNTIME.silent = previousSilent;

createState('旅行回归', { spirit: 19, talent: 10, background: 'unknown' });
const destination = LOCS.find((place) => place.id === 'nuoding');
assert.equal(locationUnlockReason(destination), '先完成 3 次经历');
assert.equal(canTravel(destination), false);
for (let i = 0; i < 3; i++) advance(false);
assert.equal(locationUnlockReason(destination), '');
assert.ok(canTravel(destination));
const travelSnapshot = JSON.stringify(s);
for (const flag of ['dialogueBusy', 'interventionBusy']) {
  AI_CLIENT[flag] = true;
  assert.equal(canTravel(destination), false);
  assert.equal(travel('nuoding'), false);
  assert.equal(JSON.stringify(s), travelSnapshot, '异步交谈期间不能移动角色或退掉队伍');
  AI_CLIENT[flag] = false;
}

// 魂环预览允许直接传入候选物品，计算结果与实际待吸收状态一致。
const ring = { beastId: 'tiger', years: 280, tier: 0, protection: 0.14 };
const savedPending = s.pendingRing;
const preview = absorptionInfo('ring', undefined, ring);
assert.equal(s.pendingRing, savedPending);
s.pendingRing = ring;
assert.deepEqual(absorptionInfo('ring'), preview);
s.pendingRing = savedPending;

// 公共地区索引不能被视图排序、清空等操作破坏。
const pool = beastsInRegion('nuoding');
const ids = pool.map((beast) => beast.id);
pool.length = 0;
assert.deepEqual(
  beastsInRegion('nuoding').map((beast) => beast.id),
  ids,
);
assert.equal(beastHuntableYears(null, 280), false);
console.log('REFACTOR PASS: 日历边界、人物幂等、迁移异常恢复、预约退款、旅行锁、预览隔离');
