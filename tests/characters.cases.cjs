// 人物书、阶段成长、离屏生命周期与旧档迁移。
assert.equal(CHARACTER_LIST.length, 26);
assert.equal(Object.keys(CHARACTERS).length, 26);

const profileArrayFields = [
  'corePersonality',
  'speakingStyle',
  'values',
  'goals',
  'fears',
  'behavioralRules',
  'secrets',
  'dislikes',
  'likes',
];
for (const character of CHARACTER_LIST) {
  assert.equal(character.id.length > 0, true);
  assert.equal(character.name.length > 0, true);
  assert.equal(typeof character.baseProfile.identity, 'string');
  for (const field of profileArrayFields)
    assert.ok(Array.isArray(character.baseProfile[field]), character.id + '.' + field);
  assert.equal(typeof character.baseProfile.relationships, 'object');
  assert.equal(typeof character.baseProfile.relationshipPriorities, 'object');
  assert.ok(Object.keys(character.stageOverrides).length >= 2, character.id + ' 必须具有成长阶段');
  assert.ok(character.baselineTimeline.length >= 2, character.id + ' 必须具有默认人生摘要');
  assert.match(character.timelineRule, /允许偏离默认轨迹/);
  assert.ok(character.gameplay.growthRate > 0);
}

for (const character of CHARACTER_LIST) {
  for (const [stageId, override] of Object.entries(character.stageOverrides)) {
    const age = Number.isFinite(override.minAge) ? override.minAge : 0;
    const flags = override.whenFlag ? { [override.whenFlag]: true } : {};
    const profile = CharacterBook.resolveProfile(character, age, flags);
    assert.ok(profile.activeStages.includes(stageId), character.id + '.' + stageId + ' 必须可解析');
    for (const rule of character.baseProfile.behavioralRules)
      assert.ok(
        profile.behavioralRules.includes(rule),
        character.id + '.' + stageId + ' 不得丢失基础行为规则',
      );
  }
}

const earlyRongrong = CharacterBook.resolveProfile('ningrongrong', 8, {});
const grownRongrong = CharacterBook.resolveProfile('ningrongrong', 15, {});
assert.ok(earlyRongrong.corePersonality.includes('任性'));
assert.ok(grownRongrong.corePersonality.some((trait) => trait.includes('成熟')));
assert.notDeepEqual(earlyRongrong.behavioralRules, grownRongrong.behavioralRules);
assert.equal(CharacterBook.resolveProfile('qianrenxue', 20, {}).name, '雪清河');
assert.notEqual(CharacterBook.resolveProfile('qianrenxue', 30, {}).name, '雪清河');
const revivedAyin = CharacterBook.resolveProfile('ayin', 50, { revived: true });
assert.equal(revivedAyin.active, true);
assert.ok(revivedAyin.speakingStyle.every((line) => !line.includes('无法正常对话')));

createState('人物书测试', { spirit: 19, talent: 6, background: 'unknown' });
assert.equal(s.rulesRev, 9);
assert.equal(s.social.length, 26);
assert.ok(s.social.every((npc) => s.npcs[npc.id] === npc));
for (const npc of s.social) {
  const context = npcPublicContext(npc);
  assert.equal(context.secrets, undefined, '秘密不得进入前端公开上下文');
  assert.equal(context.baseProfile, undefined);
  assert.equal(context.id, npc.id);
}

const prioritiesBefore = JSON.stringify(CHARACTERS.tanghao.baseProfile.relationshipPriorities);
s.npcs.tanghao.favor = 100;
assert.equal(
  JSON.stringify(CHARACTERS.tanghao.baseProfile.relationshipPriorities),
  prioritiesBefore,
  '关系决策权重不是玩家好感度',
);

advance(false);
for (const npc of s.social) {
  assert.equal(npc.lastTick, s.world.tick);
  assert.ok(npc.revision > 0);
  assert.equal(typeof npc.lastAction, 'string');
}

