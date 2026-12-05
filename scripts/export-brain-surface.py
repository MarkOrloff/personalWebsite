"""Export public fsaverage5 anatomy; requires numpy, nibabel and scikit-image.

Usage: python scripts/export-brain-surface.py /path/to/downloaded/source/files
Source URLs, hashes and anatomical definitions are recorded in provenance.json.
"""
from pathlib import Path
import sys, json, hashlib
import numpy as np
import nibabel as nib
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes

source = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'public/brains'
output.mkdir(parents=True, exist_ok=True)
pial, faces = nib.load(source / 'pial_left.gii.gz').agg_data()
inflated, infl_faces = nib.load(source / 'infl_left.gii.gz').agg_data()
sulc = nib.load(source / 'sulc_left.gii.gz').agg_data()
labels, _, names = nib.freesurfer.read_annot(source / 'left.aparc.a2009s.annot')
dk, _, dk_names = nib.freesurfer.read_annot(source / 'lh.aparc.annot')
reference_pial, reference_faces = nib.freesurfer.read_geometry(source / 'lh.pial')
assert pial.shape == inflated.shape == (10242, 3)
assert np.array_equal(faces, infl_faces) and faces.shape == (20480, 3)
assert np.array_equal(pial, reference_pial) and np.array_equal(faces, reference_faces)
assert len(sulc) == len(labels) == len(dk) == len(pial)
assert np.isfinite(pial).all() and np.isfinite(inflated).all()

pial_center = (pial.max(axis=0) + pial.min(axis=0)) / 2
pial_scale = np.ptp(pial, axis=0).max() * .60

def centered(vertices):
    center = (vertices.max(axis=0) + vertices.min(axis=0)) / 2
    return (vertices - center) / (np.ptp(vertices, axis=0).max() * .60)

# Broad anatomical neighborhoods for a public orientation guide, not functional ROIs.
# Include the lower medial wall, rather than labeling only the orbital surface vmPFC.
x, y, z = pial.T
vmpfc = np.isin(labels, [31, 32, 64, 71]) | ((labels == 6) & (z < 10))
ec_index = [name.decode() for name in dk_names].index('entorhinal')
assert ec_index == 6
masks = {
    'vmpfc': np.flatnonzero(vmpfc).tolist(),
    # Broad ACC entry: include the neighboring anterior parcel as well as aMCC.
    'acc': np.flatnonzero(np.isin(labels, [6, 7])).tolist(),
    # Short insular gyri and the anterior circular sulcus. Exclude posterior gyri
    # and the full superior/inferior sulci, which span anterior and posterior insula.
    'insula': np.flatnonzero(np.isin(labels, [18, 48])).tolist(),
    'ec': np.flatnonzero(dk == ec_index).tolist(),
}

# The matching aseg volume is in voxel coordinates. Convert to surface RAS first,
# then apply EXACTLY the cortical pial centering/scale, never center HC separately.
seg = nib.load(source / 'aseg.mgz')
volume = np.asarray(seg.dataobj)
mask = volume == 17  # FreeSurfer LUT: Left-Hippocampus
voxels = np.argwhere(mask)
lo = voxels.min(0) - 3
hi = voxels.max(0) + 4
cropped = mask[tuple(slice(a, b) for a, b in zip(lo, hi))].astype(float)
smoothed = gaussian_filter(cropped, sigma=.65)
hc_vox, hc_faces, _, _ = marching_cubes(smoothed, level=.5, allow_degenerate=False)
hc_ras = nib.affines.apply_affine(seg.header.get_vox2ras_tkr(), hc_vox + lo)
# Choose outward winding after extraction and the voxel-to-RAS transformation.
# Signed enclosed volume accounts for both marching-cubes order and handedness.
triangles = hc_ras[hc_faces]
signed_volume = np.sum(triangles[:, 0] * np.cross(triangles[:, 1], triangles[:, 2])) / 6
if signed_volume < 0:
    hc_faces = hc_faces[:, ::-1]
hc_vertices = (hc_ras - pial_center) / pial_scale
assert np.isfinite(hc_vertices).all() and len(hc_vertices) < 65536

