# SketchUpQL development

This repository contains the Windows QuickLook plugin, the web viewer and the GitHub Pages site. Start from the checked-out branch. No sibling repositories, local model directories or SketchUp installation are required.

## Where to edit

- The WPF host and file transfer code are in the root C# and XAML files.
- Edit the viewer in `Assets/` and the landing page in `index.html` and `docs/`. The full browser preview starts at `viewer.html`.
- Edit source modules, then regenerate the tracked bundles. The root `skp-worker.bundle.js` is a small hand-written bridge to the bundled worker in `Assets/`.
- The two SKP fixtures in `Samples/` are inputs. Keep test output in `dist/`. Keep credentials, machine-specific paths and private models out of commits.

## Check a change

Use Node.js 24. On any platform, run these commands from the repository root.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build:web
npm run build:demo
npm test
```

Commit regenerated bundles with source changes. With the .NET 8 SDK, run `dotnet run --project tests/ModelTransferTests.csproj -- tests/native-fixtures` for the transfer tests.

On Windows, `.\tools\verify.ps1` performs a clean dependency install, rebuilds the web assets and native plugin, runs the tests, and checks the package. On other systems, use the Windows workflow on a pull request for packaging. The interactive WebView2 tests need a Windows desktop. See README.md for their commands.

GitHub Pages publishes the repository root from main. Check the site locally over HTTP. Make releases only when requested.
