'use client';

import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ThinkingPanel, { type ThinkingStep } from './ThinkingPanel';
import ActionLog, { type ActionEntry } from './ActionLog';

interface SSEStep {
  step: number;
  screenshot: string;
  observation: string;
  thinking: string;
  action: { tool: string; params: any };
  actionResult: string;
  isComplete: boolean;
  model: string;
}

const PRESET_TASKS = [
  {
    label: 'GitHub 搜索项目',
    task: '在 GitHub 搜索 "AI agent framework"，找到 star 最多的项目，查看它的 README 并总结这个项目用了什么技术栈',
    url: 'https://github.com',
  },
  {
    label: '搜索技术新闻',
    task: '在 Hacker News 上找到当前首页排名第一的文章，告诉我它的标题和链接',
    url: 'https://news.ycombinator.com',
  },
  {
    label: '查询 Wikipedia',
    task: '在 Wikipedia 搜索 "Artificial Intelligence"，找到关于 "History" 的部分，总结 AI 发展的三个重要里程碑',
    url: 'https://en.wikipedia.org',
  },
];

export default function ComputerUseDemo() {
  const [task, setTask] = useState('');
  const [url, setUrl] = useState('https://github.com');
  const [isRunning, setIsRunning] = useState(false);
  const [screenshot, setScreenshot] = useState('');
  const [thinkingSteps, setThinkingSteps] = useState<ThinkingStep[]>([]);
  const [actionLogs, setActionLogs] = useState<ActionEntry[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const handleStart = useCallback(async () => {
    if (!task.trim()) return;
    setIsRunning(true);
    setThinkingSteps([]);
    setActionLogs([]);
    setScreenshot('');
    setCurrentStep(0);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch('/api/computer-use/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task, url }),
        signal: abort.signal,
      });

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = JSON.parse(line.slice(6));
          if (data.type === 'step' || data.type === 'done') {
            const s = data.step as SSEStep;
            setCurrentStep(s.step);
            if (s.screenshot) setScreenshot(s.screenshot);
            setThinkingSteps((prev) => [
              ...prev,
              {
                step: s.step,
                observation: s.observation,
                thinking: s.thinking,
                action: `${s.action.tool}(${JSON.stringify(s.action.params)})`,
                timestamp: Date.now(),
                model: s.model,
              },
            ]);
            setActionLogs((prev) => [
              ...prev,
              {
                step: s.step,
                tool: s.action.tool,
                input: JSON.stringify(s.action.params),
                output: s.actionResult,
                duration: 0,
                success: !s.actionResult.includes('错误'),
              },
            ]);
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setThinkingSteps((prev) => [
          ...prev,
          {
            step: prev.length + 1,
            thinking: `错误: ${(e as Error).message}`,
            timestamp: Date.now(),
          },
        ]);
      }
    } finally {
      setIsRunning(false);
    }
  }, [task, url]);

  const handleStop = () => {
    abortRef.current?.abort();
    setIsRunning(false);
  };

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span className="badge bg-accent-blue/10 text-accent-blue">Demo 1</span>
            <span>Computer Use — AI 自主操控真实浏览器完成任务</span>
          </div>
          <div className="flex gap-2 flex-wrap">
            {PRESET_TASKS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => {
                  setTask(preset.task);
                  setUrl(preset.url);
                }}
                className="btn-secondary text-xs"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="起始 URL"
              className="input w-64 font-mono text-xs"
            />
            <input
              type="text"
              value={task}
              onChange={(e) => setTask(e.target.value)}
              placeholder="输入任务，例如：在 GitHub 搜索 AI agent 项目并总结技术栈"
              className="input flex-1"
            />
            {isRunning ? (
              <button onClick={handleStop} className="btn bg-accent-red text-white hover:bg-red-600">
                停止
              </button>
            ) : (
              <button onClick={handleStart} disabled={!task.trim()} className="btn-primary">
                开始执行
              </button>
            )}
          </div>
          {isRunning && (
            <div className="text-xs text-accent-blue">
              正在执行第 {currentStep} 步... (最多 25 步)
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4 h-[calc(100vh-280px)] min-h-[500px]">
        <div className="col-span-5 panel flex flex-col">
          <div className="panel-header">
            <span className="w-2 h-2 rounded-full bg-accent-cyan" />
            实时浏览器画面
            {currentStep > 0 && (
              <span className="text-xs text-gray-500 ml-auto">Step {currentStep}</span>
            )}
          </div>
          <div className="flex-1 bg-black flex items-center justify-center overflow-hidden">
            {screenshot ? (
              <motion.img
                key={screenshot.substring(0, 50)}
                initial={{ opacity: 0.5 }}
                animate={{ opacity: 1 }}
                src={`data:image/png;base64,${screenshot}`}
                alt="browser screenshot"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-gray-600 text-sm text-center px-4">
                {isRunning ? '正在截取浏览器画面...' : '点击"开始执行"启动 AI 浏览器操作'}
              </div>
            )}
          </div>
        </div>

        <div className="col-span-4">
          <ThinkingPanel steps={thinkingSteps} isStreaming={isRunning} />
        </div>

        <div className="col-span-3">
          <ActionLog logs={actionLogs} isStreaming={isRunning} />
        </div>
      </div>
    </div>
  );
}
