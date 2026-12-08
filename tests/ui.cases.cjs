function click(id, dataset = {}) {
  let b = { id, dataset, disabled: false };
  handlers['document:click']({ target: { closest: () => b } });
}
click('soul-roll');
click('talent-roll');
click('background-roll');
assert.equal($('begin').disabled, false);
assert.match($('roll-result').innerHTML, /固定 24/);
handlers['character-form:submit']({ preventDefault() {} });
assert.equal(s.rulesRev, 9);
assert.ok(!s.absorption);
for (let view of [
  'journey',
  'rings',
  'map',
  'bones',
  'academy',
  'herbs',
  'social',
  'journal',
  'market',
  'world',
  'ai',
]) {
  screen = view;
  render();
  assert.ok(!/NaN|undefined/.test($('main-content').innerHTML), view);
}
let mapTime = s.total;
click('', { mapTown: 'xingluo' });
assert.equal(screen, 'map');
assert.equal(s.mapFocus, 'xingluo');
assert.equal(s.total, mapTime);
assert.match($('main-content').innerHTML, /圣魂村 → 诺丁城/);
click('', { mapTown: 'village' });
assert.match($('main-content').innerHTML, /当地行动/);
click('', { screen: 'herbs' });
click('', { absorbKind: 'plant', absorbKey: 'ginseng' });
assert.ok(s.absorption);
assert.match($('main-content').innerHTML, /炼化进度/);
click('toggle-absorption');
assert.equal(s.absorption.running, false);
click('toggle-absorption');
assert.equal(s.absorption.running, true);
click('cancel-absorption');
assert.equal(s.absorption, null);
assert.equal(s.plants.ginseng, 1);
s.location = 'nuoding';
s.level = 10;
s.gold = 1000;
ensureContacts();
click('', { joinAcademy: 'nuoding' });
assert.equal(s.academy.id, 'nuoding');
screen = 'academy';
render();
assert.match($('main-content').innerHTML, /年度排名/);
assert.match($('main-content').innerHTML, /拟态修炼室/);
let total = s.total;
click('', { academyAction: 'theory' });
assert.equal(s.total, total + 1);
s.event = null;
screen = 'social';
render();
let n = nearbyContacts()[0];
click('', { social: 'chat', npc: n.id });
s.event = null;
click('', { service: 'hire', serviceType: '强攻' });
assert.ok(s.party);
click('dismiss-party');
assert.equal(s.party, null);
let bone = grantBone(1000, '按钮', 'head');
screen = 'bones';
render();
assert.match($('main-content').innerHTML, /开始炼化/);
click('', { equipBone: bone.id });
assert.ok(s.absorption);
click('cancel-absorption');
s.pendingRing = { beastId: 'tiger', years: 280, tier: 0 };
screen = 'rings';
render();
assert.match($('main-content').innerHTML, /待吸收/);
let discardTime = s.total;
click('', { discardRing: 'ask' });
assert.ok($('modal').open);
assert.match($('modal-body').innerHTML, /确认放弃/);
click('', { discardRing: 'confirm' });
assert.equal(s.pendingRing, null);
assert.equal(s.total, discardTime);
assert.equal(s.event, null);
s.pendingRing = { beastId: 'tiger', years: 280, tier: 0 };
click('', { absorbKind: 'ring' });
assert.ok(s.absorption);
click('cancel-absorption');
s.pendingRing = null;
s.hp = hpMax();
s.mp = mpMax();
click('', { action: 'hunt' });
assert.ok($('modal').open);
assert.match($('modal-body').innerHTML, /预计/);
assert.match($('modal-body').innerHTML, /诺丁猎魂林/);
assert.match($('modal-body').innerHTML, /栖息|湿地与林缘/);
assert.doesNotMatch($('modal-body').innerHTML, /冰碧蝎/);
click('', { hunt: 'tiger', tier: '0' });
assert.ok(s.battle);
assert.ok(!$('battle-hud').hidden);
let k = s.knowledge;
click('', { combat: 'observe' });
assert.equal(s.knowledge, k);
assert.match($('battle-hud').innerHTML, /精力/);
assert.ok(!/NaN|undefined/.test($('main-content').innerHTML + $('battle-hud').innerHTML));
let currentIntent = s.battle.intentKnown,
  turn = s.battle.turn;
