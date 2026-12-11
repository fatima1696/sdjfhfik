import * as THREE from 'three';

// Crisp 3-step cel/toon gradient texture (pastel shadows, never muddy black)
let _toonGradient = null;
export function getToonGradient() {
  if (_toonGradient) return _toonGradient;
  const data = new Uint8Array([
    165, 165, 165, 255,
    218, 218, 218, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _toonGradient = tex;
  return tex;
}

export function createToonMaterial(colorHex, extra = {}) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: getToonGradient(),
    ...extra,
  });
}

// Inverted-hull silhouette ink shader (smooth normal extrusion for curved shapes)
export function createInkHullMaterial(thickness = 0.032, colorHex = '#141821') {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      void main() {
        vec3 pos = position + normal * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createRoadRibbonMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uRedProgress: { value: 0.0 },
      uOpacity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRedProgress;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Illustrated pastel-vivid traffic colors with crisp ink border
        vec3 greenCol = vec3(0.36, 0.78, 0.45);
        vec3 amberCol = vec3(0.95, 0.75, 0.25);
        vec3 redCol   = vec3(0.89, 0.30, 0.26);

        float edge = smoothstep(uRedProgress - 0.08, uRedProgress + 0.03, vUv.y);
        vec3 col = mix(redCol, greenCol, edge);
        float front = exp(-pow((vUv.y - uRedProgress) * 16.0, 2.0)) * step(0.02, uRedProgress) * step(uRedProgress, 0.98);
        col = mix(col, amberCol, front * 0.9);

        // Stepped cel-shaded chevron arrows
        float chev = step(0.35, sin((vUv.y * 24.0 - uTime * 3.8) - abs(vUv.x - 0.5) * 7.0));
        col = mix(col, col * 1.18, chev * 0.45);

        // Crisp dark ink border along edges of ribbon
        float inkBorder = 1.0 - step(0.035, vUv.x) * step(vUv.x, 0.965);
        col = mix(col, vec3(0.08, 0.10, 0.14), inkBorder);

        gl_FragColor = vec4(col, uOpacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createRadarRingMaterial(colorHex = '#A78BFA') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 0.85 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float d = length(vUv - 0.5) * 2.0;
        if (d > 1.0) discard;
        // Clean flat graphic comic ripple rings (like ref frame purple token pulse!)
        float w = fract(d * 2.8 - uTime * 0.9);
        float ring = step(0.76, w) * (1.0 - smoothstep(0.65, 1.0, d));
        gl_FragColor = vec4(uColor, ring * uIntensity);
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createSkyDomeMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#7C97B8') },
      uBottomColor: { value: new THREE.Color('#C5D5E8') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;

      void main() {
        float h = clamp(normalize(vWorldPos).y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.30, 0.82, h));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
