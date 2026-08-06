'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ThinkingPanel, { type ThinkingStep } from './ThinkingPanel';

interface Reflection {
  id: string;
  taskType: string;
  failureReason: string;
  lesson: string;
  timestamp: number;
}

interface Skill {
  id: string;
  name: string;
  description: string;
  steps: string;
  toolSequence: string[];
  successCount: number;
  createdAt: number;
}

interface TaskRecord {
  task: string;
  steps: number;
  success: boolean;
  toolCalls: string[];
  timestamp: number;
}

interface EvolutionState {
  reflections: Reflection[];
  skills: Skill[];
  promptVersion: number;
  taskHistory: TaskRecord[];
}

interface EvolutionStep {
  step: number;
  type: 'action' | 'reflection' | 'skill' | 'prompt_evolution' | 'done';
  thinking?: string;
  action?: string;
  result?: string;
  reflection?: Reflection;
  skill?: Skill;
  newPrompt?: string;
  performance?: { steps: number; success: boolean; efficiencyGain?: number };
}

const PRESET_TASKS = [
  '搜索 GitHub 上 star 最多的 3 个 AI Agent 框架，对比它们的功能特点',
  '搜索 GitHub 上 star 最多的 3 个 Web 前端框架，对比它们的功能特点',
  '搜索 GitHub 上 star 最多的 3 个开源数据库项目，对比它们的性能',
  '搜索 GitHub 上 star 最多的 3 个 LLM 推理框架，对比它们的性能',
];

