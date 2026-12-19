---
name: 3d-asset-management
description: Sourcing, licensing, compressing and loading 3D assets (HDRIs, GLB/GLTF models, textures, Spline scenes, Rive and Lottie files) for this project. Use before adding any external model, texture, environment map or animation file.
---

# 3D assets

## Sources (check each asset's licence before commercial use)
| Need | Source | Notes |
|---|---|---|
| HDRI lighting | Poly Haven via `@pmndrs/assets` | CC0, 512px EXR, 100–200 KB, installed from npm, works offline |
| Models | Poly Haven, Sketchfab, Shapefest, Meshy | Sketchfab licences vary per model |
| Materials | AmbientCG, Poly Haven | CC0 |
| Interactive scenes | Spline, Spline Community | hosted on prod.spline.design |
| Vector animation | Rive, LottieFiles | `.riv` and `.json` |
| 3D icons | Icons8 3D | licence terms apply |

This environment's network blocks polyhaven.com, sketchfab.com, ambientcg.com, spline.design, rive.app and lottiefiles.com; npm and GitHub work. Prefer npm packages or committed files.

## Pipeline
1. Model in Blender or download; export **GLB**.
2. Compress: `npx gltf-transform optimize in.glb out.glb --compress draco --texture-compress webp` (or meshopt).
3. Commit under `web/public/models/`; load with Drei `useGLTF('/models/x.glb')` and call `useGLTF.preload` on the route.
4. Textures: KTX2 or WebP, power-of-two, at most 2K.
5. Budget per scene: under 100k triangles, under 30 draw calls, under 1 MB of assets.

## Rules
- Record every asset's source and licence in `web/src/assets/CREDITS.md`.
- No asset replaces data: a model must depict something real in the product.
