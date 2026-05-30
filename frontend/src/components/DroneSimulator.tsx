"use client";

import { useRef, useEffect } from "react";
import * as THREE from "three";

interface DroneSimulatorProps {
  command: string | null;
}

export default function DroneSimulator({ command }: DroneSimulatorProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const droneRef = useRef<THREE.Group | null>(null);
  const targetPos = useRef(new THREE.Vector3(0, 2, 0));
  const currentPos = useRef(new THREE.Vector3(0, 2, 0));
  const propellerRefs = useRef<THREE.Mesh[]>([]);
  const animRef = useRef<number>(0);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    scene.fog = new THREE.Fog(0x1a1a2e, 15, 30);

    const camera = new THREE.PerspectiveCamera(50, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(6, 5, 6);
    camera.lookAt(0, 2, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    const ambient = new THREE.AmbientLight(0x404060, 1.5);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 2);
    dirLight.position.set(5, 10, 5);
    dirLight.castShadow = true;
    scene.add(dirLight);
    const pointLight = new THREE.PointLight(0x3b82f6, 1, 15);
    pointLight.position.set(0, 4, 0);
    scene.add(pointLight);

    // Ground grid
    const gridHelper = new THREE.GridHelper(20, 20, 0x333355, 0x222244);
    scene.add(gridHelper);

    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(20, 20);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x16213e, roughness: 0.8 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Landing pad
    const padGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.05, 32);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x2a4a7f });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.025;
    scene.add(pad);
    const ringGeo = new THREE.RingGeometry(0.8, 1.0, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    scene.add(ring);

    // Build drone
    const drone = new THREE.Group();

    // Body
    const bodyGeo = new THREE.BoxGeometry(0.8, 0.2, 0.8);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2d3748, metalness: 0.6, roughness: 0.3 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    drone.add(body);

    // Center dome
    const domeGeo = new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const domeMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, metalness: 0.8, roughness: 0.2 });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.y = 0.1;
    drone.add(dome);

    // Arms & propellers
    const armPositions = [
      { x: 0.6, z: 0.6 }, { x: -0.6, z: 0.6 },
      { x: 0.6, z: -0.6 }, { x: -0.6, z: -0.6 },
    ];
    const armMat = new THREE.MeshStandardMaterial({ color: 0x4a5568 });
    const propMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, transparent: true, opacity: 0.7 });
    const propellers: THREE.Mesh[] = [];

    armPositions.forEach(({ x, z }) => {
      // Arm
      const armGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.85);
      const arm = new THREE.Mesh(armGeo, armMat);
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = Math.atan2(z, x);
      arm.position.set(x / 2, 0, z / 2);
      drone.add(arm);

      // Motor housing
      const motorGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8);
      const motor = new THREE.Mesh(motorGeo, bodyMat);
      motor.position.set(x, 0.06, z);
      drone.add(motor);

      // Propeller disc
      const propGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.02, 16);
      const prop = new THREE.Mesh(propGeo, propMat);
      prop.position.set(x, 0.15, z);
      drone.add(prop);
      propellers.push(prop);
    });

    // LED indicators
    const ledGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const frontLed = new THREE.Mesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    frontLed.position.set(0, -0.05, 0.45);
    drone.add(frontLed);
    const backLed = new THREE.Mesh(ledGeo, new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    backLed.position.set(0, -0.05, -0.45);
    drone.add(backLed);

    drone.position.copy(currentPos.current);
    scene.add(drone);
    droneRef.current = drone;
    propellerRefs.current = propellers;

    // Animation
    const clock = new THREE.Clock();
    const animate = () => {
      animRef.current = requestAnimationFrame(animate);
      const dt = clock.getDelta();

      // Smooth movement toward target
      currentPos.current.lerp(targetPos.current, dt * 2);
      drone.position.copy(currentPos.current);

      // Hover bob
      drone.position.y += Math.sin(clock.getElapsedTime() * 2) * 0.03;

      // Slight tilt based on movement direction
      const diff = targetPos.current.clone().sub(currentPos.current);
      drone.rotation.z = THREE.MathUtils.lerp(drone.rotation.z, -diff.x * 0.3, dt * 3);
      drone.rotation.x = THREE.MathUtils.lerp(drone.rotation.x, diff.z * 0.3, dt * 3);

      // Spin propellers
      propellers.forEach((p) => { p.rotation.y += 15 * dt; });

      // Camera follows drone gently
      const camTarget = new THREE.Vector3(
        drone.position.x * 0.3,
        drone.position.y,
        drone.position.z * 0.3
      );
      camera.lookAt(camTarget);

      renderer.render(scene, camera);
    };
    animate();

    // Resize handler
    const onResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(animRef.current);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  // React to commands
  useEffect(() => {
    if (!command) return;
    const t = targetPos.current;
    switch (command) {
      case "TAKEOFF":
        t.y = 3;
        break;
      case "LAND":
        t.set(0, 0.3, 0);
        break;
      case "ASCEND":
        t.y = Math.min(t.y + 0.5, 6);
        break;
      case "DESCEND":
        t.y = Math.max(t.y - 0.5, 0.3);
        break;
      case "MOVE LEFT":
        t.x = Math.max(t.x - 0.5, -4);
        break;
      case "MOVE RIGHT":
        t.x = Math.min(t.x + 0.5, 4);
        break;
      case "MOVE FORWARD":
        t.z = Math.max(t.z - 0.5, -4);
        break;
      case "HOVER / STAY":
        // No movement
        break;
    }
  }, [command]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full rounded-lg overflow-hidden"
      style={{ minHeight: 250 }}
    />
  );
}
