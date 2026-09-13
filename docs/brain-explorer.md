# Brain explorer prototype

This experiment lives on `experiment/brain-explorer`, originally branched from website release `07449a6`. It remains separate from the live website and the replay update on main.

Run `npm run dev -- --host 127.0.0.1 --port 4328` and open [the local explorer](http://127.0.0.1:4328/brain-explorer). The research page links to it only on this branch.

## Reader experience

- A real left cortical surface. Region selection sets a useful camera angle and opens folds where needed; there is no smoothness slider.
- A top-down head locator explains which half is shown. Front, back, and top labels rotate with the surface. The orientation sentence explains inside, outside, front, and back views in plain language.
- Medial prefrontal cortex is the broader entry, with a nested **vmPFC · value** view. The rest of the medial prefrontal neighborhood stays faintly purple when vmPFC is coral.
- Hippocampus and entorhinal cortex appear together in a see-through view. Readers can show the overlying surface to understand why these structures are harder to see from outside. Both retain their actual relative positions.
- dACC and insula remain available. Every region includes a location in ordinary language, a short research story, and relevant publication links.
- All labels, descriptions, and accessible text are in `content/walkthrough-copy.md` under `explorer.*`.
- Plain WebGL with no added client dependency. Geometry loads only on this page. Animation stops when the view settles; region descriptions still work without WebGL.

## Anatomy and definitions

The cortical surface is FreeSurfer **fsaverage5**, distributed with [Nilearn](https://nilearn.github.io/stable/modules/generated/nilearn.datasets.fetch_surf_fsaverage.html). The original Destrieux labels are supplemented by the matching FreeSurfer Desikan–Killiany entorhinal parcel and `aseg.mgz` left-hippocampus label (17). Public template files come from the [FreeSurfer fsaverage5 distribution](https://www.freesurfer.net/pub/dist/freesurfer/tutorial_versions_centos6/freesurfer/subjects/fsaverage5/).

The old vmPFC highlight consisted only of orbital parcels. The revised guide includes the subcallosal/lower anterior cingulate wall as well as medial orbital territory. Its parent mPFC mask additionally includes anterior cingulate and the medial anterior part of superior frontal cortex. These are **approximate anatomical neighborhoods, not functional ROI masks**. Coordinate cutoffs, atlas indices, and counts are explicit in `scripts/export-brain-surface.py` and `public/brains/provenance.json`. vmPFC and medial OFC overlap in common nomenclature; they should not be presented as perfectly disjoint boxes. See [Human orbital and anterior medial prefrontal cortex: Intrinsic connectivity parcellation and functional organization](https://pmc.ncbi.nlm.nih.gov/articles/PMC5581738/) for the anatomical complexity.

Entorhinal cortex uses its dedicated Desikan–Killiany label (48 vertices), rather than relabeling the whole parahippocampal parcel. [FreeSurfer distinguishes this atlas label from its ex-vivo cytoarchitectonic label](https://surfer.nmr.mgh.harvard.edu/fswiki/Entorhinal).

The hippocampus surface is extracted from the matching template's 5,354 label-17 voxels with Gaussian smoothing (sigma 0.65 voxel) and marching cubes at 0.5. The shape is for anatomical orientation, not measured activation. The volume is converted with `vox2ras_tkr`, then receives **the cortical pial surface's centering and scale**. It is never separately centered or paired with an inflated cortex. The downloaded reference pial coordinates and triangle topology exactly match the Nilearn pial asset. Outward winding is verified by signed enclosed volume.

`public/brains/provenance.json` records all source URLs, SHA-256 hashes, display transforms, region definitions, mesh sizes, and output hash. `scripts/export-brain-surface.py /path/to/source/files` regenerates the asset with Python, NumPy, NiBabel, SciPy, and scikit-image. Place the named source files and `NILEARN-LICENSE` in that directory. The cortical surface has 10,242 vertices / 20,480 triangles; hippocampus has 3,646 vertices / 7,288 triangles.

The actual brain results remain in the linked publication walkthroughs. No statistical maps, lesion masks, or participant data were invented for this anatomy page.

## Checks and later work

`npm test` checks closed geometry, valid labels, provenance hash, vmPFC containment within mPFC, inclusion of the lower medial wall, outward hippocampus normals, and orientation-label rotation, alongside the existing site checks. TypeScript and the static build are checked separately. Browser review covers the six regions, the hierarchy, see-through/surface controls, camera and keyboard rotation, and laptop/mobile layouts.

Later possibilities: add piriform cortex from a suitable atlas; allow direct region picking and shareable view links; decide whether this page complements or becomes an entry point to the research page. For the adolescent peer-influence walkthrough, use the study's verified statistical map or ROI on the appropriate surface before replacing its existing figure.