payload = {
    'pial': np.round(centered(pial), 5).ravel().tolist(),
    'inflated': np.round(centered(inflated), 5).ravel().tolist(),
    'faces': faces.ravel().tolist(), 'sulc': np.round(sulc, 3).tolist(),
    'labels': labels.tolist(), 'names': [name.decode() for name in names],
    'masks': masks,
    'hippocampus': {'vertices': np.round(hc_vertices, 5).ravel().tolist(), 'faces': hc_faces.ravel().tolist()},
}
(output / 'fsaverage5-left.json').write_text(json.dumps(payload, separators=(',', ':')) + '\n')
revision = 'aee5750ead87eb4147f65c5d4239b4150e839ed1'
urls = {name: f'https://raw.githubusercontent.com/nilearn/nilearn/{revision}/nilearn/datasets/data/fsaverage5/{name}' for name in ['pial_left.gii.gz', 'infl_left.gii.gz', 'sulc_left.gii.gz']}
urls['left.aparc.a2009s.annot'] = 'https://www.nitrc.org/frs/download.php/9343/lh.aparc.a2009s.annot'
fsbase = 'https://www.freesurfer.net/pub/dist/freesurfer/tutorial_versions_centos6/freesurfer/subjects/fsaverage5'
urls.update({'lh.pial': f'{fsbase}/surf/lh.pial', 'lh.aparc.annot': f'{fsbase}/label/lh.aparc.annot', 'aseg.mgz': f'{fsbase}/mri/aseg.mgz'})
provenance = {
    'template': 'FreeSurfer fsaverage5, left hemisphere',
    'atlas': 'Destrieux 2009 surface atlas; Desikan-Killiany entorhinal parcel; FreeSurfer aseg Left-Hippocampus (17)',
    'vertices': len(pial), 'triangles': len(faces), 'nilearn_revision': revision,
    'transform': 'Cortical surfaces individually centered and uniformly scaled. Hippocampus converted with aseg vox2ras_tkr and the pial display transform; shown only with uninflated cortex.',
    'pial_center_ras': pial_center.tolist(), 'pial_scale': float(pial_scale),
    'same_template_check': 'Nilearn pial coordinates and topology exactly match the FreeSurfer fsaverage5 reference pial.',
    'regions': {
        'vmpfc': 'Approximate lower medial prefrontal neighborhood: Destrieux rectus (31), subcallosal (32), medial orbital/olfactory sulcus (64), suborbital sulcus (71), and lower anterior cingulate (6; surface RAS z < 10 mm). Includes medial OFC; not an exclusively orbital label.',
        'acc': 'Broad anterior cingulate entry: Destrieux anterior cingulate (6, G_and_S_cingul-Ant) plus anterior midcingulate (7, G_and_S_cingul-Mid-Ant). Includes perigenual territory; not labeled exclusively dACC or presented as the study lesion mask.',
        'insula': 'Anterior insula guide: Destrieux short insular gyri (18, G_insular_short) and anterior circular sulcus (48, S_circular_insula_ant). Excludes long insular gyri and the full superior/inferior circular sulci.',
        'ec': 'Dedicated Desikan-Killiany entorhinal parcel (index 6), 48 fsaverage5 vertices; not the whole parahippocampal parcel.',
        'hc': 'Matching fsaverage5 aseg label 17, Left-Hippocampus. Gaussian sigma 0.65 voxel, marching cubes at 0.5; display smoothing only.',
    },
    'hippocampus': {'voxels': int(mask.sum()), 'vertices': len(hc_vertices), 'triangles': len(hc_faces), 'ras_bounds': [hc_ras.min(0).tolist(), hc_ras.max(0).tolist()]},
    'sources': {name: {'url': url, 'sha256': hashlib.sha256((source / name).read_bytes()).hexdigest()} for name, url in urls.items()},
    'output_sha256': hashlib.sha256((output / 'fsaverage5-left.json').read_bytes()).hexdigest(),
}
(output / 'provenance.json').write_text(json.dumps(provenance, indent=2) + '\n')
(output / 'NILEARN-LICENSE.txt').write_bytes((source / 'NILEARN-LICENSE').read_bytes())
print('Exported cortex:', len(pial), 'vertices; HC:', len(hc_vertices), 'vertices; masks:', {k: len(v) for k, v in masks.items()})