export default function SelfEvolvingDemo() {
  const [task, setTask] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [thinkingSteps, setThinkingSteps] = useState<ThinkingStep[]>([]);
  const [evolutionState, setEvolutionState] = useState<EvolutionState>({
    reflections: [],
    skills: [],
    promptVersion: 1,
    taskHistory: [],
  });
  const [currentPerformance, setCurrentPerformance] = useState<{ steps: number; success: boolean; efficiencyGain?: number } | null>(null);
  const [evolutionEvents, setEvolutionEvents] = useState<{ type: string; content: string }[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/self-evolving/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'state' }),
      });
      const data = await res.json();
      if (data.reflections) {
        setEvolutionState(data);
      }
    } catch {}
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const handleRun = useCallback(async () => {
    if (!task.trim()) return;
    setIsRunning(true);
    setThinkingSteps([]);
    setEvolutionEvents([]);
    setCurrentPerformance(null);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch('/api/self-evolving/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task }),
        signal: abort.signal,
      });

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let stepCount = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data: any = JSON.parse(line.slice(6));

          if (data.type === 'start') continue;

          if (data.type === 'action') {
            stepCount = data.step;
            if (data.thinking) {
              setThinkingSteps((prev) => [
                ...prev,
                {
                  step: data.step,
                  thinking: data.thinking,
                  action: data.action,
                  timestamp: Date.now(),
                  model: 'qwen3.7-plus',
                },
              ]);
            }
            if (data.result) {
              setThinkingSteps((prev) => [
                ...prev,
                {
                  step: data.step,
                  thinking: '',
                  observation: data.result,
                  timestamp: Date.now(),
                  model: 'tool',
                },
              ]);
            }
          } else if (data.type === 'reflection' && data.reflection) {
            setEvolutionEvents((prev) => [
              ...prev,
              { type: 'reflection', content: `🧠 反思: ${data.reflection!.lesson}` },
            ]);
          } else if (data.type === 'skill' && data.skill) {
            setEvolutionEvents((prev) => [
              ...prev,
              { type: 'skill', content: `📚 新技能: ${data.skill!.name} — ${data.skill!.description}` },
            ]);
          } else if (data.type === 'prompt_evolution' && data.newPrompt) {
            setEvolutionEvents((prev) => [
              ...prev,
              { type: 'prompt', content: `⚡ Prompt 进化至 v${(evolutionState.promptVersion || 1) + 1}` },
            ]);
          } else if (data.type === 'done' && data.performance) {
            setCurrentPerformance(data.performance);
          } else if (data.type === 'complete' && data.state) {
            setEvolutionState(data.state);
          } else if (data.type === 'error') {
            setEvolutionEvents((prev) => [
              ...prev,
              { type: 'error', content: `错误: ${data.error || data.message}` },
            ]);
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setEvolutionEvents((prev) => [
          ...prev,
          { type: 'error', content: `错误: ${(e as Error).message}` },
        ]);
      }
    } finally {
      setIsRunning(false);
      fetchState();
    }
  }, [task, evolutionState.promptVersion, fetchState]);

  const handleReset = useCallback(async () => {
    await fetch('/api/self-evolving/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    });
    setEvolutionState({ reflections: [], skills: [], promptVersion: 1, taskHistory: [] });
    setThinkingSteps([]);
    setEvolutionEvents([]);
    setCurrentPerformance(null);
  }, []);

  const handleStop = () => {
    abortRef.current?.abort();
    setIsRunning(false);
  };

  const avgSteps = evolutionState.taskHistory.length > 0
    ? Math.round(evolutionState.taskHistory.reduce((sum, h) => sum + h.steps, 0) / evolutionState.taskHistory.length)
    : 0;

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span className="badge bg-accent-green/10 text-accent-green">Demo 6</span>
            <span>Self-Evolving Agent — 从经验中学习，积累技能库，自动优化 prompt</span>
          </div>
          <div className="flex gap-2 flex-wrap">
            {PRESET_TASKS.map((preset, i) => (
              <button
                key={i}
                onClick={() => setTask(preset)}
                className="btn-secondary text-xs"
                disabled={isRunning}
              >
                任务 {i + 1}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={task}
              onChange={(e) => setTask(e.target.value)}
              placeholder="输入任务，多次执行类似任务可观察 Agent 进化..."
              className="input flex-1"
              disabled={isRunning}
            />
            {isRunning ? (
              <button onClick={handleStop} className="btn bg-accent-red text-white hover:bg-red-600">
                停止
              </button>
            ) : (
              <button onClick={handleRun} disabled={!task.trim()} className="btn-primary">
                执行任务
              </button>
            )}
            <button onClick={handleReset} className="btn-secondary" disabled={isRunning}>
              重置进化
            </button>
          </div>
          <div className="flex gap-4 text-xs">
            <span className="text-gray-500">Prompt 版本: <span className="text-accent-green font-mono">v{evolutionState.promptVersion}</span></span>
            <span className="text-gray-500">技能库: <span className="text-accent-blue font-mono">{evolutionState.skills.length}</span> 个</span>
            <span className="text-gray-500">反思记忆: <span className="text-accent-purple font-mono">{evolutionState.reflections.length}</span> 条</span>
            <span className="text-gray-500">完成任务: <span className="text-accent-amber font-mono">{evolutionState.taskHistory.length}</span> 次</span>
            {avgSteps > 0 && (
              <span className="text-gray-500">平均步数: <span className="text-accent-cyan font-mono">{avgSteps}</span></span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 h-[calc(100vh-320px)] min-h-[500px]">
        <div className="grid grid-cols-12 gap-4 flex-1 min-h-[300px]">
          <div className="col-span-8 panel flex flex-col overflow-hidden">
            <div className="panel-header">
              <span className="w-2 h-2 rounded-full bg-accent-green" />
              执行过程
              {currentPerformance && (
                <span className="text-xs ml-auto">
                  {currentPerformance.success ? '✅' : '❌'} {currentPerformance.steps} 步
                  {currentPerformance.efficiencyGain !== undefined && currentPerformance.efficiencyGain > 0 && (
                    <span className="text-accent-green ml-1">⚡ 效率提升 {currentPerformance.efficiencyGain}%</span>
                  )}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {thinkingSteps.length === 0 ? (
                <div className="h-full flex items-center justify-center text-gray-600 text-sm">
                  {isRunning ? 'Agent 正在执行...' : '输入任务并执行，观察 Agent 如何从经验中进化'}
                </div>
              ) : (
                thinkingSteps.map((s, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="step-card"
                  >
                    {s.thinking && (
                      <div className="text-xs text-accent-amber font-medium mb-1">Step {s.step} 💭</div>
                    )}
                    {s.thinking && (
                      <p className="text-sm text-gray-300 leading-relaxed">{s.thinking}</p>
                    )}
                    {s.action && (
                      <div className="mt-1 text-xs font-mono text-accent-green">⚡ {s.action}</div>
                    )}
                    {s.observation && (
                      <p className="text-xs text-gray-500 mt-1 leading-relaxed">{s.observation}</p>
                    )}
                  </motion.div>
                ))
              )}
            </div>
          </div>

          <div className="col-span-4 flex flex-col gap-4">
            <div className="panel flex flex-col flex-1 overflow-hidden">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-blue" />
                📚 技能库
                <span className="text-xs text-gray-500 ml-auto">{evolutionState.skills.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {evolutionState.skills.length === 0 ? (
                  <div className="text-xs text-gray-600 text-center mt-4">
                    完成任务后自动提取技能
                  </div>
                ) : (
                  evolutionState.skills.map((skill) => (
                    <div key={skill.id} className="step-card">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-accent-blue">{skill.name}</span>
                        <span className="badge bg-accent-green/10 text-accent-green text-xs ml-auto">
                          ×{skill.successCount}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{skill.description}</p>
                      <div className="text-xs text-gray-700 mt-1 font-mono">
                        {skill.toolSequence.join(' → ')}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="panel flex flex-col flex-1 overflow-hidden">
              <div className="panel-header">
                <span className="w-2 h-2 rounded-full bg-accent-purple" />
                🧠 反思记忆
                <span className="text-xs text-gray-500 ml-auto">{evolutionState.reflections.length}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {evolutionState.reflections.length === 0 ? (
                  <div className="text-xs text-gray-600 text-center mt-4">
                    执行中的教训将存入此处
                  </div>
                ) : (
                  evolutionState.reflections.slice().reverse().map((r) => (
                    <div key={r.id} className="step-card border-accent-purple/20">
                      <p className="text-xs text-gray-400">{r.failureReason}</p>
                      <p className="text-xs text-accent-purple mt-1">💡 {r.lesson}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 max-h-[250px] min-h-[150px]">
          <div className="panel flex flex-col overflow-hidden">
            <div className="panel-header">
              <span className="w-2 h-2 rounded-full bg-accent-amber" />
              📈 进化曲线
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {evolutionState.taskHistory.length === 0 ? (
                <div className="text-xs text-gray-600 text-center mt-4">
                  多次执行任务后显示进化趋势
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-end gap-2 h-32">
                    {evolutionState.taskHistory.map((h, i) => {
                      const maxSteps = Math.max(...evolutionState.taskHistory.map(t => t.steps));
                      const heightPct = maxSteps > 0 ? (h.steps / maxSteps) * 100 : 0;
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <span className="text-xs font-mono text-gray-400">{h.steps}</span>
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t ${h.success ? 'bg-accent-green/60' : 'bg-accent-red/60'}`}
                            style={{ minHeight: '8px' }}
                          />
                          <span className="text-xs text-gray-600">#{i + 1}</span>
                        </div>
                      );
                    })}
                  </div>
                  {evolutionState.taskHistory.length >= 2 && (
                    <div className="text-xs text-center text-accent-green">
                      {evolutionState.taskHistory[0].steps} 步 → {evolutionState.taskHistory[evolutionState.taskHistory.length - 1].steps} 步
                      {avgSteps > 0 && evolutionState.taskHistory[evolutionState.taskHistory.length - 1].steps < evolutionState.taskHistory[0].steps && (
                        <span className="ml-2">⚡ 进化中</span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <ThinkingPanel
            steps={evolutionEvents.map((e, i) => ({
              step: i + 1,
              thinking: e.content,
              timestamp: Date.now(),
              model: e.type,
            }))}
            isStreaming={isRunning}
            title="进化事件日志"
          />
        </div>
      </div>
    </div>
  );
}
