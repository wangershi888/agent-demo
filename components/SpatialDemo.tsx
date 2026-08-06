'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import ThinkingPanel, { type ThinkingStep } from './ThinkingPanel';

const PointCloudViewer = dynamic(() => import('./PointCloudViewer'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
      加载 3D 渲染器...
    </div>
  ),
});

const SAMPLE_IMAGES = [
  { label: '室内场景', url: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=640' },
  { label: '街景', url: 'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=640' },
  { label: '自然风景', url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=640' },
];

function generateDepthMapFromGrid(
  grid: number[][],
  gridCols: number,
  gridRows: number,
  width: number,
  height: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imageData = ctx.createImageData(width, height);

  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const gx = (px / width) * (gridCols - 1);
      const gy = (py / height) * (gridRows - 1);
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const x1 = Math.min(x0 + 1, gridCols - 1);
      const y1 = Math.min(y0 + 1, gridRows - 1);
      const dx = gx - x0;
      const dy = gy - y0;

      const v00 = grid[y0][x0];
      const v01 = grid[y0][x1];
      const v10 = grid[y1][x0];
      const v11 = grid[y1][x1];

      const v0 = v00 * (1 - dx) + v01 * dx;
      const v1 = v10 * (1 - dx) + v11 * dx;
      const depth = v0 * (1 - dy) + v1 * dy;

      const normalized = 1 - depth / 9;
      const idx = (py * width + px) * 4;

      if (normalized > 0.66) {
        imageData.data[idx] = 255;
        imageData.data[idx + 1] = Math.round((1 - normalized) / 0.33 * 255);
        imageData.data[idx + 2] = 0;
      } else if (normalized > 0.33) {
        imageData.data[idx] = Math.round((normalized - 0.33) / 0.33 * 255);
        imageData.data[idx + 1] = 255;
        imageData.data[idx + 2] = 0;
      } else {
        imageData.data[idx] = 0;
        imageData.data[idx + 1] = Math.round(normalized / 0.33 * 255);
        imageData.data[idx + 2] = Math.round((0.33 - normalized) / 0.33 * 255);
      }
      imageData.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png').split(',')[1];
}

export default function SpatialDemo() {
  const [image, setImage] = useState('');
  const [imageDimensions, setImageDimensions] = useState({ w: 640, h: 480 });
  const [depthMap, setDepthMap] = useState('');
  const [gridData, setGridData] = useState<number[][] | null>(null);
  const [sceneDescription, setSceneDescription] = useState('');
  const [isEstimating, setIsEstimating] = useState(false);
  const [thinkingSteps, setThinkingSteps] = useState<ThinkingStep[]>([]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [spatialAnalysis, setSpatialAnalysis] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = useCallback(async (file: File) => {
    setError('');
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = (e.target?.result as string).split(',')[1];
      const img = new Image();
      img.onload = () => {
        const w = Math.min(img.width, 640);
        const h = Math.min(img.height, 480);
        setImageDimensions({ w, h });
      };
      img.src = `data:image/png;base64,${base64}`;
      setImage(base64);
      setDepthMap('');
      setGridData(null);
      setSceneDescription('');
      setThinkingSteps([]);
      setAnswer('');
      await runEstimation(base64);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleSampleImage = useCallback(async (url: string) => {
    setError('');
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = (e.target?.result as string).split(',')[1];
        const img = new Image();
        img.onload = () => {
          const w = Math.min(img.width, 640);
          const h = Math.min(img.height, 480);
          setImageDimensions({ w, h });
        };
        img.src = `data:image/png;base64,${base64}`;
        setImage(base64);
        setDepthMap('');
        setGridData(null);
        setSceneDescription('');
        setThinkingSteps([]);
        setAnswer('');
        await runEstimation(base64);
      };
      reader.readAsDataURL(blob);
    } catch {
      setError('无法加载示例图片，请上传本地图片');
    }
  }, []);

  const runEstimation = async (base64: string) => {
    setIsEstimating(true);
    setThinkingSteps([]);
    try {
      setThinkingSteps([
        {
          step: 1,
          thinking: '正在调用 Qwen3.8-Max 分析图片深度信息，将图片划分为 12×8 网格并评估每个区域的深度值...',
          timestamp: Date.now(),
          model: 'qwen3.8-max',
        },
      ]);

      const res = await fetch('/api/spatial/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64 }),
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error);

      setGridData(data.gridData);
      setSceneDescription(data.sceneDescription);

      const depthMapBase64 = generateDepthMapFromGrid(
        data.gridData,
        data.gridCols,
        data.gridRows,
        imageDimensions.w,
        imageDimensions.h
      );
      setDepthMap(depthMapBase64);

      setThinkingSteps((prev) => [
        ...prev,
        {
          step: 2,
          observation: `Qwen3.8 返回 ${data.gridRows}×${data.gridCols} 深度网格，已通过双线性插值生成深度热力图`,
          thinking: '正在基于深度网格数据生成 3D 点云...',
          timestamp: Date.now(),
          model: 'qwen3.8-max',
        },
        {
          step: 3,
          observation: data.sceneDescription,
          thinking: '场景深度分析完成。深度图和 3D 点云已生成，可以输入空间问题进行推理问答。',
          timestamp: Date.now(),
          model: 'qwen3.8-max',
        },
      ]);
    } catch (e) {
      setError((e as Error).message);
      setThinkingSteps((prev) => [
        ...prev,
        {
          step: prev.length + 1,
          thinking: `错误: ${(e as Error).message}`,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsEstimating(false);
    }
  };

  const handleAsk = async () => {
    if (!question.trim() || !image) return;
    setIsAsking(true);
    setAnswer('');
    try {
      const res = await fetch('/api/spatial/reasoning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image,
          question,
          sceneDescription,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setAnswer(data.answer);
      setSpatialAnalysis(data.spatialAnalysis);
    } catch (e) {
      setAnswer(`错误: ${(e as Error).message}`);
    } finally {
      setIsAsking(false);
    }
  };

  const PRESET_QUESTIONS = [
    '画面中哪个物体离镜头最近？',
    '描述一下前景和背景之间的距离关系',
    '画面中物体的空间分布是怎样的？',
    '如果我要从当前位置走向最远的物体，需要经过哪些物体？',
  ];

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex items-center gap-2 text-sm text-gray-400 mb-3">
          <span className="badge bg-accent-purple/10 text-accent-purple">Demo 2</span>
          <span>Spatial Intelligence — Qwen3.8 深度感知 + 3D 点云重建 + 空间推理</span>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
            }}
          />
          <button onClick={() => fileRef.current?.click()} className="btn-primary text-sm">
            上传图片
          </button>
          <span className="text-xs text-gray-600">或选择示例:</span>
          {SAMPLE_IMAGES.map((s) => (
            <button
              key={s.label}
              onClick={() => handleSampleImage(s.url)}
              className="btn-secondary text-xs"
              disabled={isEstimating}
            >
              {s.label}
            </button>
          ))}
        </div>
        {error && (
          <div className="mt-2 text-sm text-accent-red">{error}</div>
        )}
      </div>

      <div className="flex flex-col gap-4 h-[calc(100vh-200px)] min-h-[500px]">
        <div className="grid grid-cols-12 gap-4 flex-1 min-h-[300px]">
          <div className="col-span-4 space-y-4 flex flex-col">
            <div className="panel flex-1 flex flex-col">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-cyan" />
                原始 2D 图片
              </div>
              <div className="flex-1 bg-black flex items-center justify-center overflow-hidden">
                {image ? (
                  <img
                    src={`data:image/png;base64,${image}`}
                    alt="original"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-gray-600 text-sm text-center px-4">
                    上传或选择一张图片开始
                  </div>
                )}
              </div>
            </div>
            <div className="panel flex-1 flex flex-col">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-amber" />
                深度图 (VLM 网格插值)
                {depthMap && (
                  <span className="text-xs text-gray-500 ml-auto">近=红 远=蓝</span>
                )}
              </div>
              <div className="flex-1 bg-black flex items-center justify-center overflow-hidden">
                {depthMap ? (
                  <img
                    src={`data:image/png;base64,${depthMap}`}
                    alt="depth map"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-gray-600 text-sm text-center px-4">
                    {isEstimating ? 'Qwen3.8 分析深度中...' : '深度图将在此显示'}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="col-span-8 panel flex flex-col">
            <div className="panel-header">
              <span className="w-2 h-2 rounded-full bg-accent-green" />
              3D 点云 (可交互)
              {depthMap && (
                <span className="text-xs text-gray-500 ml-auto">
                  鼠标拖拽旋转 · 滚轮缩放
                </span>
              )}
            </div>
            <div className="flex-1">
              {depthMap && image ? (
                <PointCloudViewer originalImage={image} depthImage={depthMap} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-600 text-sm">
                  {isEstimating ? '正在生成 3D 点云...' : '完成深度估计后显示 3D 点云'}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 max-h-[250px] min-h-[150px]">
          <div className="panel flex flex-col overflow-hidden">
            <div className="panel-header">
              <span className="w-2 h-2 rounded-full bg-accent-blue" />
              空间推理问答
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {sceneDescription && (
                <div className="step-card">
                  <span className="text-xs text-accent-cyan font-medium">📋 场景描述</span>
                  <p className="text-sm text-gray-300 mt-1 leading-relaxed">
                    {sceneDescription}
                  </p>
                </div>
              )}
              {gridData && (
                <div className="step-card">
                  <span className="text-xs text-accent-amber font-medium">📊 深度网格数据</span>
                  <div className="mt-2 grid gap-0.5" style={{ gridTemplateColumns: `repeat(${gridData[0].length}, 1fr)` }}>
                    {gridData.flat().map((v, i) => (
                      <div
                        key={i}
                        className="text-center text-xs font-mono py-0.5 rounded"
                        style={{
                          backgroundColor: `hsl(${(1 - v / 9) * 240}, 70%, 30%)`,
                          color: `hsl(${(1 - v / 9) * 240}, 70%, 80%)`,
                        }}
                        title={`深度值: ${v}`}
                      >
                        {v}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {answer && (
                <div className="step-card border-accent-blue/30">
                  <span className="text-xs text-accent-blue font-medium">💡 回答</span>
                  <p className="text-sm text-gray-200 mt-1 leading-relaxed whitespace-pre-wrap">
                    {answer}
                  </p>
                </div>
              )}
              {spatialAnalysis && (
                <details className="step-card">
                  <summary className="text-xs text-gray-500 cursor-pointer">
                    查看 VLM 空间分析详情
                  </summary>
                  <p className="text-xs text-gray-400 mt-2 leading-relaxed whitespace-pre-wrap">
                    {spatialAnalysis}
                  </p>
                </details>
              )}
            </div>
            <div className="p-3 border-t border-border space-y-2 shrink-0">
              <div className="flex gap-1 flex-wrap">
                {PRESET_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => setQuestion(q)}
                    className="btn-secondary text-xs"
                    disabled={isAsking || !image}
                  >
                    {q.length > 15 ? q.substring(0, 15) + '...' : q}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
                  placeholder="输入空间问题..."
                  className="input flex-1 text-sm"
                  disabled={!image || isAsking}
                />
                <button
                  onClick={handleAsk}
                  disabled={!question.trim() || !image || isAsking}
                  className="btn-primary text-sm"
                >
                  {isAsking ? '分析中...' : '提问'}
                </button>
              </div>
            </div>
          </div>

          <ThinkingPanel
            steps={thinkingSteps}
            isStreaming={isEstimating}
            title="AI 分析过程"
          />
        </div>
      </div>
    </div>
  );
}
