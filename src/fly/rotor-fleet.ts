import { rotorDamage } from "./rotor-state.ts";
import * as THREE from "three";
import { me, uni } from "../core";
import { toLocal } from "../frame";
import { world } from "../world";
import { young } from "../you/who";
import { shelf } from "../taking/shelf.ts";
import { note } from "../chrome/view";
import type { Site } from "../taking";
import type { Body } from "../games/zombies/gun.ts";
import { GRAVE } from "../taking/grave.ts";
import { plume } from "../plume";
import { rotorShape } from "./rotor-shape";
import { available, rotor, watch, type Watch } from "./rotor-rules.ts";
import type { Fly } from "./flight.ts";

export const rotorFleet = (site: Site) => {
 const scene = site.view?.scene, parked = rotor.kinds.map((row) => { const [x,y]=toLocal(...row.at), model=rotorShape(row.paint); scene?.add(model.whole);return {row,x,y,z:0,model,gone:false,broken:false}; }), police=rotorShape(rotor.kinds[0].paint), lamp=new THREE.SpotLight(0xe9f3ff,0,300,0.22,0.5,1);
 scene?.add(police.whole,lamp,lamp.target); police.whole.visible=false;
 let state:Watch={since:null,phase:"wait",hurt:null}, seen=false, own:typeof parked[number]|null=null, lastZ=0, sinking=0, smoke:ReturnType<typeof plume>|null=null;
 const allowed=(id:string)=>available(world.get().style,young(),id==="police-helicopter") && !me.indoors && world.get().game==="none";
 const nearby=()=>parked.find(p=>!p.gone&&!p.broken&&allowed(p.row.id)&&Math.hypot(me.x-p.x,me.y-p.y)<5&&Math.abs(site.pose().z-p.z)<4);
 const enter=(p:typeof parked[number])=>{rotorDamage.broken=false;p.gone=true;own=p;lastZ=site.pose().z;sinking=0;world.set({ride:"walk",fly:p.row.id as Fly});shelf.gains({model:p.row.id,paint:p.row.paint});};
 return {
 hint:()=>own?"Land to leave the helicopter":nearby()?`Take the ${nearby()?.row.says.toLowerCase()}`:null,
 use:()=>{if(own){if(site.pose().z-(site.above?.top(me.x,me.y)??site.ground(me.x,me.y))>1)return true;Object.assign(own,{x:me.x,y:me.y,z:site.pose().z,gone:false});own=null;world.set({fly:"arms"});return true;}const p=nearby();if(!p)return false;enter(p);return true;},
 called:(model:string)=>{const p=parked.find(p=>p.row.id===model);if(!p)return false;if(!allowed(model)||p.broken){note({symbol:"",says:p.broken?"The helicopter cannot fly.":"That helicopter is not available here."});return true;}Object.assign(p,{x:me.x,y:me.y,z:site.pose().z});enter(p);return true;},
 bodies:():(Body&{flyer:number})[]=>state.phase==="circle"?[{flyer:-7001,x:police.whole.position.x,y:-police.whole.position.z,z:police.whole.position.y-1,face:0,size:2,wide:4}]:[],
 down:(id:number)=>{if(id===-7001)state={...state,hurt:uni.uT.value};},
 step:(dt:number,leaves:number)=>{
 const t=uni.uT.value,pose=site.pose(),far=Math.hypot(me.x-GRAVE.x,me.y-GRAVE.y),out=!me.indoors;
 for(const p of parked){p.z=site.above?.top(p.x,p.y)??site.ground(p.x,p.y);p.model.whole.visible=!p.gone&&available(world.get().style,false,p.row.id==="police-helicopter");p.model.whole.position.set(p.x,p.z,-p.y);}
 if(own&&rotorDamage.broken){own.broken=true;own.gone=false;own.x=me.x;own.y=me.y;own=null;world.set({fly:"arms"});}
 if(rotor.kinds.some(k=>k.id===world.get().fly)&&(!allowed(world.get().fly)||far<rotor.hunt.memorial))world.set({fly:"arms"});
 if(own){if(world.get().fly!==own.row.id)own=null;else {const floor=site.above?.top(me.x,me.y)??site.ground(me.x,me.y),now=pose.z; if(now-floor<0.3&&sinking < -rotor.flight.hard){own.broken=true;own.gone=false;own.x=me.x;own.y=me.y;own=null;world.set({fly:"arms"});note({symbol:"",says:"Hard landing. The helicopter cannot fly."});}sinking=dt>0?(now-lastZ)/dt:0;lastZ=now;}}
 const next=watch(state,t,{leaves,out,hidden:site.above?.covered()??false,allowed:available(world.get().style,young(),true),hit:false,far});state=next;seen=next.sees;
 police.whole.visible=state.phase!=="wait"&&state.phase!=="landed"&&available(world.get().style,young(),true)&&far>=rotor.hunt.memorial;
 if(state.phase==="circle"){const a=t*rotor.hunt.turn;police.whole.position.set(me.x+Math.cos(a)*rotor.hunt.radius,pose.z+rotor.hunt.height,-me.y-Math.sin(a)*rotor.hunt.radius);police.whole.rotation.y=a+Math.PI/2;}
 if(state.phase==="retreat"||state.phase==="landed"){police.whole.position.x+=dt*12;const floor=site.ground(police.whole.position.x,-police.whole.position.z);police.whole.position.y=Math.max(floor,police.whole.position.y-dt*5);if(scene)smoke??=plume(scene,2);smoke?.begin();smoke?.put(new THREE.Matrix4().makeTranslation(...police.whole.position.toArray()),{at:[0,0,0],to:[0,3,0],fume:true},1,floor,0,0);smoke?.end();}
 if(Math.hypot(police.whole.position.x-GRAVE.x,-police.whole.position.z-GRAVE.y)<rotor.hunt.memorial){police.whole.visible=false;seen=false;}
 police.spin(dt);lamp.intensity=seen&&uni.uNight.value>0.02?1200:0;lamp.position.copy(police.whole.position);lamp.target.position.set(me.x,pose.z,-me.y);
 return seen;
 }
 };
};
