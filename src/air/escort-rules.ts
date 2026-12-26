import { z } from "zod";
import raw from "./escort.json" with { type: "json" };
const n=z.number().positive();
export const escort=z.object({delay:n,warning:n,burst:n,damageEvery:n,wear:n,low:n,loses:n,side:n,behind:n,hill:z.tuple([z.number(),z.number()]),quiet:n,downtown:z.tuple([z.number(),z.number(),z.number(),z.number()]),radio:z.string()}).parse(raw);
export interface Escort { began:number|null; low:number; fired:number; phase:"none"|"wait"|"first"|"second"|"burst"|"hits"|"lost" }
export const fresh=():Escort=>({began:null,low:0,fired:-Infinity,phase:"none"});
export const safeFire=(x:number,y:number):boolean=>Math.hypot(x-escort.hill[0],y-escort.hill[1])>=escort.quiet&&!(x>=escort.downtown[0]&&y>=escort.downtown[1]&&x<=escort.downtown[2]&&y<=escort.downtown[3]);
export const escorted=(s:Escort,t:number,dt:number,p:{stolen:boolean;fighter:boolean;air:boolean;allowed:boolean;lift:number;x:number;y:number;airport:boolean})=>{
 if(!p.allowed||!p.stolen)return {state:fresh(),radio:false,burst:false,damage:false,police:false};
 if(!p.air)return {state:{...s,phase:"lost" as const},radio:false,burst:false,damage:false,police:p.airport&&s.began!==null};
 const began=s.began??t,low=p.lift<escort.low?s.low+dt:0,age=t-began-escort.delay;
 const phase:Escort['phase']=s.phase==="lost"||low>=escort.loses?"lost":age<0?"wait":!p.fighter||age<escort.warning?"first":age<escort.warning*2?"second":age<escort.warning*2+escort.burst?"burst":"hits";
 const shoot=p.fighter&&safeFire(p.x,p.y),damage=phase==="hits"&&shoot&&t-s.fired>=escort.damageEvery;
 return {state:{began,low,phase,fired:damage?t:s.fired},radio:(phase==="first"||phase==="second")&&phase!==s.phase,burst:phase==="burst"&&shoot,damage,police:false};
};
