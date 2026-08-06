'use client';

import { useState, useRef, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import ThinkingPanel, { type ThinkingStep } from './ThinkingPanel';
import type { VLAPlan, VLAActionStep } from '@/lib/agents/vlaAgent';

const RobotArmScene = dynamic(() => import('./RobotArmScene'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
      加载 3D 渲染器...
    </div>
  ),
});

import type { SceneState } from './RobotArmScene';

const BLOCK_POSITIONS: Record<string, [number, number, number]> = {
  red: [-150, 20, 60],
  blue: [0, 20, 100],
  green: [150, 20, 60],
};

const PRESET_INSTRUCTIONS = [
  '把蓝色方块拿到右边',
  '把红色方块放到绿色方块上面',
  '把绿色方块和蓝色方块交换位置',
  '把所有方块堆叠在一起',
];

export default function VlaDemo() {
  const [instruction, setInstruction] = useState('');
  const [isPlanning, setIsPlanning] = useState(false);
  const [plan, setPlan] = useState<VLAPlan | null>(null);
  const [thinkingSteps, setThinkingSteps] = useState<ThinkingStep[]>([]);
  const [isExecuting, setIsExecuting] = useState(false);
  const [sceneImage, setSceneImage] = useState('');
  const sceneImageRef = useRef('');
  const [currentStep, setCurrentStep] = useState(0);
  const [blockPositions, setBlockPositions] = useState({ ...BLOCK_POSITIONS });

  const stateRef = useRef<SceneState>({
    armPos: [0, 200, 0],
    gripperOpen: true,
    heldBlock: null,
    blockPositions: { ...BLOCK_POSITIONS },
    currentStep: 0,
  });
  const abortRef = useRef(false);

  const updateState = (updater: (prev: SceneState) => SceneState) => {
    stateRef.current = updater(stateRef.current);
  };

  const handlePlan = async () => {
    if (!instruction.trim()) return;
    setIsPlanning(true);
    setPlan(null);
    setThinkingSteps([]);

    await new Promise((r) => setTimeout(r, 200));
    (window as any).__captureVlaScene?.();
    await new Promise((r) => setTimeout(r, 500));

    setThinkingSteps([
      {
        step: 1,
        thinking: '已截取 3D 场景截图，正在发送给 Qwen3.8-Max 进行场景理解...',
        timestamp: Date.now(),
        model: 'qwen3.8-max',
      },
    ]);

    try {
      const imageBase64 = sceneImageRef.current || '';
      const res = await fetch('/api/vla/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction, sceneImage: imageBase64 }),
      });
      const data = await res.json();

      if (data.error) throw new Error(data.error);

      setPlan(data);
      setThinkingSteps((prev) => [
        ...prev,
        {
          step: 2,
          observation: data.understanding,
          thinking: `VLM 场景理解完成。目标物体: ${data.targetObject}，正在调用 Qwen3.7-Plus 生成动作规划...`,
          timestamp: Date.now(),
          model: 'qwen3.8-max',
        },
        {
          step: 3,
          observation: `识别到 ${data.steps.length} 个动作步骤`,
          thinking: `动作规划完成: ${data.steps.map((s: VLAActionStep) => s.description).join(' → ')}`,
          action: `共 ${data.steps.length} 步`,
          timestamp: Date.now(),
          model: 'qwen3.7-plus',
        },
      ]);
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
      setIsPlanning(false);
    }
  };

  const handleExecute = async () => {
    if (!plan || plan.steps.length === 0) return;
    setIsExecuting(true);
    abortRef.current = false;

    for (let i = 0; i < plan.steps.length; i++) {
      if (abortRef.current) break;
      const step = plan.steps[i];
      setCurrentStep(i + 1);

      updateState((prev) => ({
        ...prev,
        armPos: step.targetPos,
        gripperOpen: step.gripper === 'open',
        currentStep: i + 1,
      }));

      await new Promise((r) => setTimeout(r, step.duration || 1500));

      if (step.gripper === 'close') {
        const nearest = findNearestBlock(step.targetPos, stateRef.current.blockPositions);
        if (nearest) {
          updateState((prev) => ({ ...prev, heldBlock: nearest }));
        }
      } else {
        if (stateRef.current.heldBlock) {
          const armP = stateRef.current.armPos;
          const newBlockPos = { ...stateRef.current.blockPositions };
          newBlockPos[stateRef.current.heldBlock] = [armP[0], 20, armP[2]];
          setBlockPositions(newBlockPos);
          updateState((prev) => ({
            ...prev,
            blockPositions: newBlockPos,
            heldBlock: null,
          }));
        }
      }

      setThinkingSteps((prev) => [
        ...prev,
        {
          step: prev.length + 1,
          observation: `Step ${step.step}: ${step.description}`,
          thinking: `目标位置: [${step.targetPos.map((v) => v.toFixed(0)).join(', ')}], 夹爪: ${step.gripper === 'close' ? '闭合' : '张开'}`,
          action: `${step.gripper === 'close' ? '🤏 闭合夹爪抓取' : '✋ 张开夹爪释放'}`,
          timestamp: Date.now(),
          model: 'execution',
        },
      ]);
    }

    setIsExecuting(false);
    setCurrentStep(0);
    updateState((prev) => ({ ...prev, currentStep: 0 }));
  };

  const findNearestBlock = (
    pos: [number, number, number],
    blocks: Record<string, [number, number, number]>
  ): string | null => {
    let nearest: string | null = null;
    let minDist = Infinity;
    for (const [name, bpos] of Object.entries(blocks)) {
      const dist = Math.sqrt((pos[0] - bpos[0]) ** 2 + (pos[2] - bpos[2]) ** 2);
      if (dist < 60 && dist < minDist) {
        minDist = dist;
        nearest = name;
      }
    }
    return nearest;
  };

  const handleStop = () => {
    abortRef.current = true;
    setIsExecuting(false);
  };

  const handleReset = () => {
    updateState(() => ({
      armPos: [0, 200, 0],
      gripperOpen: true,
      heldBlock: null,
      blockPositions: { ...BLOCK_POSITIONS },
      currentStep: 0,
    }));
    setBlockPositions({ ...BLOCK_POSITIONS });
    setPlan(null);
    setThinkingSteps([]);
    setCurrentStep(0);
  };

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex items-center gap-2 text-sm text-gray-400 mb-3">
          <span className="badge bg-accent-green/10 text-accent-green">Demo 4</span>
          <span>VLA Lab — 自然语言指令 → 3D 场景理解 → 机械臂连续动作规划</span>
        </div>
        <div className="flex gap-2 flex-wrap mb-3">
          {PRESET_INSTRUCTIONS.map((inst) => (
            <button
              key={inst}
              onClick={() => setInstruction(inst)}
              className="btn-secondary text-xs"
              disabled={isPlanning || isExecuting}
            >
              {inst}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="输入指令，例如：把红色方块放到蓝色方块上面"
            className="input flex-1"
            disabled={isPlanning || isExecuting}
          />
          <button
            onClick={handlePlan}
            disabled={!instruction.trim() || isPlanning || isExecuting}
            className="btn-primary"
          >
            {isPlanning ? '规划中...' : 'AI 规划'}
          </button>
          {plan && (
            <>
              <button
                onClick={handleExecute}
                disabled={isExecuting}
                className="btn bg-accent-green text-white hover:bg-green-600"
              >
                {isExecuting ? '执行中...' : '执行动作'}
              </button>
              <button onClick={handleStop} disabled={!isExecuting} className="btn bg-accent-red text-white">
                停止
              </button>
              <button onClick={handleReset} className="btn-secondary">
                重置
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 h-[calc(100vh-200px)] min-h-[500px]">
        <div className="panel flex flex-col flex-1 min-h-[300px]">
          <div className="panel-header">
            <span className="w-2 h-2 rounded-full bg-accent-green" />
            3D 机械臂仿真环境
            <span className="text-xs text-gray-500 ml-auto">鼠标拖拽旋转 · 滚轮缩放</span>
          </div>
          <div className="flex-1 bg-black">
            <RobotArmScene stateRef={stateRef} onScreenshot={(s) => { setSceneImage(s); sceneImageRef.current = s; }} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 max-h-[250px] min-h-[150px]">
          {plan ? (
            <div className="panel flex flex-col overflow-hidden">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-green" />
                VLA 动作规划
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <div className="text-sm text-gray-400 truncate mb-3">{plan.understanding}</div>
                <div className="space-y-2">
                  {plan.steps.map((s, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      className={`rounded p-2 border text-sm ${
                        currentStep === i + 1
                          ? 'border-accent-green bg-accent-green/10'
                          : currentStep > i + 1
                          ? 'border-accent-green/30 bg-accent-green/5 opacity-60'
                          : 'border-border bg-bg-secondary'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="step-number bg-accent-green/20 text-accent-green text-xs">
                          {s.step}
                        </span>
                        <span className="text-gray-300">{s.description}</span>
                        <span className="ml-auto badge bg-bg-primary text-gray-400">
                          {s.gripper === 'close' ? '🤏 抓取' : '✋ 松开'}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 mt-1 font-mono pl-8">
                        pos: [{s.targetPos.map((v) => v.toFixed(0)).join(', ')}]
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="panel flex flex-col">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-green" />
                VLA 动作规划
              </div>
              <div className="flex-1 flex items-center justify-center text-gray-600 text-sm">
                输入指令并点击"AI 规划"后显示动作计划
              </div>
            </div>
          )}

          <ThinkingPanel
            steps={thinkingSteps}
            isStreaming={isPlanning || isExecuting}
            title="AI 分析与执行过程"
          />
        </div>

        {plan && (
          <div className="panel p-3 shrink-0">
            <div className="text-xs text-gray-500 mb-2">与 Computer Use 对比</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-bg-secondary rounded p-2 border border-border">
                <div className="text-accent-blue font-medium mb-1">Computer Use</div>
                <div className="text-gray-400">离散: click(x,y)</div>
                <div className="text-gray-400">2D 屏幕坐标</div>
                <div className="text-gray-400">有限动作空间</div>
              </div>
              <div className="bg-bg-secondary rounded p-2 border border-accent-green/30">
                <div className="text-accent-green font-medium mb-1">VLA</div>
                <div className="text-gray-400">连续: joints[7]</div>
                <div className="text-gray-400">3D 空间坐标</div>
                <div className="text-gray-400">无限动作空间</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
