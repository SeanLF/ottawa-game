/** Strathcona's Folly, Stephen Brathwaite. OSM node 5772089233 (1992),
 * https://www.openstreetmap.org/node/5772089233; City art search/strathconas-folly
 * lists 1995, collection 1992-0012. Place converted with frame.ts/bent.ts.
 * Proportions from SimonP, CC BY-SA 3.0, Wikimedia File:Strathcona ruins.jpg,
 * requested as a 1280 px thumbnail; reference only, no photographic textures.
 * Unseen rear layout, orientation, exact dimensions and simplified face ornament
 * are guesses. Ground from cached t34_14_6; this is an interpretation, not a survey.
 */
import { column, frameOf, pen } from './classic.mjs';
import { standing } from './standing.mjs';
import { vault } from './extras.mjs';
export const PLACE = [1844.35, 773.63];
const FRAME = frameOf(0, PLACE);
// Shared wall footprints and heights. The two tall doorway jambs leave 1.8 m clear.
const PIECES = [
  [-6,-5, 1,-5, [[0,2.5],[1,2.4],[2,1],[5,0.65],[7,2.4]]],
  [1,-5, 2,-5, [[0,2.4],[1,2.4]]],
  [3.8,-5, 6,-5, [[0,2.4],[0.7,2.5],[1.5,1.3],[2.2,0.6]]],
  [-6,-5,-6,3, [[0,2.5],[2,1.1],[5,0.6],[8,1.5]]],
  [-6,3,-2,3, [[0,1.5],[1,1.1],[4,0.55]]],
  [1,4,6,4, [[0,0.5],[3,0.5],[5,1.3]]],
  [6,4,6,0, [[0,1.3],[2,0.6],[4,0.55]]],
];
const rect = (a,b,c,d) => [[a,b],[c,b],[c,d],[a,d]];
export const WALLS = PIECES.map(([a,b,c,d]) => {
  const l=Math.hypot(c-a,d-b), nx=(d-b)/l*0.27, ny=(a-c)/l*0.27;
  return [[a+nx,b+ny],[c+nx,d+ny],[c-nx,d-ny],[a-nx,b-ny]].map(FRAME.place).map(p=>p.slice(0,2));
});
const POSTS = [[-2,-0.5,3.1],[1,-0.5,3.1],[-3,2,2.5],[0,2,2.8]];
WALLS.push(...POSTS.map(([x,y])=>rect(x-.46,y-.46,x+.46,y+.46).map(FRAME.place).map(p=>p.slice(0,2))));
export const folly = (s,x,y,detail) => {
  const d=pen(s,FRAME), stone=[.49,.47,.40], pale=[.65,.64,.58];
  d.lid(rect(-7,-6,7,5),0.04,'floor',[.62,.55,.42]);
  PIECES.forEach(([a,b,c,e,tops],k)=>{
    standing(d,[a,b],[c,e],.27,tops,{foot:0,look:k%3===0?'masonry:0':'masonry:3',tone:k%3===0?stone:[.55,.52,.46]});
    if(detail) {
      const l=Math.hypot(c-a,e-b), way=[(c-a)/l,(e-b)/l], n=[way[1],-way[0]], w={a:[a,b],way,n,long:l};
      // Small projecting salvaged blocks follow the broken silhouette, never bridge it.
      for(let row=0;row<8;row++) for(let u=.05+(row%2)*.32;u<l-.2;u+=.67){
        const end=Math.min(l-.03,u+.61), z=.04+row*.3;
        const high=(v)=>{const k=Math.max(1,tops.findIndex(t=>t[0]>=v));const [p,q]=[tops[k-1],tops[k]];return p[1]+(q[1]-p[1])*(v-p[0])/(q[0]-p[0]);};
        if(z+.26>Math.min(high(u),high(end)))continue;
        for(const side of [-1,1]) d.block({...w,n:n.map(v=>v*side)},u,end,z,z+.26,.27,.30,'granite',[(row%3)*.025+.43,.43,.38],{top:true});
      }
    }
  });
  for(const [a,b,h] of POSTS) column(d,[a,b],0,h,.24,[0,-1],pale,detail);
  // A salvaged lintel and cornice, with an empty raised frame above it.
  const bar=(a,b,w,h=.2)=>s.bar(FRAME.place(a),FRAME.place(b),w,'granite',[0,0,1],h,pale);
  bar([-2.5,-.5,3.2],[1.5,-.5,3.2],.65,.3);
  bar([-2.6,-.5,3.42],[1.6,-.5,3.42],.8,.12);
  for(const u of [-1.3,.3])bar([u,-.5,3.5],[u,-.5,4.65],.18);
  bar([-1.4,-.5,4.65],[.4,-.5,4.65],.25);
  for(const u of [1.25,3.55])bar([u,-5,0],[u,-5,2.35],.42,.42);
  vault(s,{at:FRAME.place([2.4,-5]),face:90,wide:2.3,deep:.54,from:2.35,rise:.85,thick:.25,look:'granite',tone:pale},detail);
};
