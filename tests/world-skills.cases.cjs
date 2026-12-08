// 离屏世界、剧情分支与魂技预算、生成、持久化。
function worldScene(talent = 6, background = 'unknown', spirit = 19) {
  TestGame.player({ name: '世界测试', spirit, talent, background });
  return s.npcs.xiaowu;
}
let n = worldScene();
assert.deepEqual(
  s.social.map((npc) => npc.id),
  CHARACTER_LIST.map((character) => character.id),
);
for (const location of LOCS) {
  s.location = location.id;
  ensureContacts();
  assert.equal(s.social.length, CHARACTER_LIST.length);
}
s.location = 'village';
for (let i = 0; i < 24 * 6; i++) advance(false);
assert.equal(s.age, 12);
assert.equal(npcAge(n), 12);
assert.equal(s.world.actionInYear, 0);
assert.equal(s.world.actionsPerYear, 24);
assert.equal(n.favor, 0, '离屏成长不能凭空刷玩家关系');
assert.ok(n.level >= 25 && n.level <= 32, '六年离屏成长：' + n.level);
assert.ok(n.externalBonds.tangsan >= 40);
assert.equal(n.travel.to, 'sotuo');
assert.ok(n.completedEvents.includes('graduate'));
assert.equal(s.social.length, CHARACTER_LIST.length);
advance(false);
assert.equal(n.location, 'nuoding');
advance(false);
assert.equal(n.location, 'sotuo');
assert.equal(nearbyContacts().length, 0, '不能远程见面');
const once = n.completedEvents.length;
for (let i = 0; i < 10; i++) applyNPCTimeline(n);
assert.equal(n.completedEvents.length, once);
for (let i = 0; i < 3 * 24; i++) advance(false);
assert.equal(n.location, 'tiandou');
assert.equal(n.stage, 'advanced');
assert.ok(n.rings.length >= 3, '小舞自主凝聚魂环');
const worldSnapshot = JSON.stringify(s.world),
  levelSnapshot = n.level;
TestGame.roundTripSave();
assert.equal(JSON.stringify(s.world), worldSnapshot);
assert.equal(s.npcs.xiaowu.level, levelSnapshot);
assert.equal(s.social[0], s.npcs.xiaowu, '读档恢复同一状态引用');
// 约定改变毕业路线；触发条件、履约关系与旅行时间均由规则判定。
n = worldScene(6, 'glazed');
for (let i = 0; i < 24 * 5; i++) advance(false);
s.location = 'nuoding';
n.favor = 69;
assert.equal(proposeXiaoWuRoute(), false);
n.favor = 80;
assert.ok(proposeXiaoWuRoute());
s.event = null;
while (s.age < 12) advance(false);
assert.equal(n.route, 'player_sect');
assert.equal(n.travel.to, 'tiandou');
advance(false);
advance(false);
assert.equal(n.location, 'tiandou');
assert.equal(npcQuest(n).kind, 'supply');
assert.equal(beginNPCQuest(n), false);
// 未被玩家选择的“模型提议”不能自动执行任何背包、金币或组队变化。
n = worldScene();
s.location = 'nuoding';
const beforeGold = s.gold;
n.dialogueProposal = { intent: 'offer_party', expires: s.world.tick + 2 };
assert.equal(s.party, null);
assert.equal(s.gold, beforeGold);
assert.equal(acceptNPCProposal('xiaowu'), false, '关系不足依然不能邀请');
// 不合法年限在开始战斗和开始吸收两条入口都拒绝。
s.level = 10;
s.hp = hpMax();
s.mp = mpMax();
assert.equal(startBattle('hunt', 'titan', 0), false);
s.pendingRing = { beastId: 'titan', years: 400, tier: 0 };
assert.equal(startAbsorption('ring'), false);
s.pendingRing = null;
s.level = 50;
s.location = 'forest';
s.rings = BASE_YEARS.slice(0, 4).map((years) => ({ beastId: 'snake', years, tier: 1 }));
assert.equal(startBattle('hunt', 'titan', 0), false, '7700 年档仍不足万年');
assert.ok(startBattle('hunt', 'titan', 1));
s.battle = null;
// 每种魂兽、六种定位、每个预算档的本地技能必须通过同一个验证器。
for (const years of [50, 100, 500, 1000, 3000, 10000, 50000, 100000])
  for (const type of Object.keys(TYPES))
    for (const beast of BEASTS) {
      const context = {
        kind: 'ring',
        years,
        spiritType: type,
        beastName: beast.name,
        beastEffect: beast.effect,
      };
      const skill = SoulSkillRules.fallback(context);
      assert.ok(
        skill && SoulSkillRules.validate(skill, context).ok,
        beast.id + '/' + type + '/' + years,
      );
      assert.ok(skill.spent <= skill.budget);
    }
