import { test } from "node:test";
import assert from "node:assert/strict";
import { available, rotored, watch, rotor } from "./rotor-rules.ts";
const start = { vx: 20, vy: 0, up: 0, z: 80, pitch: 0, broken: false };
test("a helicopter hovers, keeps momentum and tilts forward", () => {
 const m=rotored(start,{ahead:0,side:0,up:0,face:0},0,1); assert.equal(m.z,80);assert.ok(m.vx>0&&m.vx<20);
 assert.ok(rotored(start,{ahead:1,side:0,up:1,face:0},0,1).pitch<0);
});
test("a hard rooftop landing breaks the helicopter, not its occupants",()=>{assert.equal(rotored({...start,z:10.1,up:-20},{ahead:0,side:0,up:-1,face:0},10,0.1).broken,true)});
test("children cannot take helicopters or be hunted, and old and solar cities have none",()=>{for(const style of ["today","cyberpunk","old","solarpunk"]) assert.equal(available(style,true,true),false);assert.equal(available("cyberpunk",false,true),true);assert.equal(available("cyberpunk",false),false)});
test("police arrive after 35 seconds and roofs hide the player",()=>{
 const s={since:null,phase:"wait" as const,hurt:null}, t={leaves:3,out:true,hidden:false,allowed:true,hit:false,far:1000};const a=watch(s,0,t);assert.equal(watch(a,34,t).sees,false);assert.equal(watch(a,35,t).sees,true);assert.equal(watch(a,35,{...t,hidden:true}).sees,false);assert.equal(watch(a,35,{...t,far:69}).sees,false);const hurt=watch(a,36,{...t,hit:true});assert.equal(hurt.phase,"retreat");assert.equal(watch(hurt,36+rotor.hunt.retreat,t).phase,"landed");
});
test("both helicopter distances stay below four thousand triangles", async()=>{const {rotorShape}=await import("./rotor-shape.ts");const m=rotorShape("#ffffff");let triangles=0;m.whole.traverse(o=>{if('geometry'in o){const g=o.geometry as import('three').BufferGeometry;triangles+=(g.index?.count??g.attributes.position.count)/3;}});assert.ok(triangles<4000,`${triangles} triangles`)});
