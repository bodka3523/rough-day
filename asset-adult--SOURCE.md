# Laurent • Rough Day

Starting mesh: **Body Male – Realistic** (GEO-body_male_realistic) from Blender Studio & community, [Human Base Meshes](https://www.blender.org/download/demo-files/), [version 1.4.1](https://mirror.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Source ZIP SHA-256: 811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515.

This is a generic character, not a scan of any person. Only the cropped and adapted head remains. Rough Day changes include a different jaw and head proportions, collar cut, eyelid shape, expression, separate eyes, local skin pigments and baked ambient occlusion. The editable Laurent.blend stores the head, eyes and vertex color layer in Blender coordinates. The game adds restrained brow, hair, iris and cornea shading, cap and deforming collar extension at runtime. The original whole body and asset catalog are not runtime dependencies.

Rebuild from the extracted official bundle (tested in Blender 5.3.1):
    
    blender -b --factory-startup --disable-autoexec -t 3 --python-exit-code 1 --python author.py -- /path/to/human_base_meshes_bundle.blend

This regenerates both Laurent.blend and geometry.js, replacing any manual edits. The distributed runtime uses the asset-adult modules; editable Blender intermediates are not included. Mesh coordinates use 1/160,000 local units, little-endian Int16; triangles use Uint16. Each skin vertex carries 8-bit sRGB albedo with baked ambient occlusion. The open 120-point cut loop is shared with the moving collar extension rather than capped. Shader-only details and dynamic collar intentionally aren't visible in a static Blender workbench preview.
