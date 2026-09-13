"""Export public fsaverage5 anatomy; requires numpy and nibabel, no study data.

Usage: python scripts/export-brain-surface.py /path/to/downloaded/source/files
Source URLs and hashes are included in the resulting provenance file.
"""
from pathlib import Path
import sys, json, hashlib
import numpy as np
import nibabel as nib

source=Path(sys.argv[1]); output=Path(__file__).resolve().parents[1]/'public/brains'
output.mkdir(parents=True,exist_ok=True)
pial,faces=nib.load(source/'pial_left.gii.gz').agg_data()
inflated,infl_faces=nib.load(source/'infl_left.gii.gz').agg_data()
sulc=nib.load(source/'sulc_left.gii.gz').agg_data()
labels,_,names=nib.freesurfer.read_annot(source/'left.aparc.a2009s.annot')
assert pial.shape==inflated.shape==(10242,3)
assert np.array_equal(faces,infl_faces) and faces.shape==(20480,3)
assert len(sulc)==len(labels)==len(pial)
assert np.isfinite(pial).all() and np.isfinite(inflated).all()
def centered(vertices):
 center=(vertices.max(axis=0)+vertices.min(axis=0))/2
 return (vertices-center)/(np.ptp(vertices,axis=0).max()*.60)
payload={'pial':np.round(centered(pial),5).ravel().tolist(),
 'inflated':np.round(centered(inflated),5).ravel().tolist(),
 'faces':faces.ravel().tolist(),'sulc':np.round(sulc,3).tolist(),
 'labels':labels.tolist(),'names':[name.decode() for name in names]}
(output/'fsaverage5-left.json').write_text(json.dumps(payload,separators=(',',':'))+'\n')
revision='aee5750ead87eb4147f65c5d4239b4150e839ed1'
urls={name:f'https://raw.githubusercontent.com/nilearn/nilearn/{revision}/nilearn/datasets/data/fsaverage5/{name}' for name in ['pial_left.gii.gz','infl_left.gii.gz','sulc_left.gii.gz']}
urls['left.aparc.a2009s.annot']='https://www.nitrc.org/frs/download.php/9343/lh.aparc.a2009s.annot'
provenance={'template':'FreeSurfer fsaverage5, left hemisphere','atlas':'Destrieux 2009 surface parcellation',
 'vertices':len(pial),'triangles':len(faces),'nilearn_revision':revision,
 'transform':'Each surface centered on its bounds and uniformly scaled for display; vertex correspondence and face topology preserved.',
 'sources':{name:{'url':url,'sha256':hashlib.sha256((source/name).read_bytes()).hexdigest()} for name,url in urls.items()},
 'output_sha256':hashlib.sha256((output/'fsaverage5-left.json').read_bytes()).hexdigest()}
(output/'provenance.json').write_text(json.dumps(provenance,indent=2)+'\n')
(output/'NILEARN-LICENSE.txt').write_bytes((source/'NILEARN-LICENSE').read_bytes())
print('Exported',len(pial),'vertices and',len(faces),'triangles with matching anatomical labels.')