// v8 存档只有小舞时，v9 应保留她的关系并为其他人物补齐当前世界年份。
createState('迁移测试', { spirit: 19, talent: 6, background: 'unknown' });
const oldXiaoWu = s.npcs.xiaowu;
oldXiaoWu.favor = 73;
oldXiaoWu.rapport = 41;
oldXiaoWu.lastTick = 144;
s.npcs = { xiaowu: oldXiaoWu };
s.social = [oldXiaoWu];
s.rulesRev = 8;
s.age = 12;
s.yearStep = 0;
s.world.tick = 144;
s.world.year = 6;
s.world.actionInYear = 0;
normalizeCurrentSave();
assert.equal(s.rulesRev, 9);
assert.equal(s.npcs.xiaowu.favor, 73);
assert.equal(s.npcs.xiaowu.rapport, 41);
assert.equal(s.social.length, 26);
assert.ok(s.social.every((npc) => s.npcs[npc.id] === npc));
assert.ok(
  s.social.every((npc) => npc.lastTick === 144),
  JSON.stringify(s.social.map((npc) => [npc.id, npc.lastTick])),
);
assert.ok(s.npcs.tangsan.completedEvents.length > 0);

// 所有重要人物都不能被当作付费雇员；自凝魂环人物只发布补给委托。
s.location = s.npcs.tangsan.location;
s.gold = 100000;
assert.equal(invite('tangsan', 'pay'), false);
assert.equal(npcQuest(s.npcs.xiaowu).kind, 'supply');
assert.equal(npcQuest(s.npcs.ayin).kind, 'supply');
const ningAlly = createCompanion(s.npcs.ningrongrong);
assert.equal(ningAlly.attack, 0, '七宝琉璃塔 NPC 不能产生普通攻击力');
s.npcs.tangsan.energy = 50;
const tangsanAlly = createCompanion(s.npcs.tangsan);
assert.ok(tangsanAlly.energy < tangsanAlly.maxEnergy, '所有重要人物都应带入生活精力');
const tanghao = s.npcs.tanghao;
const tanghaoLevel = tanghao.level;
npcExperience(tanghao, 1000000);
assert.ok(tanghao.level > tanghaoLevel, '高阶重要人物共同修炼仍应使用人物书成长上限');
assert.ok(tanghao.level <= npcDefinition(tanghao).gameplay.maxLevel);

// 已接受的玩家路线不会被后续默认里程碑强制拉回原作地点。
createState('路线保持测试', { spirit: 19, talent: 6, background: 'unknown' });
const routedTangsan = s.npcs.tangsan;
routedTangsan.route = 'player_intervention';
routedTangsan.location = 'tiandou';
routedTangsan.goal = '按新的选择继续成长';
routedTangsan.travel = null;
routedTangsan.completedEvents = [];
s.world.tick = 144;
s.world.year = 6;
s.world.actionInYear = 0;
applyNPCTimeline(routedTangsan);
assert.equal(routedTangsan.location, 'tiandou');
assert.equal(routedTangsan.travel, null);
assert.equal(routedTangsan.goal, '按新的选择继续成长');
assert.ok(
  CHARACTERS.tangsan.milestones
    .filter((event) => event.age <= 12)
    .every((event) => routedTangsan.completedEvents.includes(event.id)),
);

createState('学院人物测试', { spirit: 19, talent: 6, background: 'unknown' });
s.location = 'nuoding';
assert.ok(joinAcademy('nuoding'));
const academyPeople = academyRanking();
assert.ok(academyPeople.length > 1, '学院排名应使用同地重要学员，不再依赖已删除的固定同学');
assert.ok(academyPeople.some((row) => row.name === '小舞'));
TestGame.withRandom(0, () => {
  assert.ok(maybeSocialOffer(), '同地重要人物可以主动提出组队');
});
assert.ok(s.npcs[s.socialOffer.npcId]);

console.log('CHARACTERS PASS: 26人统一人物书、阶段覆盖、离屏成长、权重隔离、v8迁移');
