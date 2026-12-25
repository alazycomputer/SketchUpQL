// SPDX-License-Identifier: GPL-3.0-or-later
import {createVff,create,buildInstancedScene} from 'openskp';
import {writeFileSync,mkdirSync} from 'node:fs';

// Dimensions in inches. The deck, screen and frame use repeated definitions.
function box(d,material,x,y,z,w,b,h) {
  const corners = Array.from({length:8},(_,i)=>[x+(i&1?w:0),y+(i&2?b:0),z+(i&4?h:0)]);
  for (const face of [[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])
    d.addFace(face.map(i=>corners[i]),{material,backMaterial:material});
}
const b=createVff();
const palette = {
  Pearl:[232,224,204], Ink:[45,54,56], Cedar:[173,106,62], Honey:[215,159,98],
  Moss:[86,111,80], Linen:[224,202,160], Lake:[50,116,115], Rust:[187,78,45], Stone:[168,163,149]
};
const paint={},tag={};
for (const [name,rgb] of Object.entries(palette)) paint[name]=b.addMaterial(name,[...rgb,255]);
for (const [key,tone] of Object.entries({Foundation:'Stone',Deck:'Cedar',Gallery:'Pearl',Frame:'Ink',Screen:'Honey',Roof:'Lake',Furniture:'Rust',Planters:'Moss'}))
  tag[key]=b.addLayer(key,{color:palette[tone]});
const objects=[];
function part(name,layer,boxes,positions=[[0,0,0]]) {
  const def=b.addComponentDefinition(name,d=>{
    for(const [color,...dims] of boxes) box(d,paint[color],...dims);
  });
  positions.forEach((translation,i)=>objects.push([def,{name:name+(positions.length>1?' '+(i+1):''),layer:tag[layer],translation}]));
}
const row=(n,f)=>Array.from({length:n},(_,i)=>f(i));
part('Travertine plinth','Foundation',[['Stone',-180,-115,-12,360,230,10],['Ink',-173,-110,-2,346,220,2]]);
part('Entry steps','Foundation',[['Pearl',-60,-136,-12,120,20,5],['Pearl',-60,-126,-7,120,11,5]]);
part('Timber board','Deck',[['Honey',0,-115,0,7.75,230,2]],row(45,i=>[-180+8*i,0,0]));
part('Rear wall','Gallery',[['Pearl',-138,72,2,276,8,107],['Cedar',-138,66,2,8,6,107]]);
part('Service core','Gallery',[['Pearl',-138,-40,2,38,105,107],['Ink',-134,-41,6,30,1,81]]);
part('Artwork','Gallery',[['Ink',-58,69,37,92,3,53],['Linen',-56,68,39,88,1,49],['Lake',-54,67,41,47,1,45],['Rust',-6,67,41,36,1,24]]);
part('Post','Frame',[['Ink',-2,-2,2,4,4,107]],[-138,-46,46,138].flatMap(x=>[-66,70].map(y=>[x,y,0])));
part('Roof edge','Roof',[['Ink',-156,-79,109,312,172,3],['Pearl',-158,-82,112,316,178,6],['Ink',-148,-73,118,296,160,1]]);
part('Roof rib','Roof',[['Lake',0,-72,119,1.2,158,1.2]],row(25,i=>[-144+12*i,0,0]));
part('Cedar blade','Screen',[['Cedar',0,0,2,6,1.5,107]],row(20,i=>[131,-30+i*5,0]));
part('Daybed','Furniture',[['Ink',0,0,2,94,31,6],['Linen',-2,-2,8,98,34,9],['Lake',-2,25,17,98,7,17],['Rust',3,17,17,17,8,12],['Rust',72,17,17,17,8,12]],[[-58,21,0]]);
part('Coffee table','Furniture',[['Ink',5,4,2,45,14,10],['Cedar',0,0,12,55,22,3]],[[-38,-20,0]]);
part('Stool','Furniture',[['Cedar',0,0,2,16,16,14],['Rust',-1,-1,16,18,18,4]],[[43,-27,0],[43,2,0]]);
part('Planter','Planters',[['Ink',0,0,2,29,29,17],['Moss',2,2,19,25,25,12],['Moss',7,6,31,15,17,8]],[[-165,-100,0],[118,-100,0],[-165,83,0],[118,83,0]]);
for(const placement of objects)b.addInstance(...placement);
b.addScene('Arrival',[270,-490,170],[0,0,48],[0,0,1],{fov:39});
b.addScene('Interior',[72,-163,54],[-12,30,34],[0,0,1],{fov:44});
b.addScene('Open roof',[300,-376,368],[0,0,36],[0,0,1],{hiddenLayers:[tag.Roof],fov:40});
b.addScene('Plan',[0,0,620],[0,0,0],[0,1,0],{perspective:false,orthoHeight:320,hiddenLayers:[tag.Roof]});
b.setCamera([270,-490,170],[0,0,48],[0,0,1],{fov:39});
const bytes=b.toBytes(),scene=buildInstancedScene(bytes);
if(scene.pages.length!==4 || scene.sceneHierarchy.children.length!==objects.length) throw Error('Incomplete sample');
writeFileSync(new URL('./Cedar-Pavilion.skp',import.meta.url),bytes);
console.log(objects.length,'placements',scene.pages.map(p=>[p.name,p.hiddenLayers]));
if(process.argv.includes('--stress')) {
  const legacy=create(), mat=legacy.addMaterial('Blue',[62,107,140,255]);
  const cube=legacy.addComponentDefinition('Module',d=>box(d,mat,0,0,0,10,10,10));
  for(let i=0;i<1300;i++)legacy.addInstance(cube,{name:'Module '+(i+1),translation:[i%50*13,Math.floor(i/50)*13,0]});
  mkdirSync('tests/native-fixtures',{recursive:true});
  writeFileSync('tests/native-fixtures/grid-2017.skp',legacy.toBytes());
}
