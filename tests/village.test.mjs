import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {buildInstancedScene} from 'openskp';

test('Japanese Village in the gallery is the complete offline sample', () => {
  const bytes = readFileSync(new URL('../Samples/Japanese-Village.skp',import.meta.url));
  const page = readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.ok(page.includes('viewer.html?model=../Samples/Japanese-Village.skp'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'3fcdbef94dacd2e5216cdde131786ac244780f2b0f028d94d2e66eb337bfea23');
  const model = buildInstancedScene(bytes);
  const triangles = new Map(model.meshResources.map(r=>[r.id,r.primitives.reduce((n,p)=>n+p.indices.length/3,0)]));
  const children = model.sceneHierarchy.children;
  assert.equal(children.length,845);
  assert.equal(children.reduce((n,c)=>n+triangles.get(c.meshResourceId),0),133631);
  assert.equal(model.meshResources.length,406);
  assert.equal(model.gltfMaterials.length,80);
  assert.equal(Object.keys(model.layerHidden).length,33);
  assert.equal(model.unreadRootEntities,0);
  assert.deepEqual(model.bounds.size.map(m=>Math.round(m*1000)),[230,74,195]);
  assert.deepEqual(model.pages.map(p=>p.name),['Village','River valley','House and garden','West gate','On the street','Under the roof','Site plan']);
  assert.equal(model.pages[5].hiddenLayers.length,3);
  assert.equal(model.pages[6].hiddenLayers.length,2);
});
