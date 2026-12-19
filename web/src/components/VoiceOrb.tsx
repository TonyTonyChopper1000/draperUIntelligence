import { Mesh, Program, Renderer, Triangle } from 'ogl'
import { useEffect, useRef } from 'react'
import { hasWebGL, useReducedMotion } from '../lib/hooks'
import { useTheme } from '../lib/theme'

/*
  Jarvis's presence, drawn with OGL: a single full-screen triangle and a
  fragment shader. A banded sphere of light whose surface ripples with the
  `level` (0 idle, ~0.5 thinking, 1 speaking).
*/

const vertex = /* glsl */ `
  attribute vec2 position;
  attribute vec2 uv;
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }
`

const fragment = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uLevel;
  uniform float uLight;
  uniform vec2 uRes;
  varying vec2 vUv;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0) * 2.0;
    float t = uTime * (0.35 + uLevel * 0.9);
    float a = atan(p.y, p.x);
    float n = noise(vec3(cos(a) * 1.6, sin(a) * 1.6, t)) * 2.0 - 1.0;
    float R = 0.62 + n * (0.025 + uLevel * 0.09);
    float d = length(p);

    // shell and inner bands
    float shell = smoothstep(0.018, 0.0, abs(d - R));
    float body = smoothstep(R, R - 0.45, d);
    float bands = 0.5 + 0.5 * sin(d * 34.0 - t * 5.0 + n * 4.0);
    bands *= smoothstep(R, 0.0, d) * (0.25 + uLevel * 0.55);

    vec3 saffron = mix(vec3(0.94, 0.66, 0.23), vec3(0.78, 0.47, 0.06), uLight);
    vec3 paper = mix(vec3(0.94, 0.91, 0.85), vec3(0.42, 0.25, 0.03), uLight);
    vec3 col = saffron * (body * 0.18 + bands * 0.55) + mix(saffron, paper, 0.5) * shell * (0.8 + uLevel * 0.6);
    float glow = exp(-pow(max(d - R, 0.0) * 5.0, 2.0)) * (0.25 + uLevel * 0.5);
    col += saffron * glow * 0.6;
    float alpha = clamp(body * 0.35 + shell + bands + glow * 0.8, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`

export default function VoiceOrb({ level = 0, size = 220, label }: { level?: number; size?: number; label?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const levelRef = useRef(level)
  const reduced = useReducedMotion()
  const light = useTheme() === 'light'
  const lightRef = useRef(light)
  levelRef.current = level
  lightRef.current = light

  useEffect(() => {
    const el = host.current
    if (!el || !hasWebGL()) return
    const renderer = new Renderer({ alpha: true, dpr: Math.min(window.devicePixelRatio, 2), premultipliedAlpha: false })
    const gl = renderer.gl
    gl.clearColor(0, 0, 0, 0)
    el.appendChild(gl.canvas)
    gl.canvas.style.width = '100%'
    gl.canvas.style.height = '100%'
    const program = new Program(gl, {
      vertex, fragment, transparent: true,
      uniforms: { uTime: { value: 0 }, uLevel: { value: 0 }, uLight: { value: 0 }, uRes: { value: [1, 1] } },
    })
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program })
    const resize = () => {
      const r = el.getBoundingClientRect()
      renderer.setSize(r.width, r.height)
      program.uniforms.uRes.value = [r.width, r.height]
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    let raf = 0
    let visible = true
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(el)
    const start = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || document.hidden) return
      const u = program.uniforms
      u.uLevel.value += (levelRef.current - u.uLevel.value) * 0.08
      u.uLight.value = lightRef.current ? 1 : 0
      u.uTime.value = reduced ? 1.5 : (now - start) / 1000
      renderer.render({ scene: mesh })
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      gl.canvas.remove()
    }
  }, [reduced])

  return (
    <div
      ref={host}
      className="voice-orb"
      role="img"
      aria-label={label ?? 'Jarvis'}
      style={{ width: size, height: size, maxWidth: '100%', aspectRatio: '1', position: 'relative' }}
    />
  )
}
