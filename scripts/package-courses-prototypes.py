"""Rebuild the downloadable prototype from the integrated sources (stable ZIP metadata)."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
files = {'index.html': Path('courses-prototypes.html'),
         'README_COURSES_PROTOTYPES.md': Path('README_COURSES_PROTOTYPES.md')}
files.update({str(p): p for p in Path('src/courses-prototypes').rglob('*') if p.is_file()})
files.update({str(p): p for p in Path('src/assets/images').glob('courses_*') if p.is_file()})
with ZipFile('public/netops-courses-prototypes.zip', 'w', ZIP_DEFLATED) as z:
    for name, path in sorted(files.items()):
        info = ZipInfo(name, (2026, 11, 29, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        z.writestr(info, path.read_bytes())
with ZipFile('public/netops-courses-prototypes.zip') as z:
    assert set(z.namelist()) == set(files)
    for name, path in files.items():
        assert z.read(name) == path.read_bytes(), name
print('PASS: ZIP contains exact integrated prototype sources, images, entry and README')