for (let i = 0; i < 5; i++) render();
assert.equal(s.battle.intentKnown, currentIntent);
assert.equal(s.battle.turn, turn);
guide();
assert.match($('modal-body').innerHTML, /固定 24/);
assert.ok(!/18 \+ 先天|每场前五|必定看破/.test($('modal-body').innerHTML));
assert.ok(timers.some((t) => t.ms === 550));
console.log(
  JSON.stringify({
    status: 'UI PASS',
    views: 8,
    buttons: 'awakening, herbs, absorption, social, academy, bones, rings, combat, guide',
    ids: knownIds.length,
  }),
);

// 商城与停留计时的交互回归。
s.battle = null;
s.event = null;
s.absorption = null;
s.training = null;
s.location = 'tiandou';
s.gold = 100000;
s.hp = hpMax();
s.mp = mpMax();
$('modal').close();
click('shop');
assert.equal(screen, 'market');
assert.match($('main-content').innerHTML, /城市拍卖行/);
let h = s.herbs;
click('', { marketBuy: 'herb', quantity: '5' });
assert.equal(s.herbs, h + 5);
click('', { marketSell: 'herb', itemId: '', quantity: '5' });
assert.equal(s.herbs, h);
let lot = auctionLots()[0];
lot.rivalLimit = 0;
click('', { auction: 'bid', lot: lot.id });
click('', { auction: 'wait', lot: lot.id });
click('', { auction: 'wait', lot: lot.id });
assert.equal(lot.status, 'won');
addPlant('ginseng');
click('', { absorbKind: 'plant', absorbKey: 'ginseng' });
const count = s.encounterCount;
nextEventAt = 0;
assert.equal(ambientTick(Date.now() + 200000), false);
assert.equal(s.event, null);
assert.equal(s.encounterCount, count);
click('cancel-absorption');
s.location = 'nuoding';
s.level = 10;
s.rings = [];
s.hp = hpMax();
s.mp = mpMax();
ensureContacts();
let partner = nearbyContacts()[0];
partner.favor = 80;
partner.rapport = 80;
click('', { invite: 'friend', npc: partner.id });
click('', { hunt: 'tiger', tier: '0' });
assert.ok(s.battle.companion);
click('', { companionStrategy: 'protect' });
assert.equal(s.battle.companion.strategy, 'protect');
assert.match($('main-content').innerHTML, /同行 ·/);
assert.ok(!/NaN|undefined/.test($('main-content').innerHTML));
console.log('商城、拍卖、同行战术和炼化静默 UI PASS');

