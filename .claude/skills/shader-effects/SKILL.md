---
name: shader-effects
description: GLSL shaders in this project, in Three.js ShaderMaterial (the particle sieve), in OGL (the Jarvis voice orb) and the vendored React Bits Aurora. Use when writing or changing a vertex or fragment shader or a full-screen effect.
---

# Shaders here

## Where they live
- `web/src/three/FunnelScene.tsx`: points whose position is computed in the vertex shader from per-point attributes (`aSeed`, `aDeath`, `aIdx`) and a scroll uniform `uP`. Each point's fate is data; the shader only interpolates.
- `web/src/components/VoiceOrb.tsx`: OGL, a single full-screen triangle, noise-rippled sphere driven by `uLevel` (0 idle, 0.5 thinking, 1 speaking).
- `web/src/components/vendor/Aurora.tsx`: React Bits, WebGL2, oklab ramps.

## Patterns
- **Data in attributes, time in uniforms.** Precompute per-point randoms on the CPU once; never call random in a shader per frame.
- **Theme uniform.** Pass `uLight` (0 or 1) and `mix()` dark and light colours in the shader instead of recompiling.
- **HDR for bloom.** In dark theme, multiply only the highlighted colour above 1.0 (`sky * 3.2`) and set `toneMapped={false}`, so Bloom with `luminanceThreshold≈0.95` catches only that.
- **Soft round points:** `float a = smoothstep(0.5, 0.18, length(gl_PointCoord - 0.5)); if (a < 0.01) discard;`
- **Size attenuation:** `gl_PointSize = size * uPixel * (9.0 / -mv.z);` with `uPixel` = device pixel ratio.

## Rules
- Pause the loop when off screen or the tab is hidden (IntersectionObserver plus `document.hidden`).
- Under reduced motion, freeze time and keep the final state.
- Free the context on unmount (`WEBGL_lose_context`) for raw WebGL and OGL.
