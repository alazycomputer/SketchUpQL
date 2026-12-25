# SketchUpQL

Select a SketchUp file in Windows File Explorer and press **Space**. Orbit the model, switch scenes, hide tags or cut a section. SketchUpQL works offline without SketchUp, a login or an external converter.

**[Explore Japanese Village in 3D](https://alazycomputer.github.io/SketchUpQL/#demo)** · [Download the QuickLook plugin](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.1.0/QuickLook.Plugin.SketchUpQL_v0.1.0.qlplugin) · [Download Japanese Village.skp](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.1.0/Japanese-Village.skp) · [Install](#install)

[![Japanese Village rendered in the Windows plugin with seven saved scenes](docs/village.png)](https://alazycomputer.github.io/SketchUpQL/#demo)

## Explore Japanese Village

The [live viewer](https://alazycomputer.github.io/SketchUpQL/#demo) opens the same [9.65 MiB SketchUp model](Samples/Japanese-Village.skp) used for every village screenshot here. The model contains 845 visible placements, 80 materials and seven scenes. [Open the full viewer](https://alazycomputer.github.io/SketchUpQL/viewer.html) for all seven scenes, tag visibility and clipping. The browser uses the same OpenSKP reader and Three.js renderer as the plugin. Saving an image beside a model is available in the Windows plugin.

| River valley · Trace the stream down from the mountains | West gate · Adjust the sunlight on the tiled roof |
|---|---|
| ![Mountain river and woodland with the Tags panel](docs/valley.png) | ![Red gate with the Sun controls](docs/gate.png) |
| **House and garden · Pen at 0.75 px** | **Clip · Cut through both floors of the house** |
| ![Pen drawing of the timber house and gardens](docs/pen.png) | ![Section showing the furniture and residents](docs/section.png) |
| **On the street · Find the villagers in Objects** | **Under the roof · Inspect the structure in Arctic** |
| ![Bicycle, dog and villagers on the street](docs/street.png) | ![Arctic rendering with the roof tag switched off](docs/arctic.png) |

Choose **Scenes → Site plan** and press **C** to distinguish the buildings by object color. Select a part and press **I** to isolate it. [View the plan](docs/site.png) · [Conversion and validation notes](Samples/README.md)

## Install

1. Start [QuickLook for Windows](https://github.com/QL-Win/QuickLook).
2. Select [SketchUpQL v0.1.0](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.1.0/QuickLook.Plugin.SketchUpQL_v0.1.0.qlplugin) in File Explorer, press **Space**, choose **Install** and restart QuickLook.
3. Download [Japanese Village.skp](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.1.0/Japanese-Village.skp), select it in File Explorer and press **Space**. Open **Scenes → Village** for the view above.

Requires .NET Framework 4.8, the WebView2 Evergreen Runtime and WebGL 2. If another viewer claims `.skp`, disable that handler in QuickLook. SketchUpQL uses its own plugin namespace and preferences. Rhino3DQL can continue to handle `.3dm`.

## Controls

The preview opens fitted to the visible model. **Scenes** recalls saved cameras and scene tag visibility. **Tags** and **Objects** support search, visibility, framing and isolation. Display modes include Rendered, Material colors, Shaded, Wireframe, Ghosted, Pen, Arctic, Clay and Object colors. The toolbar also offers light and dark themes, English and Simplified Chinese, an immersive view and image export.

| Input | Action |
|---|---|
| Left drag, right drag, wheel | Orbit, pan, zoom. Left drag pans in standard orthographic views. |
| Double-click, F | Frame geometry, fit visible model |
| 1, 2, 3, 4 | Perspective, Front, Right, Top |
| O, W, C | Switch projection, wireframe or object colors |
| T, I, S | Panels, isolate selection, section cut |
| Ctrl+Shift+S | Save PNG, JPEG or TIFF beside the model |
| F11, Esc, Space | QuickLook fullscreen, dismiss or close |

For a smaller test, download [Cedar Pavilion](Samples/Cedar-Pavilion.skp). Compare its [default view](docs/pavilion.png) with [Open roof](docs/open-roof.png).

## File support

OpenSKP reads classic and modern SKP containers. A worker decodes the local model. Repeated components share geometry. The viewer uses embedded textures and blocks external resource requests. Image export writes a separate file.

- The input limit is 512 MiB. Dense models can exceed available memory at smaller file sizes.
- Preview objects represent placed meshes and loose edges. Nested names show the placement path. Tag visibility follows placement ancestry. Face-level tags, tag folders and per-scene hidden entities may differ from SketchUp.
- Scene cameras and tag states are supported. SketchUp styles, annotations, native section planes and scene shadow settings are not reproduced. Use the viewer's Sun and Clip controls. Cuts are uncapped.
- Dimensions use the axis-aligned bounds of preview geometry. Files without recognized unit metadata display metres. Triangles can include separately painted back faces.
- Colorized textures, transparent surfaces and unsupported entities may look different. Decoder warnings appear below the viewport. Keep the original model for design decisions.

## Build and check

On Windows with the .NET SDK, run `.\build-plugin.ps1` to package the checked-in bundles. Use `.\build-plugin.ps1 -RebuildWeb` with Node.js 22.12+ and npm after changing the web code. Restoring dependencies may require internet access during development. The browser build retains the model camera and units from OpenSKP's single parse and adapts the JPEG encoder to return browser bytes. Both adapters check their pinned source before bundling.

```powershell
$package = '.\dist\QuickLook.Plugin.SketchUpQL_v0.1.0.qlplugin'
.\tests\VerifyPackage.ps1 -Package $package
node --test tests/saved-views.test.mjs tests/village.test.mjs
dotnet run --project tests/ModelTransferTests.csproj -- tests/native-fixtures
powershell.exe -NoProfile -STA -File tests/ViewerInteractionTests.ps1 -Model Samples/Cedar-Pavilion.skp -Package $package
powershell.exe -NoProfile -STA -File tests/SnippetExportTests.ps1 -Model Samples/Cedar-Pavilion.skp -Package $package
```

To reproduce the village captures, run the interaction test with **-Model Samples/Japanese-Village.skp -Showcase** and the same package argument.

The GitHub Pages site runs from the repository root. After changing the embedded 3D demo, run `npm run build:demo` with dependencies installed and commit the updated `docs/village.bundle.js`. Serve the repository over local HTTP to check both `/#demo` and `/viewer.html`. Both load the same SKP from `Samples`.

With dependencies restored, `node Samples/make-sample.mjs --stress` regenerates the pavilion and a 1,300-instance classic test model. The native tests unpack the package into disposable folders in `dist` and use a separate WebView2 profile.

## Credits

Adapted from Rhino3DQL under GPL-3.0-or-later. See [LICENSE](LICENSE), [third-party notices](LICENSES) and [QuickLook reference provenance](lib/README.md). The reader is OpenSKP 1.11.0 with jpeg-js 0.4.4. Rendering uses Three.js 0.186.1 and WebView2 1.0.2592.51. This independent plugin is unaffiliated with Trimble.
