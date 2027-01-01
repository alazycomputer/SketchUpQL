# SketchUpQL

Select a SketchUp file in Windows File Explorer and press **Space**. Orbit the model, switch scenes, hide tags or cut a section. SketchUpQL works offline without SketchUp, a login or an external converter.

**[Explore Japanese Village in 3D](https://alazycomputer.github.io/SketchUpQL/#demo)** · [Download the QuickLook plugin](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.2.2/QuickLook.Plugin.SketchUpQL_v0.2.2.qlplugin) · [Download Japanese Village.skp](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.2.2/Japanese-Village.skp) · [Install](#install)

[![Japanese Village rendered in the Windows plugin with seven saved scenes](docs/village.png)](https://alazycomputer.github.io/SketchUpQL/#demo)

## Explore Japanese Village

The [live viewer](https://alazycomputer.github.io/SketchUpQL/#demo) opens the same [9.65 MiB SketchUp model](Samples/Japanese-Village.skp) used for every village screenshot here. The model contains 845 visible placements, 80 materials and seven scenes. [Open the full viewer](https://alazycomputer.github.io/SketchUpQL/viewer.html) for all seven scenes, tag visibility and clipping. The browser uses the same OpenSKP reader and Three.js renderer as the plugin. Saving an image beside a model is available in the Windows plugin.

| River valley · Trace the stream down from the mountains | West gate · Adjust the sunlight on the tiled roof |
|---|---|
| ![Mountain river and woodland with the Tags panel](docs/valley.png) | ![Red gate with the Shadows tray](docs/gate.png) |
| **House and garden · Trace the rooflines in Hidden Line** | **Section Cuts · Look through both floors of the house** |
| ![Timber house and gardens in Hidden Line](docs/hidden-line.png) | ![Section showing the furniture and residents](docs/section.png) |
| **On the street · Find the villagers in Outliner** | **Under the roof · Inspect the structure in Monochrome** |
| ![Bicycle, dog and villagers on the street](docs/street.png) | ![Monochrome view with the roof tag switched off](docs/monochrome.png) |

Choose **Scenes → Site plan** and press **C** to see which parts share a tag. Select a part and press **I** to isolate it. [View the plan](docs/by-tag.png) · [Conversion and validation notes](Samples/README.md)

## Install

1. Start [QuickLook for Windows](https://github.com/QL-Win/QuickLook).
2. Select [SketchUpQL v0.2.2](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.2.2/QuickLook.Plugin.SketchUpQL_v0.2.2.qlplugin) in File Explorer, press **Space**, choose **Install** and restart QuickLook.
3. Download [Japanese Village.skp](https://github.com/alazycomputer/SketchUpQL/releases/download/v0.2.2/Japanese-Village.skp), select it in File Explorer and press **Space**. Open **Scenes → Village** for the view above.

Requires .NET Framework 4.8, the WebView2 Evergreen Runtime and WebGL 2. If another viewer claims `.skp`, disable that handler in QuickLook. SketchUpQL uses its own plugin namespace and preferences. Rhino3DQL can continue to handle `.3dm`.

## Controls

The Windows preview shows the installed SketchUpQL version in the top bar. After loading a model, the plugin checks GitHub for a newer stable release with a matching plugin package. **Plugin update available** opens the release in your browser. Download the new .qlplugin and follow the [installation steps](#install).

The check sends no model data or file paths. QuickLook reuses the result for six hours per session and waits 30 minutes after a failed request. Previewing works offline. To disable checks, set the user environment variable `SKETCHUPQL_DISABLE_UPDATE_CHECK` to `1` and restart QuickLook.

Press **O** or hold the middle mouse button and drag from a surface. Try starting on a roof near the edge of the Japanese Village view. That point stays under the initial cursor position as you move around it. Horizontal movement turns around the model’s vertical axis. Vertical movement tilts the camera while keeping the horizon level. Hold **Shift** during orbit to pan.

The preview opens at the saved camera when available. Use the scene tabs to restore saved cameras and tag visibility, search for a scene or play a sequence. The Default Tray includes Entity Info, Materials, Styles, Tags, Shadows, Scenes, Fog, Outliner and Model Info. Click a material to filter the parts that use it. Sort Outliner by name or tag, select a part and inspect its dimensions. Visibility and measurement changes last only for this preview.

Choose **Shaded with Textures**, **Shaded**, **Wireframe**, **Hidden Line** or **Monochrome** in Styles. Toggle **X-Ray** to see through faces or turn on **Color by Tag** in Tags to show each tag’s assigned color. The preview estimates creases from the mesh. To limit memory use it processes up to 350,000 unique mesh triangles. Above that budget Hidden Line detects edges in screen space.

Shadows supports manual direction or an approximate solar study using local solar time, day of year and latitude, with north along +Y. The initial 35° latitude is an example. The preview does not read geolocation, time zone or a true-north offset. Tape Measure reports straight-line distances between picked surface points in the model's units. It has no precision snapping. The toolbar also offers light and dark themes, English and Simplified Chinese, an immersive view and image export.

| Input | Action |
|---|---|
| Left drag, right drag, wheel | Orbit, pan, zoom. Left drag pans in standard orthographic views. |
| Double-click, F | Frame geometry, fit visible model |
| 1–7 | Iso, Front, Right, Top, Back, Left, Bottom |
| M, H, Z | Tape Measure, Pan, Zoom. Esc returns to Select. |
| O, P | Orbit, switch projection |
| W, C | Wireframe, Color by Tag |
| T, I, S | Panels, isolate selection, section cut |
| Ctrl+Shift+S | Save PNG, JPEG or TIFF beside the model |
| F11, Esc, Space | QuickLook fullscreen, dismiss or close |

For a smaller test, download [Cedar Pavilion](Samples/Cedar-Pavilion.skp). Compare its [default view](docs/pavilion.png) with [Open roof](docs/open-roof.png).

## File support

OpenSKP reads classic and modern SKP containers. A worker decodes the local model. Repeated components share geometry. The viewer uses embedded textures and blocks external resource requests. Image export writes a separate file.

- The input limit is 512 MiB. Dense models can exceed available memory at smaller file sizes.
- Preview objects represent placed meshes and loose edges. Nested names show the placement path. Tag visibility follows placement ancestry. Face-level tags, tag folders and per-scene hidden entities may differ from SketchUp.
- Scene cameras and tag states are supported. Embedded SketchUp styles, annotations, native section planes and scene shadow settings are not reproduced. Use the Shadows tray and Section Cuts tool. Cuts are uncapped.
- Dimensions use the axis-aligned bounds of preview geometry. Files without recognized unit metadata display metres. Triangles can include separately painted back faces.
- Colorized textures, transparent surfaces and unsupported entities may look different. Decoder warnings appear below the viewport. Keep the original model for design decisions.

## Work from another computer

Open [alazycomputer/SketchUpQL](https://github.com/alazycomputer/SketchUpQL) in a GitHub-connected Codex workspace or clone it with Git. Start with [AGENTS.md](AGENTS.md) for the source map and platform-specific checks. The repository includes both SKP models and the QuickLook build reference.

For a full build, use Windows, Git, Node.js 24 with npm, the .NET 8 SDK and Windows PowerShell. Run the following in PowerShell from the folder where you keep projects.

```powershell
git clone https://github.com/alazycomputer/SketchUpQL.git
cd SketchUpQL
.\tools\verify.ps1
```

The first build downloads npm and NuGet dependencies. Find the verified plugin under `dist/`. QuickLook is only needed to install and use the plugin. The [Windows build workflow](https://github.com/alazycomputer/SketchUpQL/actions/workflows/build.yml) also packages the plugin on pushes to main, pull requests and manual runs. Open a successful run and download **SketchUpQL-Windows** under Artifacts. Extract the ZIP before installing the .qlplugin.

On macOS, Linux or a cloud workspace, use the Node.js commands in [AGENTS.md](AGENTS.md). To preview the site locally, run `python -m http.server 8000 --bind 127.0.0.1` with Python 3 from the repository root and visit [the demo](http://127.0.0.1:8000/#demo).

## Build and check

On Windows with the .NET SDK, run `.\build-plugin.ps1` to package the checked-in bundles. Use `.\build-plugin.ps1 -RebuildWeb` with Node.js 22.12+ and npm after changing the web code. Restoring dependencies may require internet access during development. The browser build retains the model camera and units from OpenSKP's single parse and adapts the JPEG encoder to return browser bytes. Both adapters check their pinned source before bundling.

```powershell
$version = ([xml](Get-Content -Raw QuickLook.Plugin.Metadata.config)).Metadata.Version
$package = ".\dist\QuickLook.Plugin.SketchUpQL_v$version.qlplugin"
.\tests\VerifyPackage.ps1 -Package $package
node --test tests/saved-views.test.mjs tests/village.test.mjs tests/solar.test.mjs tests/orbit.test.mjs
dotnet run --project tests/ModelTransferTests.csproj -- tests/native-fixtures
powershell.exe -NoProfile -STA -File tests/ViewerInteractionTests.ps1 -Model Samples/Cedar-Pavilion.skp -Package $package
powershell.exe -NoProfile -STA -File tests/SnippetExportTests.ps1 -Model Samples/Cedar-Pavilion.skp -Package $package
```

To reproduce the village captures, run the interaction test with **-Model Samples/Japanese-Village.skp -Showcase** and the same package argument.

The GitHub Pages site runs from the repository root. After changing the embedded 3D demo, run `npm run build:demo` with dependencies installed and commit the updated `docs/village.bundle.js`. Serve the repository over local HTTP to check both `/#demo` and `/viewer.html`. Both load the same SKP from `Samples`.

With dependencies restored, `node Samples/make-sample.mjs --stress` regenerates the pavilion and a 1,300-instance classic test model. The native tests unpack the package into disposable folders in `dist` and use a separate WebView2 profile.

## Credits

Adapted from Rhino3DQL under GPL-3.0-or-later. See [LICENSE](LICENSE), [third-party notices](LICENSES) and [QuickLook reference provenance](lib/README.md). The reader is OpenSKP 1.11.0 with jpeg-js 0.4.4. Rendering uses Three.js 0.186.1 and WebView2 1.0.2592.51. This independent plugin is unaffiliated with Trimble.
