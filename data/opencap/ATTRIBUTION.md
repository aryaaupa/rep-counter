# OpenCap example data attribution

The unchanged `opencap-examples/*.mot` files and upstream README come from
[OpenCap Processing](https://github.com/opencap-org/opencap-processing/tree/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco),
revision `72b5416bf6172fe3d9b42b01e1a02252362b20fc`, retrieved December 2, 2026.
The publisher repository's Apache 2.0 license is preserved in
`opencap-examples/LICENSE-APACHE-2.0.txt`. No upstream software is copied or executed.

Credit: OpenCap authors and contributors, Stanford Neuromuscular Biomechanics Lab.
Publication: Uhlrich SD, Falisse A, Kidziński Ł, Muccini J, Ko M, Chaudhari AS,
Hicks JL, Delp SL. OpenCap: Human movement dynamics from smartphone videos.
PLOS Computational Biology (2023), [doi:10.1371/journal.pcbi.1011462](https://doi.org/10.1371/journal.pcbi.1011462).

Bazi modifications: selected coordinates, conversion to explicitly named units,
and numerical time derivatives in the generated `derived/*.csv` files. The original
MOT files are unmodified. Generated files inherit their source-data attribution;
they are not new human recordings or independent measured velocities.

These are public processed examples, not Bazi patient data, fictional camera
results, healthy-population reference ranges, or an attested independent ground
truth. No participant count is inferred from trial count. No videos are bundled.

AddBiomechanics and OpenCap's full validation data are catalogued separately and
have **not** been downloaded or redistributed in this change. The AddBiomechanics
software license is separate from its published dataset license; do not copy its
software or assume arbitrary files in its code repository have the dataset license.
