import assert from 'node:assert/strict';
import test from 'node:test';
import { folly, PLACE, WALLS } from './folly.mjs';
import { inside } from './shape.mjs';
import { sheet } from './sheet.mjs';
test('the player gets in through the doorway and not through a wall', () => {
  const blocked=(x:number,y:number)=>WALLS.some(r=>inside(r,PLACE[0]+x,PLACE[1]+y));
  for(let y=-6;y<=0;y+=.1) for(const x of [2.05,2.4,2.75]) assert.equal(blocked(x,y),false);
  for(const x of [-5,-4,-3,-2,0,1.5,4.5,5.5]) assert.equal(blocked(x,-5),true);
  for(const fine of [true,false]) {
    const s=sheet(...PLACE);folly(s,...PLACE,fine);const h=s.heap.solid;
    assert.ok(h.index.length/3 < (fine?25000:2000));
    assert.ok(h.at.every(Number.isFinite));
    // No geometry at walking height closes the doorway.
    for(let k=0;k<h.index.length;k+=3){
      const p=h.index.slice(k,k+3).map(i=>h.at.slice(i*3,i*3+3));
      assert.ok(!p.every(v=>v[1]>.2&&v[1]<1.8&&v[0]>2.05&&v[0]<2.75&&Math.abs(v[2]-5)<.3));
    }
  }
});
