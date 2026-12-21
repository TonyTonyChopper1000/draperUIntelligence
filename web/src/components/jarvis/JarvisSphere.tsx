import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { audio, pulseNow } from '../../lib/jarvis/audio'
import type { Phase } from '../../lib/jarvis/store'

/*
  Jarvis: a procedural point-cloud sphere. Three layers share one noise field:
  - a Fibonacci shell of particles displaced along their normals (audio bands drive it),
  - a sparse web of nearest-neighbour "intelligence lines" that light up while thinking,
  - three tilted orbital rings.
  Thinking pulls the shell into latitude bands; listening reads the microphone analyser;
  speaking follows word boundaries of the spoken answer. Loaded lazily; the render loop
  pauses when the canvas is off-screen or the tab is hidden.
*/

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`

const DISPLACE = /* glsl */ `
uniform float uTime; uniform float uLevel; uniform float uThink; uniform float uBands[8];
float bandAt(float t){
  float f=clamp(t,0.,.999)*7.; float a=0.; float b=0.;
  for(int k=0;k<8;k++){ float fk=float(k); a+=uBands[k]*step(fk,f)*step(f,fk+.999); b+=uBands[k]*step(fk-1.,f)*step(f,fk-.001); }
  return mix(a,b,fract(f));
}
vec3 displace(vec3 dir, out float disp){
  float n=snoise(dir*1.7+vec3(0.,uTime*.18,uTime*.11));
  float n2=snoise(dir*4.3-uTime*.42);
  float band=bandAt(abs(atan(dir.z,dir.x))/3.14159);
  vec3 ring=normalize(vec3(dir.x,floor(dir.y*4.+.5)/4.,dir.z)+vec3(1e-4));
  vec3 d=normalize(mix(dir,ring,uThink*.72));
  disp=n*(.035+uLevel*.15)+n2*uLevel*.06+band*uLevel*.26;
  return d*(1.+disp-uThink*.05);
}`

const shellVert = /* glsl */ `
${NOISE}
${DISPLACE}
attribute float aSeed; uniform float uSize; uniform float uPx;
varying float vFade; varying float vDisp; varying float vSeed;
void main(){
  float disp; vec3 p=displace(position,disp);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  vFade=1.-clamp((-mv.z-4.6)/2.,0.,1.)*.78;
  vDisp=disp; vSeed=aSeed;
  gl_PointSize=uSize*uPx*(.5+aSeed*.95)*(5.6/-mv.z)*(1.+uLevel*.35);
}`

const pointFrag = /* glsl */ `
uniform vec3 uColA; uniform vec3 uColB; uniform vec3 uCrit; uniform float uErr; uniform float uAlpha;
varying float vFade; varying float vDisp; varying float vSeed;
void main(){
  float d=length(gl_PointCoord-.5); if(d>.5) discard;
  float a=smoothstep(.5,.05,d);
  vec3 col=mix(uColB,uColA,clamp(.3+vDisp*5.+(vSeed-.5)*.7,0.,1.));
  col=mix(col,uCrit,uErr*.55);
  gl_FragColor=vec4(col,a*vFade*uAlpha);
}`

const lineVert = /* glsl */ `
${NOISE}
${DISPLACE}
attribute float aSeed; varying float vFade; varying float vSeed; varying float vDisp;
void main(){
  float disp; vec3 p=displace(position,disp)*1.002;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  vFade=1.-clamp((-mv.z-4.6)/2.,0.,1.)*.9; vSeed=aSeed; vDisp=disp;
}`

const lineFrag = /* glsl */ `
uniform vec3 uColA; uniform vec3 uColB; uniform float uAlpha; uniform float uTime; uniform float uThink;
varying float vFade; varying float vSeed; varying float vDisp;
void main(){
  float travel=.5+.5*sin(uTime*2.4+vSeed*25.);
  float a=uAlpha*vFade*(.35+.65*mix(.4,travel*travel,uThink));
  gl_FragColor=vec4(mix(uColB,uColA,.55+uThink*.45),a);
}`

const ringVert = /* glsl */ `
attribute float aSeed; uniform float uSize; uniform float uPx; uniform float uScale;
varying float vFade; varying float vDisp; varying float vSeed;
void main(){
  vec4 mv=modelViewMatrix*vec4(position*uScale,1.);
  gl_Position=projectionMatrix*mv;
  vFade=(1.-clamp((-mv.z-4.2)/2.8,0.,1.)*.8)*(.45+.55*aSeed);
  vDisp=.02; vSeed=aSeed;
  gl_PointSize=uSize*uPx*(.45+aSeed*.7)*(5.6/-mv.z);
}`

export type SphereQuality = 'high' | 'low'

const PALETTE = {
  dark: { a: '#4DE8D2', b: '#DCE6EC', crit: '#FF7474', blending: THREE.AdditiveBlending, alpha: 0.95, line: 0.16 },
  light: { a: '#0B7468', b: '#3B4652', crit: '#B42E2E', blending: THREE.NormalBlending, alpha: 0.85, line: 0.22 },
}

function fib(n: number) {
  const pos = new Float32Array(n * 3)
  const seed = new Float32Array(n)
  const g = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const t = i * g
    pos.set([Math.cos(t) * r, y, Math.sin(t) * r], i * 3)
    seed[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1
    seed[i] = Math.abs(seed[i])
  }
  return { pos, seed }
}

export default function JarvisSphere({ phase, light, quality, reduced, micAnalysed }: {
  phase: Phase; light: boolean; quality: SphereQuality; reduced: boolean; micAnalysed: boolean
}) {
  const host = useRef<HTMLDivElement>(null)
  const st = useRef({ phase, light, micAnalysed, dirty: true })
  st.current.phase = phase
  st.current.light = light
  st.current.micAnalysed = micAnalysed
  st.current.dirty = true

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: quality === 'high', powerPreference: 'high-performance' })
    } catch {
      el.dataset.failed = 'true'
      return
    }
    const px = Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1.25 : 2)
    renderer.setPixelRatio(px)
    renderer.setClearColor(0x000000, 0)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30)
    camera.position.z = 5.6
    const world = new THREE.Group()
    world.rotation.x = 0.32
    scene.add(world)

    const bands = Array.from({ length: 8 }, () => 0)
    const shared = { uTime: { value: 0 }, uLevel: { value: 0.05 }, uThink: { value: 0 }, uBands: { value: bands } }
    const cols = { uColA: { value: new THREE.Color() }, uColB: { value: new THREE.Color() }, uCrit: { value: new THREE.Color() } }

    // shell
    const N = quality === 'low' ? 1100 : 2600
    const { pos, seed } = fib(N)
    const shellGeo = new THREE.BufferGeometry()
    shellGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    shellGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const shellMat = new THREE.ShaderMaterial({
      vertexShader: shellVert, fragmentShader: pointFrag, transparent: true, depthWrite: false,
      uniforms: { ...shared, ...cols, uSize: { value: quality === 'low' ? 2.6 : 2.2 }, uPx: { value: px }, uErr: { value: 0 }, uAlpha: { value: 0.95 } },
    })
    world.add(new THREE.Points(shellGeo, shellMat))

    // intelligence lines: nearest neighbours among a sparse subset
    const step = quality === 'low' ? 6 : 5
    const sub: number[] = []
    for (let i = 0; i < N; i += step) sub.push(i)
    const seg: number[] = []
    const segSeed: number[] = []
    for (let a = 0; a < sub.length; a++) {
      const ia = sub[a] * 3
      const near: [number, number][] = []
      for (let b = 0; b < sub.length; b++) {
        if (a === b) continue
        const ib = sub[b] * 3
        const d = (pos[ia] - pos[ib]) ** 2 + (pos[ia + 1] - pos[ib + 1]) ** 2 + (pos[ia + 2] - pos[ib + 2]) ** 2
        near.push([d, b])
      }
      near.sort((x, y) => x[0] - y[0])
      const k = seed[sub[a]] > 0.55 ? 2 : 1
      for (let j = 0; j < k; j++) {
        const ib = sub[near[j][1]] * 3
        if (near[j][0] > 0.09) continue
        seg.push(pos[ia], pos[ia + 1], pos[ia + 2], pos[ib], pos[ib + 1], pos[ib + 2])
        const sd = seed[sub[a]]
        segSeed.push(sd, sd)
      }
    }
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3))
    lineGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(segSeed, 1))
    const lineMat = new THREE.ShaderMaterial({
      vertexShader: lineVert, fragmentShader: lineFrag, transparent: true, depthWrite: false,
      uniforms: { ...shared, ...cols, uAlpha: { value: 0.16 } },
    })
    world.add(new THREE.LineSegments(lineGeo, lineMat))

    // orbital rings
    const M = quality === 'low' ? 140 : 240
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: ringVert, fragmentShader: pointFrag, transparent: true, depthWrite: false,
      uniforms: { ...cols, uSize: { value: 1.7 }, uPx: { value: px }, uScale: { value: 1 }, uErr: { value: 0 }, uAlpha: { value: 0.7 } },
    })
    const rings = [
      { r: 1.3, tilt: [1.15, 0.2, 0.3], speed: 0.11 },
      { r: 1.42, tilt: [0.45, 0.9, -0.2], speed: -0.07 },
      { r: 1.22, tilt: [-0.7, -0.5, 0.6], speed: 0.05 },
    ].map((cfg, ri) => {
      const p = new Float32Array(M * 3)
      const sd = new Float32Array(M)
      for (let i = 0; i < M; i++) {
        const t = (i / M) * Math.PI * 2
        const j = 1 + (Math.sin(i * 7.31 + ri) * 0.012)
        p.set([Math.cos(t) * cfg.r * j, Math.sin(i * 3.7 + ri) * 0.012, Math.sin(t) * cfg.r * j], i * 3)
        sd[i] = 0.25 + 0.75 * Math.abs(Math.sin(t * (2 + ri) + ri))
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(p, 3))
      g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1))
      const pts = new THREE.Points(g, ringMat)
      const pivot = new THREE.Group()
      pivot.rotation.set(cfg.tilt[0], cfg.tilt[1], cfg.tilt[2])
      pivot.add(pts)
      scene.add(pivot)
      return { pts, pivot, speed: cfg.speed, g }
    })

    const applyTheme = () => {
      const p = st.current.light ? PALETTE.light : PALETTE.dark
      cols.uColA.value.set(p.a); cols.uColB.value.set(p.b); cols.uCrit.value.set(p.crit)
      for (const m of [shellMat, lineMat, ringMat]) { m.blending = p.blending; m.needsUpdate = true }
      shellMat.uniforms.uAlpha.value = p.alpha
      ringMat.uniforms.uAlpha.value = p.alpha * 0.7
      lineMat.uniforms.uAlpha.value = p.line
    }
    let lastLight = !st.current.light
    const resize = () => {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) return
      renderer.setSize(r.width, r.height, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      camera.aspect = r.width / r.height
      // keep the sphere's apparent size tied to the shorter side
      camera.zoom = r.width < r.height ? r.width / r.height : 1
      camera.updateProjectionMatrix()
      st.current.dirty = true
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    let visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(el)

    // smoothed state
    let level = 0.05, vel = 0, think = 0, err = 0, listen = 0, t = reduced ? 12 : 0
    let last = performance.now()
    let raf = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || document.hidden) { last = now; return }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const ph = st.current.phase
      if (st.current.light !== lastLight) { lastLight = st.current.light; applyTheme() }
      if (reduced) {
        // one settled frame per state change; no continuous motion
        if (!st.current.dirty) return
        st.current.dirty = false
        level = ph === 'idle' || ph === 'error' ? 0.05 : 0.2
        think = ph === 'thinking' ? 1 : 0
        err = ph === 'error' ? 1 : 0
      } else {
        t += dt * (ph === 'thinking' ? 1.6 : ph === 'speaking' ? 1.3 : 1)
        const pulse = pulseNow(now)
        let target = 0.05 + Math.sin(t * 0.9) * 0.015
        if (ph === 'listening') target = st.current.micAnalysed ? 0.12 + audio.level * 0.95 : 0.28 + Math.sin(t * 2.1) * 0.06
        else if (ph === 'thinking') target = 0.16 + Math.sin(t * 3) * 0.04
        else if (ph === 'speaking') target = 0.3 + pulse * 0.55 + Math.sin(t * 5.3) * 0.05
        // critically damped-ish spring: elastic but no ringing
        vel += (target - level) * dt * 60 * 0.09
        vel *= 0.72
        level = Math.max(0, level + vel)
        think += ((ph === 'thinking' ? 1 : 0) - think) * Math.min(1, dt * 3)
        err += ((ph === 'error' ? 1 : 0) - err) * Math.min(1, dt * 4)
        listen += ((ph === 'listening' ? 1 : 0) - listen) * Math.min(1, dt * 5)
      }
      const live = st.current.micAnalysed && ph === 'listening'
      for (let b = 0; b < 8; b++) {
        const want = live ? audio.bands[b] : ph === 'speaking' && !reduced ? 0.35 + 0.35 * Math.sin(t * 4 + b * 1.3) : 0
        bands[b] += (want - bands[b]) * 0.25
      }
      shared.uTime.value = t
      shared.uLevel.value = Math.min(1.1, level)
      shared.uThink.value = think
      shellMat.uniforms.uErr.value = err
      ringMat.uniforms.uErr.value = err
      lineMat.uniforms.uAlpha.value = (st.current.light ? PALETTE.light.line : PALETTE.dark.line) * (1 + think * 2.2 + level * 0.8) * (1 - err * 0.5)
      world.rotation.y += dt * (0.06 + level * 0.18 + think * 0.25)
      const breathe = 1 + Math.sin(t * 0.8) * 0.012 + listen * 0.05
      world.scale.setScalar(breathe)
      rings.forEach((r, i) => { r.pts.rotation.y += dt * r.speed * (1 + think * 2.5); r.pivot.rotation.z += dt * 0.004 * (i - 1) })
      ringMat.uniforms.uScale.value = 1 + listen * 0.06 + level * 0.05
      renderer.render(scene, camera)
    }
    applyTheme()
    lastLight = st.current.light
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      shellGeo.dispose(); lineGeo.dispose(); rings.forEach((r) => r.g.dispose())
      shellMat.dispose(); lineMat.dispose(); ringMat.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [quality, reduced])

  return <div ref={host} className="jarvis-sphere-canvas" />
}
