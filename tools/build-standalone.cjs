// Create a private, self-contained local review file with the exact SKP embedded.
const fs=require('fs'), esbuild=require('esbuild');
const read=p=>fs.readFileSync(p,'utf8');
const encoded=p=>fs.readFileSync(p).toString('base64');
(async()=>{
const worker=read('Assets/skp-worker.bundle.js');
const bundle=await esbuild.build({
 entryPoints:['Assets/viewer.js'],format:'iife',bundle:true,minify:true,write:false,target:'chrome120',
 plugins:[{name:'local',setup(build){
 build.onLoad({filter:/skp-reader\.js$/},({path})=>({
  contents:read(path).replace("type:'module'","type:'classic'").replace("'./skp-worker.bundle.js'",()=>`URL.createObjectURL(new Blob([${JSON.stringify(worker)}], {type:'text/javascript'}))`),loader:'js'
 }));
 build.onLoad({filter:/viewer\.js$/},({path})=>({
  contents:read(path).replace(/    const testModel =[\s\S]*?t\('openInExplorer'\)\);/,`
    $('openSnippet').hidden=true;
    const binary = atob(document.getElementById('skp-bytes').textContent.trim());
    const bytes = new Uint8Array(binary.length);
    for (let i=0;i<binary.length;i++) bytes[i] = binary.charCodeAt(i);
    const url=URL.createObjectURL(new Blob([bytes]));
    loadModel({url,filename:'Japanese Village · SketchUpQL'}).then(()=>{
      URL.revokeObjectURL(url);
      if (innerWidth > 960) $('viewsTab').click();
      $('savedViews').querySelector('button')?.click();
    });
  `),loader:'js'
 }));
 }}]
});
const html=read('Assets/viewer.html')
.replace("script-src 'self'; worker-src 'self'","script-src 'unsafe-inline'; worker-src blob:")
.replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+read('Assets/viewer.css')+'</style>')
.replace(/<script type="module"[\s\S]*?<\/script>/,'')
.replaceAll('src="sketchupql-mark.svg"','src="data:image/svg+xml;base64,'+encoded('Assets/sketchupql-mark.svg')+'"')
.replace('</body>',()=>'<script id="skp-bytes" type="application/octet-stream">'+encoded('Samples/Japanese-Village.skp')+'</script><script>'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></body>');
fs.mkdirSync('dist', {recursive:true});
fs.writeFileSync('dist/Japanese-Village-3D.html',html);
})();
