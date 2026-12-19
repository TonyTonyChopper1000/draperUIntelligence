---
name: threejs-design
description: How this project builds 3D with React Three Fiber and Drei (the Pipeline sieve and the Architecture stack). Use when adding or changing any 3D scene, choosing between R3F, OGL and plain CSS, or lighting a scene.
---

# 3D in this console

A 3D scene earns its place only when it shows real data: the filter funnel (`web/src/three/FunnelScene.tsx`) and the seven-layer architecture (`web/src/three/ArchitectureScene.tsx`). Never add a floating shape or a spinning logo. One scene per page.

## Rules
- **Stack:** `@react-three/fiber` + `@react-three/drei`. Use OGL only for a single full-screen shader (see `shader-effects`).
- **Text stays HTML.** Labels use Drei `<Html>` or sit over the canvas; never render text in WebGL.
- **Lazy-load:** import scenes with `React.lazy` and mount them only when near the viewport (`useNearViewport` in `web/src/lib/hooks.ts`).
- **Theme:** every scene takes `light` and recolours (background, fog, materials, blending). Additive blending vanishes on a light ground, so switch to `NormalBlending` and drop Bloom in light theme.
- **Lighting:** image-based light from a Poly Haven HDRI via `@pmndrs/assets` (offline, CC0), for example `import sky from '@pmndrs/assets/hdri/sky.exr'` then `<Environment files={sky} />`. Add one directional light and `ContactShadows` for grounding.
- **Colour:** take hexes from the tokens in `web/src/index.css`: sky `#87cefa` (dark) and `#0b6ea8` text / `#3a9ad6` fills (light).
- **Interaction:** `OrbitControls` with `enablePan={false}`, clamped polar angles, damping, slow `autoRotate`. Click selection mirrors an HTML list beside the canvas, so keyboard users get the same control.

## Recipe: a scene component
```tsx
export default function Scene({ light = false, lite = false }) {
  return (
    <Canvas dpr={lite ? [1, 1.25] : [1, 1.75]} camera={{ position: [7, 4, 8.6], fov: 38 }}>
      <color attach="background" args={[light ? '#eaf2f8' : '#0d121a']} />
      <Environment files={sky} environmentIntensity={light ? 1 : 0.55} />
      {/* content */}
      {!lite && !light && <EffectComposer multisampling={0}><Bloom mipmapBlur luminanceThreshold={1} /></EffectComposer>}
    </Canvas>
  )
}
```

## Gotcha
R3F may give a `shaderMaterial` its own copy of the `uniforms` object. Mutate `materialRef.current.uniforms.x.value` in `useFrame`, not the object you passed in.
