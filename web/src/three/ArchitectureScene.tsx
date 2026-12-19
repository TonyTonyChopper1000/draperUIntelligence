import { ContactShadows, Environment, Html, Lightformer, OrbitControls, RoundedBox } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { LAYERS } from '../data/plan'
import type { ModelId } from '../lib/gateway'

const GAP = 0.78
const yOf = (i: number) => (LAYERS.length - 1 - i) * GAP - 2.2

function Slab({ i, selected, onSelect, light }: { i: number; selected: boolean; onSelect: (i: number) => void; light: boolean }) {
  const ref = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshPhysicalMaterial>(null)
  const [hover, setHover] = useState(false)
  const n = LAYERS[i].parts.length
  useFrame((_, dt) => {
    if (!ref.current || !mat.current) return
    const k = Math.min(1, dt * 6)
    const targetY = yOf(i) + (selected ? 0.18 : hover ? 0.06 : 0)
    ref.current.position.y += (targetY - ref.current.position.y) * k
    const e = (selected ? 0.55 : hover ? 0.18 : 0.02) * (light ? 0.35 : 1)
    mat.current.emissiveIntensity += (e - mat.current.emissiveIntensity) * k
  })
  const w = 4.6, d = 2.6
  return (
    <group ref={ref} position={[0, yOf(i), 0]}>
      <RoundedBox
        args={[w, 0.16, d]} radius={0.07} smoothness={4}
        onClick={(e) => { e.stopPropagation(); onSelect(i) }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
      >
        <meshPhysicalMaterial ref={mat} color={light ? (selected ? '#f6e6c8' : '#efe9dd') : selected ? '#2a2418' : '#1c1b18'} roughness={0.35} metalness={0.1} clearcoat={0.6} clearcoatRoughness={0.3} emissive={light ? '#c98a2a' : '#f0a83a'} emissiveIntensity={0.02} transmission={0} />
      </RoundedBox>
      {/* component tiles on top of the slab */}
      {LAYERS[i].parts.map((_, k) => {
        const tw = (w - 0.4) / n - 0.08
        const x = -w / 2 + 0.2 + tw / 2 + k * (tw + 0.08)
        return (
          <RoundedBox key={k} args={[tw, 0.05, d - 0.8]} radius={0.02} smoothness={2} position={[x, 0.1, 0]}>
            <meshStandardMaterial color={selected ? (light ? '#b8700e' : '#f0a83a') : light ? '#d7d0c1' : '#3a3833'} roughness={0.5} emissive={selected ? '#f0a83a' : '#000'} emissiveIntensity={selected ? (light ? 0.1 : 0.35) : 0} />
          </RoundedBox>
        )
      })}
      <Html position={[w / 2 + 0.25, 0, 0]} center={false} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
        <div className={`arch-label ${selected ? 'is-on' : ''}`}>
          <span className="num">{LAYERS[i].n}</span> {LAYERS[i].name}
        </div>
      </Html>
    </group>
  )
}

/** Data packets moving down the spine, from sources to actions. Every 4th packet loops back from actions to storage (reply logging). */
function Packets({ light }: { light: boolean }) {
  const count = 26
  const mesh = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ off: i / count, x: (Math.random() - 0.5) * 3.2, z: (Math.random() - 0.5) * 1.4, loop: i % 4 === 0 })), [])
  useFrame(({ clock }) => {
    if (!mesh.current) return
    const top = yOf(0) + 0.4
    const bottom = yOf(5) - 0.1
    seeds.forEach((s, i) => {
      const t = (clock.elapsedTime * 0.12 + s.off) % 1
      if (s.loop) {
        // right-hand return path: actions -> storage
        const y = THREE.MathUtils.lerp(yOf(5), yOf(2), t)
        dummy.position.set(2.75, y, 0.9)
      } else {
        dummy.position.set(s.x * (1 - t * 0.6), THREE.MathUtils.lerp(top, bottom, t), s.z)
      }
      const sc = Math.sin(t * Math.PI) * 0.05 + 0.01
      dummy.scale.setScalar(sc)
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 12, 12]} />
      <meshBasicMaterial color={light ? new THREE.Color(0.72, 0.42, 0.04) : new THREE.Color(0.94, 0.66, 0.23).multiplyScalar(3)} toneMapped={false} />
    </instancedMesh>
  )
}

/** The three models inside layer 4, coloured by live gateway state. */
function ModelChips({ active, health }: { active: string; health: Record<ModelId, 'up' | 'down'> }) {
  const ids: ModelId[] = ['primary', 'bedrock', 'trinity']
  return (
    <group position={[0, yOf(3) + 0.32, 0]}>
      {ids.map((id, k) => {
        const on = active === id
        const color = health[id] === 'down' ? '#f0645a' : on ? (k === 0 ? '#8fb3ff' : '#e6b450') : '#55524b'
        return (
          <mesh key={id} position={[(k - 1) * 0.42, 0, -0.55]}>
            <boxGeometry args={[0.3, 0.12, 0.3]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={on ? 1.6 : 0.2} toneMapped={!on} />
          </mesh>
        )
      })}
    </group>
  )
}

export default function ArchitectureScene({ selected, onSelect, active, health, lite, light = false }: {
  selected: number; onSelect: (i: number) => void; active: string; health: Record<ModelId, 'up' | 'down'>; lite?: boolean; light?: boolean
}) {
  const bg = light ? '#f2eee5' : '#121210'
  return (
    <Canvas dpr={lite ? [1, 1.25] : [1, 1.75]} camera={{ position: [7.2, 4.2, 8.6], fov: 38 }} onPointerMissed={() => {}} gl={{ antialias: true }}>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 12, 24]} />
      <ambientLight intensity={light ? 0.7 : 0.25} />
      <directionalLight position={[4, 8, 5]} intensity={1.2} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, -6]} scale={[10, 3, 1]} color="#fff1db" />
        <Lightformer form="rect" intensity={1.2} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} color="#f0a83a" />
        <Lightformer form="ring" intensity={1.5} position={[6, 3, 4]} scale={2} color="#8fb3ff" />
      </Environment>
      <group position={[-1.1, 0.35, 0]}>
        {LAYERS.map((_, i) => <Slab key={i} i={i} selected={selected === i} onSelect={onSelect} light={light} />)}
        <Packets light={light} />
        <ModelChips active={active} health={health} />
      </group>
      <ContactShadows position={[0, -3.1, 0]} opacity={light ? 0.3 : 0.55} scale={14} blur={2.6} far={4} />
      <OrbitControls enablePan={false} minDistance={6} maxDistance={16} minPolarAngle={0.4} maxPolarAngle={1.45} autoRotate autoRotateSpeed={0.35} enableDamping />
      {!lite && !light && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.8} luminanceThreshold={1} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
