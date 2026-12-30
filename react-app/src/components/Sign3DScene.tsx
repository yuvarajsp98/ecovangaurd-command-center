import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Signboard } from '../types/fleet';

interface Sign3DSceneProps {
  sign: Signboard;
}

/**
 * Interactive Three.js 3D Digital Twin Scene for EcoVanguard smart road signboards.
 * Drag to orbit, visualizes real-time MPU6050 tilt, backlit orange luminance,
 * solar panel tilt, and spinning Micro-VAWT turbine rotor speed.
 */
export function Sign3DScene({ sign }: Sign3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const signRef = useRef(sign);
  signRef.current = sign;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070B14');
    scene.fog = new THREE.Fog('#070B14', 8, 22);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 3.2, 7.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Lighting
    scene.add(new THREE.AmbientLight(0x94a3b8, 0.7));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const glowLight = new THREE.PointLight(0xf97316, 2.2, 8);
    glowLight.position.set(0, 2.8, 0.9);
    scene.add(glowLight);

    // Highway asphalt deck
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    scene.add(road);

    const grid = new THREE.GridHelper(24, 24, 0x1f2937, 0x131d2f);
    grid.position.y = 0.01;
    scene.add(grid);

    // Tilted smart pole assembly
    const assembly = new THREE.Group();
    scene.add(assembly);

    const basePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.12, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 })
    );
    basePlate.position.y = 0.06;
    assembly.add(basePlate);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 3.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 })
    );
    pole.position.y = 1.85;
    assembly.add(pole);

    // Backlit safety-orange sign cabinet
    const signMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: 0xf97316,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 0.14), signMat);
    signBox.position.set(0, 2.7, 0.1);
    assembly.add(signBox);

    // Solar panel crown
    const solar = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.05, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x0c4a6e, metalness: 0.6, roughness: 0.2 })
    );
    solar.position.set(-0.35, 3.78, 0);
    solar.rotation.x = 0.42;
    assembly.add(solar);

    // Spinning Micro-VAWT rotor
    const rotor = new THREE.Group();
    rotor.position.set(0.45, 3.92, 0);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.5, roughness: 0.3 });
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 0.22), bladeMat);
      const angle = (i * Math.PI * 2) / 3;
      blade.position.set(Math.cos(angle) * 0.22, 0, Math.sin(angle) * 0.22);
      blade.rotation.y = -angle;
      rotor.add(blade);
    }
    assembly.add(rotor);

    let orbitAngle = 0.42;
    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      orbitAngle += (e.clientX - lastX) * 0.009;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const cur = signRef.current;
      const targetTilt = THREE.MathUtils.degToRad(Math.max(-35, Math.min(35, cur.telemetry.poleTiltDeg)));
      assembly.rotation.z = THREE.MathUtils.lerp(assembly.rotation.z, -targetTilt, 0.08);
      rotor.rotation.y += 0.02 + cur.telemetry.windInputW * 0.015;
      const isOff = cur.mode === 'maintenance' || cur.ledOpenCircuitFault;
      const strobePulse = cur.mode === 'strobe' ? (Math.sin(performance.now() * 0.014) > 0 ? 1 : 0.12) : 1;
      signMat.emissiveIntensity = isOff ? 0 : (cur.telemetry.currentBrightnessPct / 100) * 1.3 * strobePulse;
      glowLight.intensity = isOff ? 0 : (cur.telemetry.currentBrightnessPct / 100) * 3.0 * strobePulse;
      if (!dragging) orbitAngle += 0.0025;
      camera.position.x = Math.sin(orbitAngle) * 7.2;
      camera.position.z = Math.cos(orbitAngle) * 7.2;
      camera.lookAt(0, 2.2, 0);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="h-[380px] w-full rounded-2xl overflow-hidden border border-slate-700/70" />;
}
