// SPDX-License-Identifier: GPL-3.0-or-later
import jpeg from 'jpeg-js';
import { buildInstancedScene } from 'openskp';

self.onmessage = ({ data }) => {
  try {
    const warnings = new Set();
    const result = buildInstancedScene(data, {
      respectEdgeVisibility: true,
      imageCodec: {
        decode: data => jpeg.decode(data, {useTArray:true, maxResolutionInMP:32, maxMemoryUsageInMB:256}),
        encode: (image, mime, quality) => jpeg.encode(image,quality).data
      },
      onLog(level, message) {
        if (['warn','warning','error'].includes(level) && warnings.size < 50)
          warnings.add(String(message).slice(0,500));
      }
    });
    if (result.unreadRootEntities) warnings.add('Unread root entities: ' + result.unreadRootEntities);
    const buffers = new Set();
    for (const resource of result.meshResources)
      for (const primitive of resource.primitives)
        for (const value of Object.values(primitive))
          if (ArrayBuffer.isView(value)) buffers.add(value.buffer);
    for (const texture of result.textures) {
      // Avoid transferring a whole archive for a small embedded image.
      if (texture.data.byteLength !== texture.data.buffer.byteLength)
        texture.data = new Uint8Array(texture.data);
      buffers.add(texture.data.buffer);
    }
    self.postMessage({result, warnings:[...warnings]}, [...buffers]);
  } catch (error) {
    self.postMessage({error:String(error.message || error).slice(0,600)});
  }
};
