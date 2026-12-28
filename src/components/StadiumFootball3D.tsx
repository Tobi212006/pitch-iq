import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function createFootballTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  // Rich off-white leather base with subtle grain
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, size, size);

  // Subtle leather grain noise
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 210 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.16)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Stylized geometric broadcast panel seams & emerald/navy accents
  const drawPolygon = (cx: number, cy: number, r: number, sides: number, fill: string, stroke: string) => {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * Math.PI) / sides - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  };

  // Repeating athletic panel motif wrapped cleanly across UV space
  const cols = 4;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * (size / cols);
      const cy = (r + 0.5) * (size / rows);
      drawPolygon(cx, cy, 38, 5, '#0F172A', '#334155');
      drawPolygon(cx, cy, 24, 5, '#10B981', '#064E3B');
      // Subtle seam spokes radiating outward
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
        ctx.lineTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86);
        ctx.stroke();
      }
    }
  }

  // Roughness map (glossy panels vs matte seams)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#555555';
  rctx.fillRect(0, 0, size, size);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * (size / cols);
      const cy = (r + 0.5) * (size / rows);
      rctx.beginPath();
      rctx.arc(cx, cy, 38, 0, Math.PI * 2);
      rctx.fillStyle = '#9E9E9E';
      rctx.fill();
    }
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { colorMap, roughnessMap };
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function StadiumFootball3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    const width = container.clientWidth || 300;
    const height = container.clientHeight || 300;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 5.4);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Stadium floodlight rig
    const ambient = new THREE.AmbientLight('#cbd5e1', 0.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#f8fafc', 2.4);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const emeraldRim = new THREE.DirectionalLight('#10b981', 1.5);
    emeraldRim.position.set(-4, -2, -3);
    scene.add(emeraldRim);

    const skyRim = new THREE.DirectionalLight('#38bdf8', 1.1);
    skyRim.position.set(3, 3, -4);
    scene.add(skyRim);

    // Composite 3D Hero Group (ball + machined orbital rings + broadcast node markers)
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const { colorMap, roughnessMap } = createFootballTextures();
    const ballGeo = new THREE.IcosahedronGeometry(1.18, 4);
    const ballMat = new THREE.MeshStandardMaterial({
      map: colorMap,
      roughnessMap,
      roughness: 0.45,
      metalness: 0.08,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    heroGroup.add(ballMesh);

    // Geodesic wireframe accent cage slightly outside ball surface for analytics motif
    const cageGeo = new THREE.IcosahedronGeometry(1.22, 1);
    const cageEdges = new THREE.EdgesGeometry(cageGeo);
    const cageMat = new THREE.LineBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.28,
    });
    const cageMesh = new THREE.LineSegments(cageEdges, cageMat);
    heroGroup.add(cageMesh);

    // Brushed metallic orbital tracking ring 1
    const ringGeo1 = new THREE.TorusGeometry(1.68, 0.014, 16, 100);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      metalness: 0.85,
      roughness: 0.22,
      transparent: true,
      opacity: 0.65,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.42;
    ring1.rotation.y = Math.PI * 0.14;
    heroGroup.add(ring1);

    // Brushed metallic orbital tracking ring 2
    const ringGeo2 = new THREE.TorusGeometry(1.92, 0.01, 12, 100);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: '#10b981',
      metalness: 0.8,
      roughness: 0.28,
      transparent: true,
      opacity: 0.4,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI * 0.34;
    ring2.rotation.z = Math.PI * 0.22;
    heroGroup.add(ring2);

    // Small trajectory node satellites on ring 1
    const nodeGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#10b981',
      emissiveIntensity: 0.8,
      metalness: 0.3,
      roughness: 0.2,
    });
    const nodeA = new THREE.Mesh(nodeGeo, nodeMat);
    nodeA.position.set(1.68, 0, 0);
    ring1.add(nodeA);

    const nodeB = new THREE.Mesh(nodeGeo, nodeMat);
    nodeB.position.set(-1.68, 0, 0);
    ring1.add(nodeB);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 0.5;
      pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 0.35;
    };
    container.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 300;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl || prefersReduced) renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    // Render initial frame
    renderer.render(scene, camera);

    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const step = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();
      ballMesh.rotation.y = elapsed * 0.32 + pointerX;
      ballMesh.rotation.x = Math.sin(elapsed * 0.24) * 0.22 + pointerY;
      cageMesh.rotation.y = -elapsed * 0.14;
      cageMesh.rotation.z = elapsed * 0.08;
      ring1.rotation.z = elapsed * 0.28;
      ring2.rotation.y = -elapsed * 0.18;
      heroGroup.position.y = Math.sin(elapsed * 0.9) * 0.08;
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(step, 80);
          }
        };
        poll();
      } else {
        rafId = requestAnimationFrame(step);
      }
    };

    if (!prefersReduced) {
      if (isSoftwareGl) timerId = window.setTimeout(step, 80);
      else rafId = requestAnimationFrame(step);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      container.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      ballGeo.dispose();
      ballMat.dispose();
      colorMap.dispose();
      roughnessMap.dispose();
      cageGeo.dispose();
      cageEdges.dispose();
      cageMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (fallback) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <svg viewBox="0 0 220 220" className="h-56 w-56 opacity-90" aria-hidden="true">
          <defs>
            <radialGradient id="ballGlow" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#475569" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="110" r="88" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="6 6" opacity="0.5" />
          <circle cx="110" cy="110" r="64" fill="url(#ballGlow)" />
          <polygon points="110,72 136,92 126,124 94,124 84,92" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D tactical match ball visualization"
    />
  );
}
