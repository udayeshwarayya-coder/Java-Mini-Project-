import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

interface LayerSpec {
  key: string;
  label: string;
  title: string;
  subtitle: string;
  color: string;
  ink: string;
  subInk: string;
  accent: string;
  baseY: number;
  explodedY: number;
  roughness: number;
  metalness: number;
}

const LAYERS: LayerSpec[] = [
  {
    key: 'model',
    label: '04 · Model & Supabase',
    title: 'MODEL & CLOUD STORAGE',
    subtitle: 'PostgreSQL Entities · 4 MB Photo Bucket',
    color: '#1E3A8A',
    ink: '#FFFFFF',
    subInk: '#C7D2FE',
    accent: '#D97706',
    baseY: 0.24,
    explodedY: 0.24,
    roughness: 0.42,
    metalness: 0.12,
  },
  {
    key: 'repository',
    label: '03 · Repository',
    title: 'REPOSITORY LAYER',
    subtitle: 'Spring Data JPA · Parameterized JPQL',
    color: '#E8E2D6',
    ink: '#1C1917',
    subInk: '#57534E',
    accent: '#1E3A8A',
    baseY: 0.52,
    explodedY: 0.96,
    roughness: 0.78,
    metalness: 0.04,
  },
  {
    key: 'service',
    label: '02 · Service',
    title: 'SERVICE LAYER',
    subtitle: 'Business Rules · Storage Validation',
    color: '#EEF2FF',
    ink: '#1C1917',
    subInk: '#475569',
    accent: '#92400E',
    baseY: 0.80,
    explodedY: 1.68,
    roughness: 0.55,
    metalness: 0.08,
  },
  {
    key: 'controller',
    label: '01 · Controller',
    title: 'CONTROLLER & THYMELEAF',
    subtitle: 'Routes · Bean Validation · VTU Report',
    color: '#FFFFFF',
    ink: '#1C1917',
    subInk: '#57534E',
    accent: '#1E3A8A',
    baseY: 1.08,
    explodedY: 2.40,
    roughness: 0.62,
    metalness: 0.03,
  },
];

