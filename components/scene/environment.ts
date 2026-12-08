import * as THREE from "three"

/*
  The space around the floating car, fully on the GPU: a few hundred motes in a
  loose shell around it, drifting slowly in every direction (no "down" in zero g).
  They give depth and a sense of scale while the car turns.
*/

export function createMotes(count: number) {
  const seeds = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) {
    // Uniform direction, radius biased toward the middle of a 1.8-7 m shell.
    const u = Math.random() * 2 - 1
    const a = Math.random() * Math.PI * 2
    const r = 1.8 + Math.pow(Math.random(), 0.7) * 5.2
    const s = Math.sqrt(1 - u * u)
    seeds[i * 4] = Math.cos(a) * s * r
    seeds[i * 4 + 1] = u * r * 0.6
    seeds[i * 4 + 2] = Math.sin(a) * s * r
    seeds[i * 4 + 3] = Math.random()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4))
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12)
  const uniforms = {
    uTime: { value: 0 },
    uPixel: { value: 1 },
    uColor: { value: new THREE.Color(0xcfd6df) },
    uOpacity: { value: 1 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uTime, uPixel;
      varying float vAlpha;
      void main() {
        vec3 p = seed.xyz;
        float w = seed.w * 6.283;
        p += vec3(sin(uTime * 0.11 + w), sin(uTime * 0.09 + w * 1.7), cos(uTime * 0.1 + w * 2.3)) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = max(1.0, uPixel * (0.005 + seed.w * 0.013) / -mv.z);
        vAlpha = (0.2 + 0.8 * fract(seed.w * 7.31)) * (0.6 + 0.4 * sin(uTime * 0.6 + seed.w * 40.0));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        // Premultiplied, with alpha to match: on a light page the motes vanish
        // instead of leaving dark specks where the canvas turned opaque.
        float k = a * vAlpha * 0.5 * uOpacity;
        gl_FragColor = vec4(uColor * k, k);
      }
    `,
  })
  const points = new THREE.Points(geometry, material)
  return { points, uniforms }
}