// New setup and party interactions through the actual event handlers.
s = null;
rolled = null;
rolledBackground = null;
render();
$('soul-mode').value = 'select';
$('chosen-soul').value = String(SPIRITS.find((p) => p.name === '九宝琉璃塔').id);
click('confirm-soul');
$('talent-mode').value = 'custom';
$('custom-talent').value = '15';
click('confirm-custom-talent');
assert.equal(rolled.talent, null);
$('custom-talent').value = '6';
click('confirm-custom-talent');
$('background-mode').value = 'select';
$('chosen-background').value = 'scholar';
click('confirm-background');
assert.equal(draftBackground().id, 'scholar');
$('background-mode').value = 'custom';
$('custom-background-name').value = '<自定义>';
$('custom-background-desc').value = '自己的故事';
$('custom-background-gold').value = '300';
$('custom-background-knowledge').value = '3';
$('custom-background-affiliation').value = 'none';
for (const key of Object.keys(BACKGROUND_MODS)) $('custom-background-' + key).value = '0';
$('custom-background-train').value = '15';
click('confirm-custom-background');
assert.equal(draftBackground().mods.train, 0.15);
assert.match($('background-result').innerHTML, /&lt;自定义&gt;/);
handlers['character-form:submit']({ preventDefault() {} });
assert.equal(s.gold, 300);
assert.equal(s.talent, 6);
assert.equal(background().name, '<自定义>');
assert.ok(!/<option value="1[1-9]">/.test($('chosen-talent').innerHTML));
s.age = 20;
s.world.tick = (20 - 6) * 24;
s.level = 30;
s.rings = [
  { beastId: 'tiger', years: 400, tier: 0 },
  { beastId: 'snake', years: 800, tier: 0 },
];
s.location = 'sotuo';
s.gold = 100000;
s.hp = hpMax();
s.mp = mpMax();
ensureContacts();
screen = 'social';
render();
assert.match($('main-content').innerHTML, /固定小队/);
const companion = s.npcs.xiaowu;
companion.location = 'sotuo';
companion.level = 35;
companion.favor = 80;
companion.rapport = 80;
companion.completedEvents = XIAOWU.timeline.map((event) => event.id);
click('', { invite: 'friend', npc: companion.id });
$('squad-name').value = '星火';
click('', { formSquad: 'true' });
assert.equal(s.squad.name, '星火');
click('', { gatherSquad: 'true' });
assert.equal(partyMembers().length, 1);
for (const type of ['强攻', '防御']) click('', { service: 'hire', serviceType: type });
click('', { npcDetails: companion.id });
assert.match($('main-content').innerHTML, /共同修炼/);
$('modal').close();
click('', { action: 'team-battle' });
assert.match($('modal-body').innerHTML, /极限挑战/);
click('', { teamBattle: 'true', tier: '0' });
assert.equal(s.battle.enemies.length, 3);
click('', { supportTarget: 'all' });
assert.equal(s.battle.supportTarget, 'all');
render();
assert.match($('main-content').innerHTML, /全队 · 仅琉璃魂技/);
click('', { skill: '0' });
assert.ok(s.battle.supportBuffs.length >= 3);
assert.match($('main-content').innerHTML, /力量增幅/);
assert.ok(!/NaN|undefined/.test($('main-content').innerHTML));
const selectedTurn = s.battle.turn;
click('', { enemyTarget: 'enemy-1' });
assert.equal(s.battle.enemyId, 'enemy-1');
assert.equal(s.battle.turn, selectedTurn);
click('', { formationTarget: 'player', formationPosition: 'middle' });
assert.equal(s.battle.playerPosition, 'middle');
assert.equal(s.battle.turn, selectedTurn + 1);
const targetBefore = s.battle.enemyTarget;
for (let i = 0; i < 5; i++) render();
assert.equal(s.battle.enemyTarget, targetBefore);
click('', { combat: 'flee' });
s.event = null;
screen = 'social';
render();
click('', { npcDetails: companion.id });
click('', { joint: 'outing', npc: companion.id });
assert.ok(companion.memories.length);
guide();
assert.match($('modal-body').innerHTML, /×1.00/);
assert.match($('modal-body').innerHTML, /固定小队/);
screen = 'social';
render();
assert.match($('main-content').innerHTML, /data-select-npc="tangsan"/);
assert.match($('main-content').innerHTML, /重要人物 · 26/);
click('', { selectNpc: 'tangsan' });
assert.equal(s.selectedNPCId, 'tangsan');
assert.equal(screen, 'social');
click('', { worldNpc: 'ningrongrong' });
assert.equal(s.selectedNPCId, 'ningrongrong');
assert.equal(screen, 'world');
assert.match($('main-content').innerHTML, /模型可参考的默认人生摘要/);
console.log('V7 UI PASS: background, squad, team fight, all-target support, formation, memories');