const context = {
  kind: 'ring',
  years: 1000,
  spiritType: '强攻',
  beastName: '金刚虎',
  beastEffect: 'break',
};
const good = SoulSkillRules.fallback(context);
assert.equal(
  SoulSkillRules.validate(
    { ...good, effects: [{ type: 'execute_code', target: 'enemy', value: 1, turns: 1 }] },
    context,
  ).ok,
  false,
);
assert.equal(
  SoulSkillRules.validate(
    { ...good, effects: [{ type: 'damage', target: 'enemy', value: 999, turns: 1 }] },
    context,
  ).ok,
  false,
);
assert.equal(SoulSkillRules.validate({ ...good, cost: 0 }, context).ok, false);
assert.equal(
  SoulSkillRules.validate(
    { ...good, effects: [{ type: 'damage', target: 'enemy', value: 1, turns: 1 }] },
    { ...context, pureSupport: true },
  ).ok,
  false,
);
assert.ok(SoulSkillRules.budget(1500) > SoulSkillRules.budget(550));
// 无模型时立即定型；序列化、升级和后续战斗不能改写技能。
n = worldScene();
s.location = 'nuoding';
s.level = 10;
s.pendingRing = { beastId: 'wolf', years: 400, tier: 1 };
assert.ok(startAbsorption('ring'));
const encounters = s.encounterCount;
TestGame.withRandom(0, () => {
  while (s.absorption) absorptionStep();
});
assert.equal(s.encounterCount, encounters);
assert.ok(s.rings[0].generatedSkill);
const skillJSON = JSON.stringify(s.rings[0].generatedSkill);
const skillId = s.rings[0].skillId;
beginSoulSkillGeneration(s.rings[0], 'ring');
assert.equal(s.rings[0].skillId, skillId);
TestGame.roundTripSave();
assert.equal(JSON.stringify(s.rings[0].generatedSkill), skillJSON);
// 真实魂技战斗扣精力、进入冷却、造成伤害。
s.hp = hpMax();
s.mp = mpMax();
assert.ok(startBattle('spar'));
s.battle.max = s.battle.hp = 1e7;
s.battle.nextMove = 'charge';
const enemyHP = s.battle.hp,
  mp = s.mp,
  cost = ringSkill(s.rings[0], 0).cost;
TestGame.withRandom(0, () => {
  assert.ok(combat('skill', 0));
  assert.ok(s.battle.hp < enemyHP);
  assert.equal(s.mp, mp - cost);
  assert.ok(s.battle.cd.ring0 > 0);
});
s.battle = null;
const bone = grantBone(1000, '月华灵鹿', 'rightLeg', 'deer');
bone.absorbed = true;
beginSoulSkillGeneration(bone, 'bone');
s.equipped.rightLeg = bone.id;
assert.equal(boneSkill(bone).effect, 'generated');
assert.ok(bone.generatedSkill.effects.some((effect) => effect.type === 'heal'));
// 存在未完成请求时读档：一次本地定型，不发重复请求。
s.rings[0].generatedSkill = null;
s.rings[0].skillStatus = 'pending';
normalizeCurrentSave();
assert.equal(s.rings[0].skillStatus, 'ready');
// 旧 30 次日历的比例、年龄、物品与未出发款项。
n = worldScene();
s.rulesRev = 7;
s.age = 13;
s.yearStep = 15;
s.rings = [{ beastId: 'titan', years: 400, tier: 1 }];
s.party = { members: [{ npcId: 'removed-npc', paid: 40, credit: 0 }] };
const goldBefore = s.gold;
normalizeCurrentSave();
assert.equal(s.age, 13);
assert.equal(s.yearStep, 12);
assert.equal(s.gold, goldBefore + 40);
assert.equal(s.rings[0].beastId, 'ape');
assert.equal(s.rings[0].years, 400);
assert.equal(s.npcs.xiaowu.location, 'sotuo');
assert.ok(s.npcs.xiaowu.level > 25);
assert.equal(s.social.length, CHARACTER_LIST.length);
assert.ok(s.rings[0].legacySkill);
const unchanged = JSON.stringify(s);
normalizeCurrentSave();
assert.equal(JSON.stringify(s), unchanged);
console.log(
  'WORLD / SKILLS PASS: 24半月、离屏成长、里程碑、人生分支、魂兽年限、技能预算/定型/执行、旧档迁移',
);
