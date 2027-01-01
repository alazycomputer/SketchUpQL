import fs from 'node:fs';
import {createVff} from 'openskp';
import rhino from 'rhino3dm';
import {MeshoptSimplifier as opt} from 'meshoptimizer';
// The layer indices, camera positions and millimetre scale are specific to the original village.
const input = process.argv[2];
if (!input) throw Error('Usage: node tools/convert-village.mjs <original-village.3dm>');
await opt.ready;
const r=await rhino();
const file=r.File3dm.fromByteArray(fs.readFileSync(input));
const layers=file.layers(), materialTable=file.materials(), objects=file.objects();
const scale=1/25.4, inch=p=>p.map(v=>v*scale);
const b=createVff({guidSeed:20261225,saveTime:1798200000,definitionTime:1798200000});
const tags=new Map(),paints=new Map(),objectsOut=[],counts={},defs=new Map();
let total=0, skipped=0, written=0,source=0;
const rgb=c=>[c.r,c.g,c.b];
for(let i=0;i<layers.count;i++){
 const l=layers.get(i);
 if(!l.visible||!i||i===3)continue;
 const color=rgb(l.color);
 tags.set(i,b.addLayer(l.name,{color:color.some(Boolean)?color:[134,153,142]}));
}
function collect(geometry){
 const kind=geometry.constructor.name;
 const meshes=kind==='Brep'?Array.from({length:geometry.faces().count},(_,j)=>geometry.faces().get(j).getMesh(r.MeshType.Render)):[kind==='Mesh'?geometry:geometry.getMesh(r.MeshType.Render)];
 const pts=[],keys=new Map(),indices=[];
 const tri=(a,b,c)=>{if(a!==b&&a!==c&&b!==c)indices.push(a,b,c)};
 for(const mesh of meshes){
 const vs=mesh.vertices(),fs=mesh.faces(),local=[];
 for(let i=0;i<vs.count;i++){
  const v=vs.get(i),k=v.map(x=>Math.round(x*100000)).join();
  if(!keys.has(k)){keys.set(k,pts.length);pts.push(v)}
  local.push(keys.get(k));
 }
 for(let i=0;i<fs.count;i++) {
  const [a,b,c,d]=fs.get(i).map(x=>local[x]);tri(a,b,c);if(d!==c)tri(a,c,d);
 }
 }
 return {pts,indices};
}
for(let i=0;i<objects.count;i++){
 const o=objects.get(i),a=o.attributes(),layer=a.layerIndex;
 if(!tags.has(layer))continue;
 const mat=materialTable.get(a.materialIndex),color=rgb(mat.diffuseColor),mk=color.join()+'_'+mat.transparency;
 if(!paints.has(mk))paints.set(mk,b.addMaterial(mat.name+' '+(paints.size+1),[...color,255],{opacity:1-mat.transparency}));
 const material=paints.get(mk);
 const {pts,indices}=collect(o.geometry());
 const name=a.name||layers.get(layer).name;
 let idx=new Uint32Array(indices);
 source+=idx.length/3;
 if(idx.length>3*65){
   const pos=Float32Array.from(pts.flat());
   const factor=layer===34?.13:layer===18?.12:layer===17?.035:layer===32?.36:layer===33?.75:layer===29?.28:.32;
   const n=3*Math.max(48,Math.floor(idx.length/3*factor));
   const [simp]=opt.simplify(idx,pos,3,n,layer>=32?.006:.032,layer===32||layer===33?['LockBorder']:['Permissive']);
   idx=simp;
   if(idx.length>n*2 && (layer===18||layer===34||layer===24||layer===29)){
    const [sloppy]=opt.simplifySloppy(new Uint32Array(indices),pos,3,null,n,.012);
    if(sloppy.length>n*.65 && sloppy.length<idx.length)idx=sloppy;
   }
 }
 const faces=[];const keys=new Set();
 for(let j=0;j<idx.length;j+=3){
   const a=idx[j],b=idx[j+1],c=idx[j+2],k=[a,b,c].sort((a,b)=>a-b).join();
   if(keys.has(k))continue;
   keys.add(k);
   const u=pts[b].map((v,i)=>v-pts[a][i]),v=pts[c].map((v,i)=>v-pts[a][i]);
   if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-9)faces.push([a,b,c]);
 }
 if(!faces.length)throw Error('empty '+i+name);
 const origin=pts[faces[0][0]];
 const local=pts.map(p=>inch(p.map((v,j)=>v-origin[j])));
 const key=faces.length<=100?mk+'|'+faces.map(f=>f.map(j=>local[j].map(v=>Math.round(v*1000))).join()).join(';'):i;
 let def=defs.get(key);
 if(!def){
   if(!process.env.STATS)def=b.addComponentDefinition(name+' #'+(i+1),d=>{
     const options={material,backMaterial:material};
     for(const f of faces){
      try{d.addFace(f.map(j=>local[j]),options);written++}
      catch(err){if(++skipped<4)console.log(i,name,err.message);if(skipped>50)throw err}
     }
   });
   else def={};
   defs.set(key,def);
 }
 total+=faces.length;
 counts[layer]=(counts[layer]||0)+faces.length;
 objectsOut.push([def,{name,layer:tags.get(layer),translation:inch(origin)}]);
 if(i%100===0&&!process.env.STATS)console.log(i,total,Math.round(process.memoryUsage().rss/1e6)+' MB');
}
console.log({source,total,written,skipped,placements:objectsOut.length,defs:defs.size,tags:tags.size,paints:paints.size,counts});
if(process.env.STATS)process.exit();
for(const obj of objectsOut)b.addInstance(...obj);
function scene(name,target,offset,height,hide=[]){
 const eye=target.map((x,i)=>x+offset[i]);
 const options={perspective:false,orthoHeight:height*scale,hiddenLayers:hide.map(i=>tags.get(i)).filter(Boolean)};
 b.addScene(name,inch(eye),inch(target),[0,0,1],options);
 if(name==='Village')b.setCamera(inch(eye),inch(target),[0,0,1],options);
}
scene('Village',[1.5,1,8],[32,-68,35],55);
scene('River valley',[.5,36.5,26],[25,-231,140],180);
scene('House and garden',[5,3,8],[22,-55,19],25);
scene('West gate',[-30,-5,4],[-43,-24,18],19);
scene('On the street',[1,-5,2.7],[14,-37,9],12);
scene('Under the roof',[5,4,7],[18,-30,22],21,[4,5,27]);
scene('Site plan',[2,4,0],[0,-.001,130],69,[18,34]);
console.time('encode');
const bytes=b.toBytes();console.log('SKP bytes',bytes.length);console.timeEnd('encode');
fs.mkdirSync('dist', {recursive:true});
fs.writeFileSync('dist/Japanese-Village.skp',bytes);
