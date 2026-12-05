# Brain explorer prototype

The separate local experiment is on `experiment/brain-explorer`, originally branched from `07449a6`. It has not been published. The main website draft is in `/Users/markorloff/repos/personalWebsite`, branch `work/website-redesign`, including uncommitted working files. Do not switch that checkout or discard its changes to inspect the branch.

Run `npm run dev -- --host 127.0.0.1 --port 4328` and open http://127.0.0.1:4328/brain-explorer. This worktree also serves a full site, but the latest publication text and replay changes are in the main draft at http://127.0.0.1:4321/.

## Reader experience

- The same folded left cortical surface in every view; region changes never inflate or morph it.
- vmPFC, hippocampus, entorhinal cortex, anterior cingulate cortex, and anterior insula. The broader mPFC entry and nested tabs were removed.
- Only the selected region has color. Other named cortical regions and hippocampus stay gray, including when transparency reveals them together.
- A see-through toggle is available for every region. It starts on for HC, EC, and anterior insula, revealing buried anatomy without changing the brain's shape.
- Zoom buttons run from 100% to 300% and bring the selected region toward the center. Keyboard +/− zoom; 0 or “find this region” resets. Ctrl+wheel supports trackpad pinch events without taking over ordinary page scrolling.
- Drag or arrow keys rotate. The head locator, orientation sentence, and rotating front/back/top labels provide context. Offscreen landmarks are hidden when zoomed in.
- Source links were removed from the visitor-facing footer at the user's request. Attribution, licenses, and reproducible definitions remain here and in the asset provenance.
- All visible text and accessible labels are in `content/walkthrough-copy.md`, under `explorer.*`.

## Anatomy and definitions

Cortex: FreeSurfer **fsaverage5**, left hemisphere, distributed with [Nilearn](https://nilearn.github.io/stable/modules/generated/nilearn.datasets.fetch_surf_fsaverage.html): 10,242 vertices and 20,480 triangles. The existing inflated coordinates are retained in the source asset but are no longer used by the renderer.

- **vmPFC:** the existing illustrative composite of Destrieux rectus (31), subcallosal (32), medial orbital/olfactory sulcus (64), suborbital sulcus (71), and anterior cingulate (6) below surface-RAS z=10 mm. Includes medial orbital cortex; not a published functional ROI or a verbatim vmPFC atlas mask.
- **Anterior cingulate:** union of Destrieux anterior cingulate (6, `G_and_S_cingul-Ant`) and anterior midcingulate (7, `G_and_S_cingul-Mid-Ant`), 285 vertices. The user requested trying the neighboring anterior parcel under the broader ACC name. The page no longer labels this combined mask exclusively dACC. The linked lesion study remains described accurately as studying its dorsal portion.
- **Anterior insula:** short insular gyri (18, `G_insular_short`) plus anterior circular sulcus (48, `S_circular_insula_ant`), 107 vertices. Excludes long insular gyri and the entire superior/inferior circular sulci that span both anterior and posterior territory. This is an anatomical guide, not a functional anterior-insula subdivision or the study lesion map.
- **EC:** unchanged dedicated Desikan–Killiany entorhinal label, 48 vertices. [FreeSurfer documents a separate ex-vivo label](https://surfer.nmr.mgh.harvard.edu/fswiki/Entorhinal); options and the detailed-template comparison are recorded in [brain-atlas-review.md](brain-atlas-review.md).
- **HC:** the matching fsaverage5 `aseg.mgz` label 17 (5,354 voxels). Gaussian sigma 0.65 voxel and marching cubes at 0.5 produce a closed surface with 3,646 vertices / 7,288 triangles. This is display smoothing, not a subfield segmentation.

HC is transformed with `vox2ras_tkr`, then receives exactly the cortical pial centering/scale. It is never independently centered. Source pial coordinates and topology exactly match the Nilearn pial asset. The current mesh counts describe display geometry, not anatomical certainty.

The public source is the [FreeSurfer fsaverage5 distribution](https://www.freesurfer.net/pub/dist/freesurfer/tutorial_versions_centos6/freesurfer/subjects/fsaverage5/). `public/brains/provenance.json` records source URLs, hashes, masks and transforms. Rebuild with `scripts/export-brain-surface.py /path/to/source/files` using NumPy, NiBabel, SciPy and scikit-image. Keep the supplied license file alongside the source files.

## Verification

`npm test` covers closed geometry, matching atlas labels and provenance hash, selected-only color weights, full gray region context, the broader ACC and narrower anterior insula, hippocampal position/winding, and rotating orientation labels, alongside the website's other checks. Run the static build and TypeScript check after implementation changes. Browser review covers region selection, see-through/surface toggle, zoom/reset/keyboard, desktop and narrow layouts, and console errors.
