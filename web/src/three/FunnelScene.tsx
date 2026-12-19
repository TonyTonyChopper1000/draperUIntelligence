import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/*
  The sieve. Each dot carries the stage at which it is filtered out (aDeath).
  Scroll progress (0..5) moves survivors down through six narrowing layers;
  dropped dots fall to the floor and dim. Ten dots survive every stage.
  Dot counts are scaled for legibility; the HTML captions carry the real targets.
*/

const vert = /* glsl */ `
  uniform float uP;
  uniform float uTime;
  uniform float uPixel;
  uniform float uLight;
  attribute vec4 aSeed;   // angle, radius fraction, y jitter, rand
  attribute float aDeath; // 1..6, 6 = survives into the top 10
  attribute float aIdx;   // 0..9 for the ten survivors
  varying vec4 vColor;

  float layerY(float L) { return 2.7 - L * 1.08; }
  float layerR(float L) { return 0.32 + 5.2 * pow(0.58, L); }

  vec3 ringPos(float L, float ang, float rf, float yj) {
    float R = layerR(L);
    float a = ang + uTime * (0.04 + L * 0.03);
    float r = R * sqrt(rf);
    return vec3(cos(a) * r, layerY(L) + yj * 0.18 * (R / 5.5), sin(a) * r);
  }

  void main() {
    float ang = aSeed.x, rf = aSeed.y, yj = aSeed.z, rnd = aSeed.w;
    float limit = aDeath - 1.0;
    float L = min(uP, limit);
    float drop = smoothstep(0.0, 1.0, clamp((uP - limit) * 1.25 - rnd * 0.25, 0.0, 1.0));
    if (aDeath > 5.5) drop = 0.0;

    vec3 pos = ringPos(L, ang, rf, yj);

    // dropped: fall outward onto the floor
    float fr = 2.6 + rnd * 3.6;
    float fa = ang + rnd * 0.6;
    vec3 floorP = vec3(cos(fa) * fr, -3.55 + yj * 0.04, sin(fa) * fr);
    vec3 mid = mix(pos, floorP, 0.5) + vec3(0.0, 0.6, 0.0);
    vec3 arc = mix(mix(pos, mid, drop), mix(mid, floorP, drop), drop);
    pos = mix(pos, arc, step(0.0001, drop));

    // the ten survivors settle on an even ring
    float isTop = step(5.5, aDeath);
    float settle = smoothstep(4.1, 5.0, uP) * isTop;
    float ta = aIdx * 6.28318 / 10.0 + uTime * 0.12;
    vec3 topP = vec3(cos(ta) * 1.35, layerY(5.0) + sin(uTime * 1.2 + aIdx) * 0.06, sin(ta) * 1.35);
    pos = mix(pos, topP, settle);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float depthK = clamp(L / 5.0, 0.0, 1.0);
    float size = mix(1.25, 2.6, depthK);
    size = mix(size, 1.0, drop);
    size = mix(size, 11.0, settle);
    gl_PointSize = size * uPixel * (9.0 / -mv.z);

    vec3 ink = mix(vec3(0.94, 0.91, 0.85), vec3(0.16, 0.15, 0.13), uLight);
    vec3 saffron = mix(vec3(0.94, 0.66, 0.23), vec3(0.72, 0.42, 0.04), uLight);
    vec3 col = mix(ink, saffron, smoothstep(2.2, 4.6, L));
    float alpha = mix(0.55, 0.95, depthK);
    vec3 dead = mix(vec3(0.42, 0.39, 0.34), vec3(0.5, 0.47, 0.41), uLight);
    col = mix(col, dead, drop);
    alpha = mix(alpha, mix(0.38, 0.5, uLight), drop);
    col = mix(col, saffron * mix(3.2, 1.0, uLight), settle);
    alpha = mix(alpha, 1.0, settle);
    vColor = vec4(col, alpha);
  }
`

const frag = /* glsl */ `
  varying vec4 vColor;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.18, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor.rgb, vColor.a * a);
  }
`

