'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ThinkingPanel, { type ThinkingStep } from './ThinkingPanel';

type SceneId = 'ball-bounce' | 'block-tower' | 'pendulum';

const SCENES: { id: SceneId; label: string; desc: string }[] = [
  { id: 'ball-bounce', label: '球体弹跳', desc: '重力 + 碰撞 + 能量衰减' },
  { id: 'block-tower', label: '积木倒塌', desc: '堆叠稳定性 + 连锁反应' },
  { id: 'pendulum', label: '钟摆运动', desc: '周期性运动 + 阻尼' },
];

interface PredictionResult {
  vlmAnalysis: string;
  physicsParams: { gravity: number; restitution: number; friction: number };
  predictionDescription: string;
  confidencePerFrame: number[];
  reasoning: string;
}

export default function WorldModelDemo() {
  const [scene, setScene] = useState<SceneId>('ball-bounce');
  const [isRunning, setIsRunning] = useState(false);
  const [capturedFrames, setCapturedFrames] = useState<string[]>([]);
  const [realFrames, setRealFrames] = useState<string[]>([]);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [isPredicting, setIsPredicting] = useState(false);
  const [thinkingSteps, setThinkingSteps] = useState<ThinkingStep[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matterRef = useRef<any>(null);

  const cleanupMatter = useCallback(() => {
    if (matterRef.current) {
      const { runner, render, engine, Matter: M } = matterRef.current;
      try {
        M?.Runner?.stop?.(runner);
        M?.Render?.stop?.(render);
        M?.Engine?.clear?.(engine);
      } catch {}
      matterRef.current = null;
    }
  }, []);

  const setupScene = useCallback((Matter: any, sceneId: SceneId) => {
    const engine = Matter.Engine.create();
    const canvas = canvasRef.current!;
    const render = Matter.Render.create({
      canvas,
      engine,
      options: {
        width: 480,
        height: 320,
        wireframes: false,
        background: '#0a0a0f',
      },
    });

    const walls = [
      Matter.Bodies.rectangle(240, 320, 480, 10, { isStatic: true, render: { fillStyle: '#2a2a38' } }),
      Matter.Bodies.rectangle(0, 160, 10, 320, { isStatic: true, render: { fillStyle: '#2a2a38' } }),
      Matter.Bodies.rectangle(480, 160, 10, 320, { isStatic: true, render: { fillStyle: '#2a2a38' } }),
    ];

    let bodies: any[] = [];
    if (sceneId === 'ball-bounce') {
      const ball = Matter.Bodies.circle(240, 50, 20, {
        restitution: 0.65,
        friction: 0.05,
        render: { fillStyle: '#e74c3c' },
      });
      bodies = [ball, ...walls];
      engine.gravity.y = 1;
    } else if (sceneId === 'block-tower') {
      const blocks: any[] = [];
      const colors = ['#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6'];
      for (let i = 0; i < 5; i++) {
        blocks.push(
          Matter.Bodies.rectangle(240, 280 - i * 40, 70, 35, {
            restitution: 0.2,
            friction: 0.5,
            render: { fillStyle: colors[i] },
          })
        );
      }
      const ball = Matter.Bodies.circle(60, 200, 15, {
        restitution: 0.5,
        friction: 0.1,
        render: { fillStyle: '#e67e22' },
      });
      Matter.Body.setVelocity(ball, { x: 8, y: 0 });
      bodies = [...blocks, ball, ...walls];
      engine.gravity.y = 1;
    } else {
      const ball = Matter.Bodies.circle(240, 50, 18, {
        restitution: 0.8,
        friction: 0.01,
        frictionAir: 0.005,
        render: { fillStyle: '#3498db' },
      });
      Matter.Body.setVelocity(ball, { x: 5, y: 0 });
      bodies = [ball, ...walls];
      engine.gravity.y = 0.3;
    }

    Matter.World.add(engine.world, bodies);
    Matter.Render.run(render);
    const runner = Matter.Runner.create();
    Matter.Runner.run(runner, engine);

    return { engine, render, runner, bodies };
  }, []);

  const handleRun = useCallback(async () => {
    cleanupMatter();
    setCapturedFrames([]);
    setRealFrames([]);
    setPrediction(null);
    setThinkingSteps([]);
    setIsRunning(true);

    const Matter = (await import('matter-js')).default;
    const { engine, render, runner } = setupScene(Matter, scene);

    matterRef.current = { engine, render, runner, Matter };

    const frames: string[] = [];
    let tickCount = 0;
    const captureInterval = 25;
    const maxFrames = 6;

    const captureFrame = () => {
      const canvas = canvasRef.current!;
      const dataUrl = canvas.toDataURL('image/png');
      return dataUrl.split(',')[1];
    };

    Matter.Events.on(engine, 'afterUpdate', () => {
      tickCount++;
      if (tickCount % captureInterval === 0 && frames.length < maxFrames) {
        const frame = captureFrame();
        frames.push(frame);
        setCapturedFrames((prev) => [...prev, frame]);

        if (frames.length === maxFrames) {
          Matter.Runner.stop(runner);
          Matter.Render.stop(render);
          setIsRunning(false);
          runPrediction(frames);
        }
      }
    });

    setTimeout(async () => {
      if (frames.length < maxFrames) {
        while (frames.length < maxFrames) {
          await new Promise((r) => setTimeout(r, 300));
          if (canvasRef.current) {
            const frame = captureFrame();
            frames.push(frame);
            setCapturedFrames((prev) => [...prev, frame]);
          }
        }
        Matter.Runner.stop(runner);
        Matter.Render.stop(render);
        setIsRunning(false);
        runPrediction(frames);
      }
    }, 8000);
  }, [scene, setupScene, cleanupMatter]);

  const runPrediction = async (frames: string[]) => {
    setIsPredicting(true);
    setThinkingSteps([
      {
        step: 1,
        thinking: `已捕获 ${frames.length} 帧物理模拟截图，正在发送给 Qwen3.8-Max 进行视觉分析...`,
        timestamp: Date.now(),
        model: 'qwen3.8-max',
      },
    ]);

    try {
      const res = await fetch('/api/world-model/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frames,
          scenario: SCENES.find((s) => s.id === scene)?.desc || '',
        }),
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error);

      setPrediction(data);
      setThinkingSteps((prev) => [
        ...prev,
        {
          step: 2,
          observation: data.vlmAnalysis,
          thinking: 'VLM 视觉分析完成，正在调用 Qwen3.7-Plus 推断物理参数...',
          timestamp: Date.now(),
          model: 'qwen3.8-max',
        },
        {
          step: 3,
          observation: `物理参数: gravity=${data.physicsParams.gravity}, restitution=${data.physicsParams.restitution}, friction=${data.physicsParams.friction}`,
          thinking: data.reasoning,
          action: data.predictionDescription,
          timestamp: Date.now(),
          model: 'qwen3.7-plus',
        },
      ]);

      const Matter = (await import('matter-js')).default;
      const { engine, render, runner } = setupScene(Matter, scene);
      matterRef.current = { engine, render, runner, Matter };
      engine.gravity.y = data.physicsParams.gravity;
      for (const body of Matter.Composite.allBodies(engine.world)) {
        if (!body.isStatic) {
          body.restitution = data.physicsParams.restitution;
          body.friction = data.physicsParams.friction;
        }
      }
      Matter.Render.run(render);
      Matter.Runner.run(runner, engine);

      setTimeout(() => {
        Matter.Runner.stop(runner);
        Matter.Render.stop(render);
      }, 3000);
    } catch (e) {
      setThinkingSteps((prev) => [
        ...prev,
        {
          step: prev.length + 1,
          thinking: `错误: ${(e as Error).message}`,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsPredicting(false);
    }
  };

  useEffect(() => {
    return () => cleanupMatter();
  }, [cleanupMatter]);

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex items-center gap-2 text-sm text-gray-400 mb-3">
          <span className="badge bg-accent-amber/10 text-accent-amber">Demo 3</span>
          <span>World Model — AI 观察物理模拟帧序列，理解物理规律并预测后续运动</span>
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          {SCENES.map((s) => (
            <button
              key={s.id}
              onClick={() => setScene(s.id)}
              disabled={isRunning || isPredicting}
              className={`btn text-sm ${
                scene === s.id
                  ? 'bg-accent-amber/20 text-accent-amber border border-accent-amber/40'
                  : 'btn-secondary'
              }`}
            >
              {s.label}
              <span className="text-xs text-gray-500 ml-1.5 hidden md:inline">{s.desc}</span>
            </button>
          ))}
          <button
            onClick={handleRun}
            disabled={isRunning || isPredicting}
            className="btn-primary text-sm ml-auto"
          >
            {isRunning ? '模拟运行中...' : isPredicting ? 'AI 分析中...' : '运行模拟 + AI 预测'}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 h-[calc(100vh-200px)] min-h-[500px]">
        <div className="flex flex-col gap-4 flex-1 min-h-[300px]">
          <div className="panel flex flex-col flex-1">
            <div className="panel-header">
              <span className="w-2 h-2 rounded-full bg-accent-green" />
              物理模拟 (Matter.js)
              {(isRunning || capturedFrames.length > 0) && (
                <span className="text-xs text-gray-500 ml-auto">
                  {isRunning ? '运行中...' : '已暂停'}
                </span>
              )}
            </div>
            <div className="flex-1 bg-black flex items-center justify-center overflow-hidden">
              <canvas
                ref={canvasRef}
                width={480}
                height={320}
                className="max-w-full max-h-full"
              />
            </div>
          </div>

          <div className="panel shrink-0">
            <div className="panel-header">
              <span className="w-2 h-2 rounded-full bg-accent-cyan" />
              已观测帧序列
              <span className="text-xs text-gray-500 ml-auto">
                {capturedFrames.length}/6 帧
              </span>
            </div>
            <div className="p-3 flex gap-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="flex-1 aspect-square bg-bg-secondary rounded border border-border overflow-hidden flex items-center justify-center"
                >
                  {capturedFrames[i] ? (
                    <img
                      src={`data:image/png;base64,${capturedFrames[i]}`}
                      alt={`frame ${i}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-gray-700">t{i + 1}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 max-h-[250px] min-h-[150px]">
          {prediction ? (
            <div className="panel flex flex-col overflow-hidden">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-amber" />
                AI 物理参数推断
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <div className="flex items-center gap-3 mb-3">
                  <span className="badge bg-accent-amber/10 text-accent-amber">参数</span>
                  <div className="flex gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">重力</span>
                      <span className="ml-1 font-mono text-accent-blue">
                        {prediction.physicsParams.gravity}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">弹性</span>
                      <span className="ml-1 font-mono text-accent-green">
                        {prediction.physicsParams.restitution}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">摩擦</span>
                      <span className="ml-1 font-mono text-accent-red">
                        {prediction.physicsParams.friction}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="mb-3">
                  <span className="text-xs text-accent-amber font-medium">🔮 预测描述</span>
                  <p className="text-sm text-gray-300 mt-1 leading-relaxed">
                    {prediction.predictionDescription}
                  </p>
                </div>
                <div className="mb-3">
                  <span className="text-xs text-accent-cyan font-medium">📊 逐帧置信度</span>
                  <div className="flex gap-2 mt-2">
                    {prediction.confidencePerFrame.map((conf, i) => (
                      <div key={i} className="flex-1">
                        <div className="text-xs text-gray-500 mb-1">t{i + 7}</div>
                        <div className="h-2 bg-bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${conf * 100}%`,
                              background: `hsl(${conf * 120}, 70%, 50%)`,
                            }}
                          />
                        </div>
                        <div className="text-xs text-gray-400 mt-1 font-mono">
                          {(conf * 100).toFixed(0)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <details>
                  <summary className="text-xs text-gray-500 cursor-pointer">
                    查看 AI 物理推理过程
                  </summary>
                  <p className="text-xs text-gray-400 mt-2 leading-relaxed whitespace-pre-wrap">
                    {prediction.reasoning}
                  </p>
                </details>
              </div>
            </div>
          ) : (
            <div className="panel flex flex-col">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-amber" />
                AI 物理参数推断
              </div>
              <div className="flex-1 flex items-center justify-center text-gray-600 text-sm">
                运行模拟后将显示 AI 预测结果
              </div>
            </div>
          )}

          <ThinkingPanel
            steps={thinkingSteps}
            isStreaming={isRunning || isPredicting}
            title="AI 分析过程"
          />
        </div>
      </div>
    </div>
  );
}