function createLayerTexture(
  spec: LayerSpec,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 700;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = spec.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle hairline architectural frame
    ctx.strokeStyle = spec.key === 'model' ? 'rgba(255,255,255,0.28)' : 'rgba(28,25,23,0.14)';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);

    // Corner accent rule
    ctx.fillStyle = spec.accent;
    ctx.fillRect(72, 86, 84, 8);

    // Primary title
    ctx.fillStyle = spec.ink;
    ctx.font = '600 46px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(spec.title, 72, 340);

    // Subtitle
    ctx.fillStyle = spec.subInk;
    ctx.font = '400 30px "JetBrains Mono", monospace';
    ctx.fillText(spec.subtitle, 72, 405);

    // Subtle folio grid lines at right
    ctx.strokeStyle = spec.key === 'model' ? 'rgba(255,255,255,0.12)' : 'rgba(28,25,23,0.06)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const y = 485 + i * 38;
      ctx.beginPath();
      ctx.moveTo(72, y);
      ctx.lineTo(i === 3 ? 620 : 940, y);
      ctx.stroke();
    }

    // Index stamp top-right
    ctx.fillStyle = spec.subInk;
    ctx.font = '500 28px "JetBrains Mono", monospace';
    const num = spec.label.split(' ')[0];
    ctx.fillText(`LAYER ${num}`, 790, 102);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(28, 25, 23, 0.24)');
    grad.addColorStop(0.55, 'rgba(28, 25, 23, 0.09)');
    grad.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createRoundedPlateGeometry(w: number, d: number, r: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

export const ArchitectureScene3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [exploded, setExploded] = useState(true);
  const [activeLayer, setActiveLayer] = useState<string>('controller');

  const explodedRef = useRef(exploded);
  const activeLayerRef = useRef(activeLayer);
  const triggerRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    explodedRef.current = exploded;
    triggerRenderRef.current?.();
  }, [exploded]);

  useEffect(() => {
    activeLayerRef.current = activeLayer;
    triggerRenderRef.current?.();
  }, [activeLayer]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F1EDE5');
    scene.fog = new THREE.Fog('#F1EDE5', 11, 24);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
    camera.position.set(4.9, 4.1, 5.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.15, 0);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.update();

    // 3-point warm/cool studio lighting rig
    const hemi = new THREE.HemisphereLight('#DBEAFE', '#D6CEBE', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.85);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.65);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [envTex];

    // Contact shadow plane
    const shadowTex = createContactShadowTexture();
    disposables.push(shadowTex);
    const shadowGeo = new THREE.PlaneGeometry(5.6, 4.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.01;
    scene.add(shadowMesh);
    disposables.push(shadowGeo, shadowMat);

    // Stepped stone plinth base
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const plinthGeo = createRoundedPlateGeometry(3.45, 2.48, 0.16, 0.14);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#D6CEBE',
      roughness: 0.86,
      metalness: 0.04,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.04;
    plinth.receiveShadow = true;
    rootGroup.add(plinth);
    disposables.push(plinthGeo, plinthMat);

    // Four brushed brass guide rods (mechanical framing)
    const rodMat = new THREE.MeshPhysicalMaterial({
      color: '#B4833E',
      metalness: 0.9,
      roughness: 0.24,
    });
    const rodGeo = new THREE.CylinderGeometry(0.026, 0.026, 2.55, 16);
    const rodPositions: Array<[number, number]> = [
      [-1.36, -0.92],
      [1.36, -0.92],
      [-1.36, 0.92],
      [1.36, 0.92],
    ];
    rodPositions.forEach(([rx, rz]) => {
      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.set(rx, 1.32, rz);
      rod.castShadow = true;
      rootGroup.add(rod);
    });
    disposables.push(rodGeo, rodMat);

    // Subtle horizontal brass ring orbiting the mid-plane
    const ringGeo = new THREE.TorusGeometry(2.12, 0.014, 12, 72);
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: '#1E3A8A',
      metalness: 0.65,
      roughness: 0.32,
      transparent: true,
      opacity: 0.48,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.28;
    rootGroup.add(ring);
    disposables.push(ringGeo, ringMat);

    // Four composite OOP architectural layer plates
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const plateGeo = createRoundedPlateGeometry(2.96, 2.02, 0.11, 0.09);
    const topLabelGeo = new THREE.PlaneGeometry(2.74, 1.84);
    disposables.push(plateGeo, topLabelGeo);

    interface PlateEntry {
      key: string;
      spec: LayerSpec;
      group: THREE.Group;
      baseMat: THREE.MeshPhysicalMaterial;
      edgeMat: THREE.MeshStandardMaterial;
    }

    const plateEntries: PlateEntry[] = LAYERS.map((spec) => {
      const g = new THREE.Group();
      const baseMat = new THREE.MeshPhysicalMaterial({
        color: spec.color,
        roughness: spec.roughness,
        metalness: spec.metalness,
        clearcoat: spec.key === 'model' ? 0.35 : 0.1,
      });
      const plateMesh = new THREE.Mesh(plateGeo, baseMat);
      plateMesh.castShadow = true;
      plateMesh.receiveShadow = true;
      g.add(plateMesh);

      const labelTex = createLayerTexture(spec, maxAniso);
      const labelMat = new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.72,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const labelMesh = new THREE.Mesh(topLabelGeo, labelMat);
      labelMesh.rotation.x = -Math.PI / 2;
      labelMesh.position.y = 0.072;
      g.add(labelMesh);

      // Small active indicator trim bar on front edge
      const trimGeo = new THREE.BoxGeometry(0.95, 0.028, 0.024);
      const edgeMat = new THREE.MeshStandardMaterial({
        color: spec.accent,
        roughness: 0.32,
        metalness: 0.5,
      });
      const trim = new THREE.Mesh(trimGeo, edgeMat);
      trim.position.set(-0.7, 0.0, 1.04);
      g.add(trim);

      g.position.y = spec.explodedY;
      rootGroup.add(g);
      disposables.push(baseMat, labelTex, labelMat, trimGeo, edgeMat);

      return { key: spec.key, spec, group: g, baseMat, edgeMat };
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        renderDirty = false;

        let needsMore = false;
        const isExploded = explodedRef.current;
        const focused = activeLayerRef.current;

        for (const entry of plateEntries) {
          const targetY = isExploded ? entry.spec.explodedY : entry.spec.baseY;
          const nextY = THREE.MathUtils.damp(entry.group.position.y, targetY, 7, dt);
          if (Math.abs(nextY - targetY) > 0.003) needsMore = true;
          entry.group.position.y = nextY;

          const targetX = entry.key === focused ? 0.14 : 0;
          const nextX = THREE.MathUtils.damp(entry.group.position.x, targetX, 8, dt);
          if (Math.abs(nextX - targetX) > 0.002) needsMore = true;
          entry.group.position.x = nextX;

          const targetZ = entry.key === focused ? 0.1 : 0;
          const nextZ = THREE.MathUtils.damp(entry.group.position.z, targetZ, 8, dt);
          if (Math.abs(nextZ - targetZ) > 0.002) needsMore = true;
          entry.group.position.z = nextZ;

          entry.edgeMat.emissive.setHex(entry.key === focused ? 0x1e3a8a : 0x000000);
          entry.edgeMat.emissiveIntensity = entry.key === focused ? 0.45 : 0;
        }

        const ringTargetY = isExploded ? 1.32 : 0.72;
        const nextRingY = THREE.MathUtils.damp(ring.position.y, ringTargetY, 6, dt);
        if (Math.abs(nextRingY - ringTargetY) > 0.003) needsMore = true;
        ring.position.y = nextRingY;

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    triggerRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    // Initial render
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      triggerRenderRef.current = null;
    };
  }, []);

  const selectedSpec = LAYERS.find((l) => l.key === activeLayer) ?? LAYERS[3];

  return (
    <div className="relative flex h-full min-h-[430px] flex-col overflow-hidden rounded-2xl border border-[#E2DDD3] bg-[#F1EDE5]">
      <div
        ref={mountRef}
        className="relative flex-1 min-h-[340px] cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D Spring Boot layered architecture diagram"
      />

      {/* Compact solid bottom control strip (no backdrop-filter over WebGL) */}
      <div className="border-t border-[#E2DDD3] bg-[#F8F6F1] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {[...LAYERS].reverse().map((layer) => (
              <button
                key={layer.key}
                type="button"
                onClick={() => setActiveLayer(layer.key)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  activeLayer === layer.key
                    ? 'bg-[#1E3A8A] text-white'
                    : 'text-[#57534E] hover:bg-[#EBE6DF] hover:text-[#1C1917]'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setExploded((prev) => !prev)}
            className="whitespace-nowrap shrink-0 rounded-md border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EBE6DF]"
          >
            {exploded ? 'Stack Layers' : 'Explode Layers'}
          </button>
        </div>
        <p className="mt-2 text-xs text-[#57534E]">
          <span className="font-semibold text-[#1C1917]">{selectedSpec.title}</span>
          <span aria-hidden="true"> · </span>
          <span>{selectedSpec.subtitle}</span>
          <span aria-hidden="true"> · </span>
          <span>Drag 3D view to orbit</span>
        </p>
      </div>
    </div>
  );
};
