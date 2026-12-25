const fs = require('fs');
const esbuild = require('esbuild');

// OpenSKP's instanced result includes scene cameras but omits the document
// camera and version. Retain those from the same parse without a second pass.
const metadata = {
  name: 'skp-document-metadata',
  setup(build) {
    // Use the encoder's browser return type in a bundled CommonJS module.
    build.onLoad({filter: /[\\/]jpeg-js[\\/]lib[\\/]encoder\.js$/}, ({path}) => {
      const source = fs.readFileSync(path, 'utf8');
      if (!source.includes('Buffer.from(byteout)')) throw Error('Review the JPEG browser adapter');
      return {contents:source.replace('Buffer.from(byteout)', 'new Uint8Array(byteout)'), loader:'js'};
    });
    build.onLoad({filter: /[\\/]openskp[\\/]dist[\\/]index\.mjs$/}, ({path}) => {
      const source = fs.readFileSync(path, 'utf8');
      const call = 'return buildInstancedSceneFromParsed(parseToRaw(buffer, options), options);';
      if (!source.includes(call)) throw Error('Review the OpenSKP version and document metadata adapter');
      return {contents:source.replace(call, [
        'const raw = parseToRaw(buffer, options);',
        'const result = buildInstancedSceneFromParsed(raw, options);',
        'return {...result, camera:raw.camera, version:raw.version, units:raw.units};'
      ].join('\n')), loader:'js'};
    });
  }
};
esbuild.build({
  plugins:[metadata],
  entryPoints:['Assets/viewer.js','Assets/skp-worker.js'],
  outdir:'Assets', entryNames:'[name].bundle', bundle:true,
  format:'esm', target:'chrome120', minify:true, legalComments:'eof'
}).catch(() => { process.exitCode = 1; });
