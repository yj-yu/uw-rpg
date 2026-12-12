import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
const load=async path=>import('data:text/javascript;base64,'+Buffer.from(await readFile(new URL(path,import.meta.url))).toString('base64'));
const {LORE,RALLIES,nextRallyCard,routeProg,matchesCodexCard,dailyCampusSpotlight}=await load('../systems/campus-codex.js');
const {CODEX_SITES}=await load('../systems/codex-targets.js');
const route=RALLIES.find(r=>r.id==='campus-project-pitch');
const cards=route.stops.map(id=>LORE.find(c=>c.id===id));
const sites=CODEX_SITES.map(s=>({name:s.name}));
test('new route IDs, source links and mapped exterior targets',()=>{
 assert.equal(new Set(LORE.map(c=>c.id)).size,LORE.length);
 assert.equal(new Set(RALLIES.map(r=>r.id)).size,RALLIES.length);
 assert.equal(cards.length,3);
 assert.equal(new Set(cards.map(c=>c.place)).size,3);
 assert.match(route.story,/Fictional activity/);
 for(const c of cards){assert.ok(sites.some(s=>s.name===c.place));assert.equal(new URL(c.source).protocol,'https:');assert.equal(c.options.length,3);assert.ok(c.options[c.answer]);}
});
test('existing quest progression and unavailable targets',()=>{
 const stamps={};assert.equal(nextRallyCard(route,stamps,[]),null);
 for(const [i,c] of cards.entries()){assert.equal(nextRallyCard(route,stamps,sites),c);assert.equal(routeProg(route,stamps),i);stamps[c.id]=true;}
 assert.equal(routeProg(route,stamps),3);assert.equal(nextRallyCard(route,stamps,sites),null);
 assert.equal(nextRallyCard(route,{},[sites.find(s=>s.name===cards[1].place)]),cards[1]);
});
test('existing codex filters and spotlight do not require new save state',()=>{
 for(const c of cards){assert.equal(matchesCodexCard(c,{},true,c.title,'ready',c.category),true);assert.equal(matchesCodexCard(c,{[c.id]:true},true,'','ready'),false);}
 const before=dailyCampusSpotlight(sites,new Date('2026-12-09T12:00:00Z'));
 assert.ok(before.card);assert.ok(sites.some(s=>s.name===before.card.place));
 // The integrated daily rotation now intentionally includes later cards.
 for(const c of cards){const pool=LORE.filter(x=>x.place===c.place&&x.source&&!x.fiction);const seen=new Set(pool.map((_,i)=>dailyCampusSpotlight([{name:c.place}],new Date(Date.UTC(2026,11,1+i,20))).card.id));assert.ok(seen.has(c.id));}
});
