/** Strathcona's Folly, Stephen Brathwaite. OSM node 5772089233 (1992),
 * https://www.openstreetmap.org/node/5772089233; City art search/strathconas-folly
 * lists 1995, collection 1992-0012. Place converted with frame.ts/bent.ts.
 * Proportions from SimonP, CC BY-SA 3.0, Wikimedia File:Strathcona ruins.jpg,
 * local bank/ref-folly.jpg; reference only, never a texture.
 * Unseen rear layout, orientation and exact dimensions are guesses. The face is
 * invented. Ground from cached t34_14_6; interpretation, not a survey.
 */
import { frameOf, pen } from './classic.mjs';
import { standing } from './standing.mjs';
export const PLACE = [1844.35, 773.63];
const FRAME = frameOf(0, PLACE), rect = (a,b,c,d) => [[a,b],[c,b],[c,d],[a,d]];
const curve = (length, height, steps=32) => Array.from({length:steps+1},(_,k)=>[length*k/steps,height(k/steps)]);
const FRONT = [
 {a:[-6,-5],b:[2,-5],tops:curve(8,t=>1.1+1.5*(1-t)**5+1.7*t**6),holes:[[6.55,7.25]]},
 {a:[3.5,-5],b:[7,-5],tops:curve(3.5,t=>.55+2.45*(1-t)**2.4),holes:[[.65,1.35]]},
];
const SIDES = [{a:[-6,-5],b:[-6,3.5],tops:curve(8.5,t=>.55+.25*(1-t)**2)}, {a:[-6,3.5],b:[-2,3.5],tops:[[0,.5],[4,.5]]}];
const SLABS = [ {a:[-4,0],b:[-1,0],tops:curve(3,t=>2.65-1.9*t**.65)}, {a:[-4,0],b:[-4,2.5],tops:curve(2.5,t=>2.65-.55*Math.sin(t*Math.PI))}, {a:[-.5,1],b:[1,1],tops:curve(1.5,t=>.5+1.2*t*t)} ];
const POSTS = [[-.2,-1,3.45,.29],[2,-1,3.45,.29],[-3,3,2.25,.23],[-.7,3,2.25,.23],[-5,2,2.8,.2],[-5,4,3.1,.22],[-2,1,1.95,.22],[.5,3.5,2.55,.19],[3,2,1.6,.26],[4.5,3,2.3,.23]];
const footprint=({a,b},half=.31)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(b[1]-a[1])/l*half,(a[0]-b[0])/l*half];return [[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]].map(FRAME.place).map(p=>p.slice(0,2));};
export const WALLS = [...FRONT,...SIDES,...SLABS].map(w=>footprint(w));
WALLS.push(...POSTS.map(([x,y,,r])=>rect(x-r-.12,y-r-.12,x+r+.12,y+r+.12).map(FRAME.place).map(p=>p.slice(0,2))),footprint({a:[-3,-2.7],b:[-1.3,-2.7]},.4));
export const folly = (s,x,y,detail) => {
 const d=pen(s,FRAME), pale=[.58,.58,.53], mortar=[.32,.33,.29];
 const bar=(a,b,w,h=w,tone=pale,look='concrete')=>s.bar(FRAME.place(a),FRAME.place(b),w,look,[0,0,1],h,tone);
 const sand=Array.from({length:40},(_,k)=>{const t=k*Math.PI/20;return [(.96+.025*Math.sin(k*2.7))*9*Math.cos(t)+.5,(.97+.025*Math.sin(k*1.9))*7*Math.sin(t)-.4];});
 d.lid(sand,.025,'floor',[.59,.53,.41]);
 // A thin irregular outer skirt drops into the grass, softening the sand boundary.
 sand.forEach((p,k)=>{const q=sand[(k+1)%sand.length],out=v=>[.5+(v[0]-.5)*1.035,-.4+(v[1]+.4)*1.035,0];d.face([[...p,.025],[...q,.025],out(q),out(p)],[0,0,1],'floor',[.49,.48,.35]);});
 const high=(tops,u)=>{const k=Math.max(1,tops.findIndex(p=>p[0]>=u));const [a,b]=[tops[k-1],tops[k]];return a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]);};
 let seed=92;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(const w of [...FRONT,...SIDES,...SLABS]){
  const {a,b,tops,holes=[]}=w,l=Math.hypot(b[0]-a[0],b[1]-a[1]),way=[(b[0]-a[0])/l,(b[1]-a[1])/l],n=[way[1],-way[0]],at=(u,z)=>[a[0]+way[0]*u,a[1]+way[1]*u,z];
  const cuts=[0,...holes.flat(),l];
  for(let k=1;k<cuts.length;k++){
   const u=cuts[k-1],v=cuts[k],over=holes.some(([p,q])=>u>=p&&v<=q),profile=[[u,high(tops,u)],...tops.filter((p,k)=>p[0]>u&&p[0]<v&&(detail||k%4===0)),[v,high(tops,v)]].map(([p,z])=>[p-u,z]);
   standing(d,at(u,0),at(v,0),.27,profile,{foot:over?.8:0,look:'concrete',tone:SLABS.includes(w)?pale:mortar});
   if(over)bar(at(u-.15,.89),at(v+.15,.89),.65,.22);
  }
  if(SLABS.includes(w))continue;
  if(detail) for(const side of [-1,1]){
   let z=.02;
   while(z<3){const height=.12+random()*.23;let u=0;
    while(u<l-.01){const end=Math.min(l,u+.2+random()*.6),top=Math.min(z+height-.015,high(tops,u),high(tops,end));
     if(top>z+.04&&!holes.some(([p,q])=>end>p-.12&&u<q+.12&&z<1.02)){
      const gray=random(),tone=[.36+gray*.20,.37+gray*.18,.32+gray*.16],out=.29+random()*.03;
      const low=z+random()*.025, head=Math.max(low+.035,top-random()*.025),chip=.012+random()*.025;
      const outline=[[u+.008+chip,low],[end-.008-chip,low],[end-.008,low+chip],[end-.008,head-chip],[end-.008-chip,head],[u+.008+chip,head],[u+.008,head-chip],[u+.008,low+chip]];
      const point=([v,h],depth)=>[a[0]+way[0]*v+n[0]*side*depth,a[1]+way[1]*v+n[1]*side*depth,h];
      d.face(outline.map(p=>point(p,out)),[n[0]*side,n[1]*side,0],'granite',tone);
      outline.forEach((p,k)=>{const q=outline[(k+1)%outline.length];d.face([point(p,.265),point(q,.265),point(q,out),point(p,out)],[n[0]*side,n[1]*side,1],'granite',tone);});
     }u=end;
    }z+=height;
   }
  }
 }
 // Exposed sawn concrete edge on the tall right fragment.
 bar([3.5,-5,0],[3.5,-5,3],.57,.20);
 // Round coping on corner piers and the low left wall.
 for(const [u,h] of [[-6,2.6],[2,2.8],[3.5,2.9]]){
  d.turned([u,-5],[[.30,h-.08],[.36,h],[.36,h+.1],[.29,h+.18],[0,h+.18]],detail?16:6,'granite',pale);
 }
 for(let k=0;k<8;k++)bar([-6,-4.6+k, .78],[-6,-3.65+k,.78],.55,.22);
 for(let k=0;k<POSTS.length;k++){
  const [a,b,h,r]=POSTS[k];
  d.turned([a,b],[[r*1.3,0],[r*1.3,.15],[r,.24],[r*.92,h-.12],[r*1.08,h-.12],[r*1.08,h],[0,h]],detail?20:6,'concrete',pale);
  if(k===4||k===5)bar([a-.32,b,h+.08],[a+.32,b,h+.08],.64,.16);
 }
 bar([-.65,-1,3.55],[2.45,-1,3.55],.65,.3);
 bar([-.72,-1,3.75],[2.52,-1,3.75],.8,.12);
 // Raised frame, invented face and paired volutes; face points towards the entrance.
 bar([.25,-1,4.23],[1.55,-1,4.23],.3,.95,[.40,.41,.37]);
 for(const u of [.2,1.6])bar([u,-1,3.85],[u,-1,4.9],.18);
 bar([.12,-1,4.9],[1.68,-1,4.9],.24,.14);
 if(detail){
  d.turned([.9,-1.22],[[0,4.04],[.22,4.1],[.28,4.45],[.19,4.7],[0,4.76]],16,'granite',pale);
  bar([.65,-1.48,4.5],[1.15,-1.48,4.5],.12,.08);
  bar([.9,-1.5,4.47],[.9,-1.58,4.23],.10,.13);
  bar([.77,-1.49,4.14],[1.03,-1.49,4.14],.10,.06);
  for(const u of [-.05,1.85])for(let k=0;k<12;k++){const a=k/12*Math.PI*2,b=(k+1)/12*Math.PI*2;bar([u+.17*Math.cos(a),-1,4.06+.23*Math.sin(a)],[u+.17*Math.cos(b),-1,4.06+.23*Math.sin(b)],.10);}
 }
 // Semicircular rear arch, supported by posts 2 and 3, with a large keystone.
 const steps=detail?24:10;
 for(let k=0;k<steps;k++){const a=k/steps*Math.PI,b=(k+1)/steps*Math.PI;bar([-1.85+1.15*Math.cos(a),3,2.25+1.15*Math.sin(a)],[-1.85+1.15*Math.cos(b),3,2.25+1.15*Math.sin(b)],.42,.30);}
 bar([-1.85,3,3.2],[-1.85,3,3.65],.5,.4);
 // Simple stone bench within the court.
 for(const u of [-2.8,-1.5])bar([u,-2.7,0],[u,-2.7,.4],.28);
 bar([-3,-2.7,.48],[-1.3,-2.7,.48],.7,.16);
};
