# Brain explorer prototype

This experiment lives on `experiment/brain-explorer`, branched from the published website release `07449a6`. It is not part of the live site.

Run `npm run dev -- --host 127.0.0.1 --port 4328` and open [the local explorer](http://127.0.0.1:4328/brain-explorer). The research page links to it only on this branch.

## What is ready

- A real left cortical surface, with smooth interpolation between folded and inflated geometry.
- Rotation by dragging or arrow keys; inner, outer, and reset views.
- Three starting neighborhoods: vmPFC, dACC, and insula. Selecting one changes the highlight, viewing angle, explanation, and links to related studies.
- All labels, descriptions, and accessible text in `content/walkthrough-copy.md`, under `explorer.*`.
- Plain WebGL with no added client dependency. The surface is loaded only on the explorer page, and animation stops when the view settles. Region descriptions still work if WebGL is unavailable.

## Anatomy and provenance

The surface is FreeSurfer **fsaverage5**, distributed with [Nilearn](https://nilearn.github.io/stable/modules/generated/nilearn.datasets.fetch_surf_fsaverage.html). The anatomical labels are from the [Destrieux 2009 surface atlas](https://nilearn.github.io/stable/modules/generated/nilearn.datasets.fetch_atlas_surf_destrieux.html).

`public/brains/provenance.json` records the pinned Nilearn revision, source URLs, SHA-256 hashes, display transforms, and output hash. The Nilearn license is included beside the asset. There are 10,242 vertices and 20,480 triangles. The two surfaces preserve vertex correspondence and face topology; each is centered and uniformly scaled for display.

`scripts/export-brain-surface.py /path/to/source/files` regenerates the browser asset with Python, NumPy, and NiBabel. Place the source files named in the provenance document in that folder, plus the pinned repository's license as `NILEARN-LICENSE`.

The region highlights are **anatomical orientation aids**, not measured activation, lesion maps, or exact functional ROIs. vmPFC uses nearby medial orbital parcels (31, 64, 71); the dACC landmark uses anterior midcingulate parcel 7; the insula uses its gyri and circular sulcus (17, 18, 48, 49, 50). Functional region boundaries do not map one-to-one onto these anatomical parcels. The linked paper walkthroughs retain the actual study figures and brain data.

## Next steps

- Add hippocampus, entorhinal cortex, and piriform cortex using suitable anatomical masks and geometry. The current cortical atlas should not be stretched to claim exact coverage of these regions.
- Consider clicking directly on a region, named views in shareable links, and a mobile layout with the selected region summary closer to the controls.
- For the adolescent peer-influence walkthrough, project the study's verified statistical map or ROI onto the appropriate surface before replacing its existing brain figure. This prototype does not synthesize a study activation map.
- Decide with Mark whether the brain page complements or becomes an entry point to the research page, and edit the first-person descriptions together.

## Checks

`npm test` checks the surface's integrity, closed topology, label correspondence, provenance hash, and the site's existing data and story invariants. `npm run build` creates the separate static build. Browser review covers all three highlights, inflation, camera controls, keyboard rotation, and desktop/mobile layout.
