'use client';

import { useRef, useEffect, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

export interface SceneState {
  armPos: [number, number, number];
  gripperOpen: boolean;
  heldBlock: string | null;
  blockPositions: Record<string, [number, number, number]>;
  currentStep: number;
}

const BLOCK_COLORS: Record<string, string> = {
  red: '#ff4444',
  blue: '#3399ff',
  green: '#22dd66',
};

function RobotArm({ stateRef }: { stateRef: React.MutableRefObject<SceneState> }) {
  const groupRef = useRef<THREE.Group>(null);
  const seg1Ref = useRef<THREE.Group>(null);
  const seg2Ref = useRef<THREE.Group>(null);
  const gripperLRef = useRef<THREE.Mesh>(null);
  const gripperRRef = useRef<THREE.Mesh>(null);
  const targetPos = useRef(new THREE.Vector3(0, 200, 0));
  const currentPos = useRef(new THREE.Vector3(0, 200, 0));
  const gripperTarget = useRef(15);

  useFrame(() => {
    const st = stateRef.current;
    targetPos.current.set(...st.armPos);
    gripperTarget.current = st.gripperOpen ? 15 : 3;

    currentPos.current.lerp(targetPos.current, 0.06);
    const px = currentPos.current.x;
    const py = currentPos.current.y;
    const pz = currentPos.current.z;

    if (groupRef.current) {
      groupRef.current.rotation.y = Math.atan2(px, pz);
    }

    const horizDist = Math.sqrt(px * px + pz * pz);
    const totalDist = Math.sqrt(horizDist * horizDist + (py - 40) * (py - 40));
    const L1 = 100;
    const L2 = 100;
    const clampedDist = Math.min(totalDist, L1 + L2 - 1);

    const cosElbow = (L1 * L1 + L2 * L2 - clampedDist * clampedDist) / (2 * L1 * L2);
    const elbowAngle = Math.acos(Math.max(-1, Math.min(1, cosElbow)));
    const cosShoulder = (L1 * L1 + clampedDist * clampedDist - L2 * L2) / (2 * L1 * clampedDist);
    const shoulderAngle = Math.acos(Math.max(-1, Math.min(1, cosShoulder)));
    const targetFromVertical = Math.atan2(horizDist, Math.max(0.01, py - 40));
    const shoulderFinal = targetFromVertical - shoulderAngle;

    if (seg1Ref.current) seg1Ref.current.rotation.z = shoulderFinal;
    if (seg2Ref.current) seg2Ref.current.rotation.z = -(Math.PI - elbowAngle);

    if (gripperLRef.current) {
      gripperLRef.current.position.x = THREE.MathUtils.lerp(
        gripperLRef.current.position.x, -gripperTarget.current, 0.12
      );
    }
    if (gripperRRef.current) {
      gripperRRef.current.position.x = THREE.MathUtils.lerp(
        gripperRRef.current.position.x, gripperTarget.current, 0.12
      );
    }
  });

  return (
    <group ref={groupRef} position={[0, 40, 0]}>
      <mesh position={[0, -20, 0]}>
        <cylinderGeometry args={[30, 35, 40, 32]} />
        <meshStandardMaterial color="#b0b4c4" metalness={0.6} roughness={0.3} />
      </mesh>
      <group ref={seg1Ref}>
        <mesh position={[0, 50, 0]}>
          <cylinderGeometry args={[8, 10, 100, 16]} />
          <meshStandardMaterial color="#c0c4d4" metalness={0.7} roughness={0.2} />
        </mesh>
        <group ref={seg2Ref} position={[0, 100, 0]}>
          <mesh position={[0, 50, 0]}>
            <cylinderGeometry args={[7, 8, 100, 16]} />
            <meshStandardMaterial color="#d0d4e4" metalness={0.7} roughness={0.2} />
          </mesh>
          <group position={[0, 100, 0]}>
            <mesh position={[0, 5, 0]}>
              <boxGeometry args={[30, 15, 20]} />
              <meshStandardMaterial color="#a0a4b4" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh ref={gripperLRef} position={[-15, -8, 0]}>
              <boxGeometry args={[6, 25, 15]} />
              <meshStandardMaterial color="#e8a020" metalness={0.6} roughness={0.3} emissive="#442000" emissiveIntensity={0.3} />
            </mesh>
            <mesh ref={gripperRRef} position={[15, -8, 0]}>
              <boxGeometry args={[6, 25, 15]} />
              <meshStandardMaterial color="#e8a020" metalness={0.6} roughness={0.3} emissive="#442000" emissiveIntensity={0.3} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

function Table() {
  return (
    <>
      <mesh position={[0, -5, 0]} receiveShadow>
        <boxGeometry args={[400, 10, 200]} />
        <meshStandardMaterial color="#a07852" roughness={0.7} />
      </mesh>
      {[[-180, 80], [180, 80], [-180, -80], [180, -80]].map(([x, z], i) => (
        <mesh key={i} position={[x, -50, z]}>
          <boxGeometry args={[15, 90, 15]} />
          <meshStandardMaterial color="#705038" />
        </mesh>
      ))}
    </>
  );
}

function ScreenshotManager({ onCapture }: { onCapture: (s: string) => void }) {
  const { gl } = useThree();
  useEffect(() => {
    (window as any).__captureVlaScene = () => {
      try {
        const dataUrl = gl.domElement.toDataURL('image/png');
        onCapture(dataUrl.split(',')[1]);
      } catch (e) {
        console.error('Screenshot failed:', e);
      }
    };
  }, [gl, onCapture]);
  return null;
}

export default function RobotArmScene({
  stateRef,
  onScreenshot,
}: {
  stateRef: React.MutableRefObject<SceneState>;
  onScreenshot: (s: string) => void;
}) {
  const state = stateRef.current;

  return (
    <Canvas
      camera={{ position: [300, 250, 350], fov: 45 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onCreated={({ gl }) => gl.setClearColor('#1a1a2e')}
    >
      <ambientLight intensity={0.7} />
      <directionalLight position={[200, 300, 200]} intensity={1.3} castShadow />
      <directionalLight position={[-200, 200, -100]} intensity={0.5} />
      <pointLight position={[-200, 200, 0]} intensity={0.6} />

      <Table />
      {Object.entries(state.blockPositions).map(([name, pos]) => (
        <mesh key={name} position={pos} castShadow>
          <boxGeometry args={[35, 40, 35]} />
          <meshStandardMaterial color={BLOCK_COLORS[name]} roughness={0.4} metalness={0.1} />
        </mesh>
      ))}
      <RobotArm stateRef={stateRef} />
      <OrbitControls
        enableDamping
        dampingFactor={0.1}
        minDistance={200}
        maxDistance={800}
        target={[0, 50, 0]}
      />
      <gridHelper args={[600, 30, '#555577', '#333355']} position={[0, -100, 0]} />
      <ScreenshotManager onCapture={onScreenshot} />
    </Canvas>
  );
}
