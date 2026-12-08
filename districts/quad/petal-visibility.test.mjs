import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {petalGroveVisible} from './petal-visibility.mjs';

test('the far end of a grove remains active even if its first node is distant',()=>{
  const trees=[{point:[0,0]},{point:[140,0]}];
  const view={x:300,z:0};
  assert.equal(petalGroveVisible(trees,view),true);
  assert.equal(petalGroveVisible([...trees].reverse(),view),true);
  assert.equal(petalGroveVisible(trees,{x:360,z:0}),false);
  assert.equal(petalGroveVisible([],view),false);
});

test('visibility agrees with the nearest mapped Quad Yoshino across a Seattle grid',()=>{
  const world=JSON.parse(readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
  const trees=world.trees.filter(node=>{
    const [x,z]=node.point??[];
    const u=(x+16-z-207)*Math.SQRT1_2,v=(x+16+z+207)*Math.SQRT1_2;
    return u>17&&u<160&&v>-7&&v<50&&/yoshino|yedoensis/i.test([node.tags?.species,node.tags?.['species:en']].filter(Boolean).join(' '));
  });
  assert(trees.length>1);
  let recovered=0;
  const reversed=[...trees].reverse();
  for(let x=-400;x<=400;x+=5)for(let z=-600;z<=100;z+=5){
    const view={x,z};
    const expected=Math.min(...trees.map(t=>Math.hypot(x-t.point[0],z-t.point[1])))<220;
    const old=Math.hypot(x-trees[0].point[0],z-trees[0].point[1])<220;
    assert.equal(petalGroveVisible(trees,view),expected);
    assert.equal(petalGroveVisible(reversed,view),expected);
    if(old)assert(expected);
    if(expected&&!old)recovered++;
  }
  assert(recovered>0);
});