function buildGeometry(n: number) {
  // survivors per stage, in dots (scaled)
  const keep = [n, Math.round(n / 10), Math.round(n / 50), 160, 50, 10]
  const seed = new Float32Array(n * 4)
  const death = new Float32Array(n)
  const idx = new Float32Array(n)
  const pos = new Float32Array(n * 3)
  let top = 0
  for (let i = 0; i < n; i++) {
    seed[i * 4] = Math.random() * Math.PI * 2
    seed[i * 4 + 1] = Math.random()
    seed[i * 4 + 2] = Math.random() * 2 - 1
    seed[i * 4 + 3] = Math.random()
    // i < keep[k] means survives stage k
    let d = 1
    for (let k = 1; k < 6; k++) if (i < keep[k]) d = k + 1
    death[i] = d
    if (d === 6) idx[i] = top++
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
  g.setAttribute('aDeath', new THREE.BufferAttribute(death, 1))
  g.setAttribute('aIdx', new THREE.BufferAttribute(idx, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 12)
  return g
}

export type ProgressRef = { current: number }

function Sieve({ progress, count, light }: { progress: ProgressRef; count: number; light: boolean }) {
  const geometry = useMemo(() => buildGeometry(count), [count])
  const dpr = useThree((s) => s.viewport.dpr)
  const uniforms = useMemo(() => ({ uP: { value: 0 }, uTime: { value: 0 }, uPixel: { value: 1 }, uLight: { value: light ? 1 : 0 } }), [light])
  const mat = useRef<THREE.ShaderMaterial>(null)
  useFrame((_, dt) => {
    // write to the material's own uniforms: R3F may hand the material a copy of the object above
    const u = mat.current?.uniforms
    if (!u) return
    u.uPixel.value = dpr
    u.uLight.value = light ? 1 : 0
    u.uTime.value += Math.min(dt, 0.05)
    u.uP.value += (progress.current - u.uP.value) * Math.min(1, dt * 5)
  })
  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        key={light ? 'light' : 'dark'}
        vertexShader={vert}
        fragmentShader={frag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={light ? THREE.NormalBlending : THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}

/** The sieve's mesh: one faint ring per stage, the active one brightened. */
function Rings({ progress, light }: { progress: ProgressRef; light: boolean }) {
  const mats = useRef<THREE.LineBasicMaterial[]>([])
  const rings = useMemo(
    () =>
      Array.from({ length: 6 }, (_, L) => {
        const R = 0.32 + 5.2 * Math.pow(0.58, L) + 0.08
        const pts: THREE.Vector3[] = []
        for (let i = 0; i <= 128; i++) {
          const a = (i / 128) * Math.PI * 2
          pts.push(new THREE.Vector3(Math.cos(a) * R, 2.7 - L * 1.08, Math.sin(a) * R))
        }
        return new THREE.BufferGeometry().setFromPoints(pts)
      }),
    [],
  )
  useFrame(() => {
    const p = progress.current
    mats.current.forEach((m, L) => {
      if (!m) return
      const near = Math.max(0, 1 - Math.abs(p - L))
      m.opacity = (light ? 0.2 : 0.08) + near * 0.45
      if (light) m.color.setRGB(0.45 + near * 0.21, 0.42 - near * 0.02, 0.36 - near * 0.3)
      else m.color.setRGB(0.55 + near * 0.39, 0.52 + near * 0.14, 0.46 - near * 0.23)
    })
  })
  return (
    <group>
      {rings.map((g, i) => (
        // @ts-expect-error r3f line element
        <line key={i} geometry={g}>
          <lineBasicMaterial ref={(m: THREE.LineBasicMaterial) => { mats.current[i] = m }} transparent opacity={0.1} />
        </line>
      ))}
    </group>
  )
}

function Rig({ progress }: { progress: ProgressRef }) {
  const { camera, pointer } = useThree()
  const look = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const t = Math.min(1, progress.current / 5)
    const e = t * t * (3 - 2 * t)
    const target = new THREE.Vector3(pointer.x * 0.6, THREE.MathUtils.lerp(4.4, 0.6, e) + pointer.y * 0.3, THREE.MathUtils.lerp(10.5, 6.2, e))
    camera.position.lerp(target, Math.min(1, dt * 2.5))
    look.lerp(new THREE.Vector3(0, THREE.MathUtils.lerp(0.4, -2.6, e), 0), Math.min(1, dt * 2.5))
    camera.lookAt(look)
  })
  return null
}

export default function FunnelScene({ progress, lite = false, light = false }: { progress: ProgressRef; lite?: boolean; light?: boolean }) {
  return (
    <Canvas
      dpr={lite ? [1, 1.25] : [1, 1.75]}
      camera={{ position: [0, 4.4, 10.5], fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: true }}
      aria-hidden
    >
      <Sieve progress={progress} count={lite ? 9000 : 31250} light={light} />
      <Rings progress={progress} light={light} />
      <Rig progress={progress} />
      {!lite && !light && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.95} luminanceSmoothing={0.2} radius={0.7} />
          <Vignette eskil={false} offset={0.25} darkness={light ? 0 : 0.75} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
