import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './HolographicFace.css';

export type HologramMode =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'processing';

interface HolographicFaceProps {
  mode?: HologramMode;
  compact?: boolean;
}

const MODE_LABELS: Record<HologramMode, string> = {
  idle: 'SYSTEM STANDBY',
  listening: 'LISTENING',
  thinking: 'PROCESSING QUERY',
  speaking: 'VOICE OUTPUT',
  processing: 'ANALYZING INPUT',
};


const hologramVertexShader = `
  varying vec3 vNormalView;
  varying vec3 vViewPosition;
  varying vec3 vLocalPosition;

  void main() {
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewPosition = -viewPosition.xyz;
    vLocalPosition = position;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const hologramFragmentShader = `
  uniform float uTime;
  uniform float uEnergy;
  varying vec3 vNormalView;
  varying vec3 vViewPosition;
  varying vec3 vLocalPosition;

  void main() {
    vec3 normal = normalize(vNormalView);
    vec3 viewDirection = normalize(vViewPosition);

    float facing = abs(dot(normal, viewDirection));
    float rim = pow(1.0 - facing, 2.1);

    // Static digital surface detail; no vertically travelling oval scan band.
    float gridWave = sin(vLocalPosition.x * 235.0 + vLocalPosition.y * 38.0);
    float gridLine = pow(max(0.0, gridWave * 0.5 + 0.5), 25.0);

    float shimmer = 0.94 + 0.06 * sin(uTime * 1.1);
    float energy = clamp(rim * 0.95 + gridLine * 0.38, 0.0, 1.0);
    float alpha = (0.055 + rim * 0.30 + gridLine * 0.095) * uEnergy * shimmer;

    vec3 violet = vec3(0.38, 0.20, 0.78);
    vec3 silver = vec3(0.78, 0.82, 0.90);
    vec3 color = mix(violet, silver, energy);

    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.68));
  }
