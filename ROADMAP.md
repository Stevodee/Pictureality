## Open: live tile model cannot produce tiles

**Status:** open. Found during conformance work on the PSV adapter, not in the conformance suite itself.

**Finding.** The live viewer (`examples/panorama/viewer-panorama.html` in UISP) builds tile URLs by appending ImageKit `cm-extract` crops to the tier source. Tested against `IMG_20260913_233615_00_021_PureShot.jpg`:

- The base image returns 200.
- The resize `w-960,h-480` returns 200.
- Every `cm-extract` crop returns 404, including the simplest crop with no chained resize.
- The earlier 404 on the `mobile` tier was the same failure, not a separate problem.

**Consequence.** The live tile model cannot work as written. Tiles beyond the base image will not render on the live page.

**Next step.** The tile pipeline must produce real tier files (thumb, mobile, full, each with the tile grid from the descriptor) rather than relying on ImageKit crops. Until then, the tiled conformance fixture tests PSV against real files, which is what it is for, and does not validate the live page.

**To check before choosing a fix.** Whether `cm-extract` is a plan or feature limit on the ImageKit account, or a syntax issue. Check the ImageKit dashboard transformation settings and the docs for the crop parameter. Options if it's a plan limit: a different transform, another host, or pre-cut tiles from the pipeline.

**Related.** Make.com tier pipeline (already listed in the UISP roadmap, Phase 3). Tiled fixture: `conformance/fixtures/tiled/`.
