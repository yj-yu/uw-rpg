// Regression for the UW Campus Time Capsule, using the actual module.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const {LORE,RALLIES,routeProg,nextRallyCard,matchesCodexCard,codexMilestones}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const rally=RALLIES.find(r=>r.id==='hidden-campus-history');
assert.ok(rally);
assert.match(rally.story,/Fictional activity/);
assert.deepEqual(rally.stops,['suzzallo-facade-scholars','allen-fossil-cast','mary-gates-physics-past']);
const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
assert.deepEqual(cards.map(c=>c.place),['Suzzallo Library','Allen Library','Mary Gates Hall']);
assert.equal(new Set(LORE.map(c=>c.id)).size,LORE.length);
assert.equal(new Set(RALLIES.map(r=>r.id)).size,RALLIES.length);
const landmarks=cards.map(c=>({name:c.place}));
const stamps={'legacy-unknown-id':true};
for (const card of cards) {
 assert.equal(nextRallyCard(rally,stamps,landmarks),card);
 assert.ok(matchesCodexCard(card,stamps,true,card.title,'ready','all'));
 assert.ok(card.options[card.answer]);
 assert.equal(new URL(card.source).protocol,'https:');
 stamps[card.id]=true;
 assert.ok(matchesCodexCard(card,stamps,false,'','collected','all'));
}
assert.equal(routeProg(rally,stamps),3);
assert.equal(nextRallyCard(rally,stamps,landmarks),null);
assert.equal(nextRallyCard(rally,{},[]),null);
assert.equal(nextRallyCard(rally,{},landmarks.slice(1)),cards[1]);
assert.ok(codexMilestones(stamps).find(m=>m.name==='First completed quest').complete);
assert.equal(stamps['legacy-unknown-id'],true);
console.log('UW Campus Time Capsule regression passed');