`;

export function HolographicFace({
  mode = 'idle',
  compact = false,
}: HolographicFaceProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef(mode);
  const [modelStatus, setModelStatus] = useState('INITIALIZING 3D SYSTEM');

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch (error) {
      console.error('JARVIS WebGL initialization failed:', error);
      setModelStatus('3D RENDERER UNAVAILABLE');
      return;
    }

    let disposed = false;
    let animationFrame = 0;
    let face: THREE.Group | null = null;
    const shaderMaterials: THREE.ShaderMaterial[] = [];

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(31, 1, 0.01, 10);
    camera.position.set(0, 0, 0.65);
    camera.lookAt(0, 0, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.className = 'jarvis-hologram__canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');

    host.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xd8d2ff, 1.05);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf0edff, 2.0);
    keyLight.position.set(1.5, 2, 3);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8b5cf6, 1.6);
    rimLight.position.set(-2, 0.5, -2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xa78bfa, 0.7, 3);
    fillLight.position.set(0, -1, 1.5);
    scene.add(fillLight);

    const faceGroup = new THREE.Group();
    scene.add(faceGroup);

    const loader = new GLTFLoader();

    const resize = () => {
      if (disposed) return;

      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);

      renderer.setSize(width, height, false);

      camera.aspect = width / height;

      if (face) {
        const bounds = new THREE.Box3().setFromObject(face);
        const size = bounds.getSize(new THREE.Vector3());
        const fov = THREE.MathUtils.degToRad(camera.fov);

        const fitHeight = size.y / (2 * Math.tan(fov / 2));
        const fitWidth = size.x / (2 * Math.tan(fov / 2) * camera.aspect);
        const distance = Math.max(fitHeight, fitWidth) * 1.2;

        camera.position.set(0, 0, Math.max(distance, 0.35));
      }

      camera.updateProjectionMatrix();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    loader.load(
      `${import.meta.env.BASE_URL}models/jarvis-head.glb`,
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(model);
        const center = bounds.getCenter(new THREE.Vector3());

        model.position.sub(center);

        model.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;

          child.castShadow = false;
          child.receiveShadow = false;

          const oldMaterials = Array.isArray(child.material)
            ? child.material
            : [child.material];

          oldMaterials.forEach((material) => {
            Object.values(material).forEach((value) => {
              if (value instanceof THREE.Texture) value.dispose();
            });
            material.dispose();
          });

          const hologramMaterial = new THREE.ShaderMaterial({
            uniforms: {
              uTime: { value: 0 },
              uEnergy: { value: 1.0 },
            },
            vertexShader: hologramVertexShader,
            fragmentShader: hologramFragmentShader,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
          });

          child.material = hologramMaterial;
          shaderMaterials.push(hologramMaterial);

          // Sample existing model vertices for a lightweight point-cloud layer.
          const source = child.geometry.getAttribute('position');
          const maxPoints = 38000;
          const stride = Math.max(1, Math.ceil(source.count / maxPoints));
          const sampled = new Float32Array(Math.ceil(source.count / stride) * 3);

          let write = 0;
          for (let i = 0; i < source.count; i += stride) {
            sampled[write++] = source.getX(i);
            sampled[write++] = source.getY(i);
            sampled[write++] = source.getZ(i);
          }

          const pointGeometry = new THREE.BufferGeometry();
          pointGeometry.setAttribute(
            'position',
            new THREE.BufferAttribute(sampled.subarray(0, write), 3),
          );

          const pointMaterial = new THREE.PointsMaterial({
            color: 0xd8ccff,
            size: 0.0017,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.86,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
          });

          child.add(new THREE.Points(pointGeometry, pointMaterial));
        });

        faceGroup.add(model);
        face = model;

        resize();
        setModelStatus('READY');
      },
      undefined,
      (error) => {
        if (disposed) return;
        console.error('JARVIS head model failed to load:', error);
        setModelStatus('3D MODEL LOAD FAILED');
      },
    );

    const clock = new THREE.Clock();

    const animate = () => {
      if (disposed) return;

      const time = clock.getElapsedTime();
      const currentMode = modeRef.current;

      const active =
        currentMode === 'listening' ||
        currentMode === 'thinking' ||
        currentMode === 'processing';

      const energy = currentMode === 'speaking' ? 1.35 : active ? 1.2 : 1.0;
      const scanSpeed = active ? 5.2 : currentMode === 'speaking' ? 7.0 : 2.7;

      shaderMaterials.forEach((material) => {
        material.uniforms.uTime.value = time * (scanSpeed / 2.7);
        material.uniforms.uEnergy.value = energy;
      });

      faceGroup.rotation.y = Math.sin(time * 0.34) * (active ? 0.024 : 0.014);
      faceGroup.rotation.x = Math.sin(time * 0.22) * 0.008;
      faceGroup.position.y = Math.sin(time * 0.72) * 0.0025;

      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      observer.disconnect();

      faceGroup.traverse((child) => {
        if (!(child instanceof THREE.Mesh || child instanceof THREE.Points)) return;

        child.geometry.dispose();

        const materials = Array.isArray(child.material)
          ? child.material
          : [child.material];

        materials.forEach((material) => material.dispose());
      });

      shaderMaterials.length = 0;
      renderer.dispose();
      renderer.forceContextLoss();

      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className={`jarvis-hologram jarvis-hologram--${mode}${compact ? ' jarvis-hologram--compact' : ''}`}
      role="img"
      aria-label={`JARVIS 3D holographic human head: ${MODE_LABELS[mode]}`}
    >
      <div className="jarvis-hologram__ambient" />

      <div className="jarvis-hologram__stage">
        <div className="jarvis-hologram__axis" />

        <div ref={mountRef} className="jarvis-hologram__viewport" />

        <div className="jarvis-hologram__particles" />

        {modelStatus !== 'READY' && (
          <div className="jarvis-hologram__loading" aria-live="polite">
            <span className="jarvis-hologram__status-dot" />
            {modelStatus}
          </div>
        )}
      </div>

      <div className="jarvis-hologram__readout">
        <span className="jarvis-hologram__status-dot" />
        <span>{MODE_LABELS[mode]}</span>
      </div>

      {!compact && (
        <div className="jarvis-hologram__subtext">
          J.A.R.V.I.S. <span>•</span> NEURAL INTERFACE
        </div>
      )}
    </div>
  );
}
