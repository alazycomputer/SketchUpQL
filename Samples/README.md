# Japanese Village

[Open the interactive village](https://alazycomputer.github.io/SketchUpQL/#demo) · [Download Japanese-Village.skp](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.2.3/Japanese-Village.skp)

The village is a SketchUp reconstruction of the daytime model featured in [Rhino3DQL](https://github.com/alazycomputer/Rhino3DQL). The original 3DM's visible display meshes were read with rhino3dm. Dense surfaces, particularly vegetation, were simplified with meshoptimizer. OpenSKP wrote a new SKP with native faces, reusable component definitions, placement names, tags, materials and seven saved cameras. The file preserves the miniature's footprint of approximately 230 × 195 mm. The viewer displays the equivalent dimensions in inches.

The conversion retained all 845 visible placements. It reduced 772,792 display triangles to 133,631. The SKP has 406 component definitions, 80 materials and 32 named tags plus Layer0. It omits hidden night illumination and Rhino lights. Curved surfaces are faceted, and the original parametric construction history is outside the scope of the demo.

## Reusing the sample

The checked-in SKP is the source model for the viewer and tests. After installing dependencies and running `npm run build:web`, use `npm run build:standalone` to embed it in `dist/Japanese-Village-3D.html`. The Windows screenshot tool `tools/capture-hero.ps1` takes `-Model` and `-Package` paths and replaces the two homepage comparison images.

The optional [original conversion script](../tools/convert-village.mjs) uses the original daytime Rhino model's layer indices and millimetre scale. If you have that separate 3DM, run `node tools/convert-village.mjs path/to/original.3dm` from the repository root. It writes to `dist/Japanese-Village.skp`. The 3DM is unnecessary for building, testing or editing the plugin and website.

## Try the scenes

| Scene | What to try |
|---|---|
| Village | Orbit the main house and find both vermilion gates. |
| River valley | Follow the mountain stream or hide the woodland tag. |
| House and garden | Trace the rooflines in Hidden Line. Use Section Cuts on Y to see both floors. |
| West gate | Change the sun direction and inspect the roof tiles. |
| On the street | Search for Villager in Outliner and isolate a part. |
| Under the roof | Inspect the interior with the roof, plaster and glazing hidden. |
| Site plan | Turn on Color by Tag to compare the tags assigned to the buildings. |

## Verification

The Windows package opened this file in a WebView2 test host, displayed all 845 placements without reader warnings and switched through all seven scenes. The screenshots in the project README come from that run. The GitHub Pages viewer reads this SKP directly, with no intermediate GLB. The model was tested with OpenSKP and SketchUpQL. Compatibility with the SketchUp desktop application has not been independently verified.

The model is 10,123,869 bytes. Its SHA-256 is `3fcdbef94dacd2e5216cdde131786ac244780f2b0f028d94d2e66eb337bfea23`.

## Cedar Pavilion

[Cedar Pavilion](Cedar-Pavilion.skp) is a smaller example with four scenes. [The generator](make-sample.mjs) creates this pavilion and an optional stress fixture. It does not generate the village.
