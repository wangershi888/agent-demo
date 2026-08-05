'use client';

import { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

function PointCloud({
  positions,
  colors,
}: {
  positions: Float32Array;
  colors: Float32Array;
}) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, [positions, colors]);

  return (
    <points geometry={geom}>
      <pointsMaterial
        size={1.5}
        vertexColors
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

export default function PointCloudViewer({
  originalImage,
  depthImage,
}: {
  originalImage: string;
  depthImage: string;
}) {
  const [pointData, setPointData] = useState<{
    positions: Float32Array;
    colors: Float32Array;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const generatePointCloud = async () => {
      setLoading(true);
      try {
        const img1 = new Image();
        const img2 = new Image();
        img1.src = `data:image/png;base64,${originalImage}`;
        img2.src = `data:image/png;base64,${depthImage}`;
        await Promise.all([img1.decode(), img2.decode()]);

        const w = Math.min(img1.width, 512);
        const h = Math.min(img1.height, 384);
        const step = 2;

        const c1 = document.createElement('canvas');
        c1.width = w;
        c1.height = h;
        const ctx1 = c1.getContext('2d')!;
        ctx1.drawImage(img1, 0, 0, w, h);
        const data1 = ctx1.getImageData(0, 0, w, h).data;

        const c2 = document.createElement('canvas');
        c2.width = w;
        c2.height = h;
        const ctx2 = c2.getContext('2d')!;
        ctx2.drawImage(img2, 0, 0, w, h);
        const data2 = ctx2.getImageData(0, 0, w, h).data;

        const points: number[] = [];
        const colors: number[] = [];
        const maxDepth = 200;

        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const idx = (y * w + x) * 4;
            const r = data2[idx];
            const g = data2[idx + 1];
            const b = data2[idx + 2];
            const gray = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
            const depth = (1 - gray) * maxDepth;

            const px = (x - w / 2) * 0.5;
            const py = -(y - h / 2) * 0.5;
            const pz = -depth;

            points.push(px, py, pz);
            colors.push(
              data1[idx] / 255,
              data1[idx + 1] / 255,
              data1[idx + 2] / 255
            );
          }
        }

        setPointData({
          positions: new Float32Array(points),
          colors: new Float32Array(colors),
        });
      } catch (e) {
        console.error('Point cloud generation error:', e);
      } finally {
        setLoading(false);
      }
    };

    generatePointCloud();
  }, [originalImage, depthImage]);

  return (
    <div className="w-full h-full relative bg-black rounded-lg overflow-hidden">
      <canvas ref={canvasRef} className="hidden" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-500 text-sm">
          正在生成 3D 点云...
        </div>
      )}
      {pointData && (
        <Canvas camera={{ position: [0, 0, 300], fov: 50 }}>
          <ambientLight intensity={0.5 } />
          <pointLight position={[100, 100, 100]} />
          <PointCloud positions={pointData.positions} colors={pointData.colors} />
          <OrbitControls
            enableDamping
            dampingFactor={0.1}
            rotateSpeed={0.8}
            zoomSpeed={1.2}
          />
          <gridHelper args={[400, 20, '#222', '#1a1a24']} position={[0, -100, 0]} />
        </Canvas>
      )}
      {!loading && !pointData && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-600 text-sm">
          点云生成失败
        </div>
      )}
      {pointData && (
        <div className="absolute bottom-2 left-2 text-xs text-gray-500 font-mono bg-bg-primary/80 px-2 py-1 rounded">
          鼠标拖拽旋转 · 滚轮缩放 · 右键平移
        </div>
      )}
    </div>
  );
}
