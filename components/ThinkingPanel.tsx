'use client';

import { motion } from 'framer-motion';

export interface ThinkingStep {
  step: number;
  observation?: string;
  thinking: string;
  action?: string;
  timestamp: number;
  model?: string;
}

export default function ThinkingPanel({
  steps,
  isStreaming,
  title = 'AI 思维链',
}: {
  steps: ThinkingStep[];
  isStreaming?: boolean;
  title?: string;
}) {
  return (
    <div className="panel flex flex-col h-full">
      <div className="panel-header">
        <span className="w-2 h-2 rounded-full bg-accent-purple animate-pulse" />
        {title}
        {isStreaming && (
          <span className="text-xs text-accent-purple animate-pulse ml-auto">分析中...</span>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {steps.length === 0 && (
          <div className="text-gray-600 text-sm text-center py-8">
            等待 AI 开始分析...
          </div>
        )}
        {steps.map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="step-card"
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="step-number bg-accent-purple/20 text-accent-purple">
                {s.step}
              </span>
              {s.model && (
                <span className="badge bg-accent-purple/10 text-accent-purple">
                  {s.model}
                </span>
              )}
              <span className="text-xs text-gray-600 ml-auto font-mono">
                {new Date(s.timestamp).toLocaleTimeString()}
              </span>
            </div>
            {s.observation && (
              <div className="mb-2">
                <span className="text-xs text-accent-cyan font-medium">📋 观察到</span>
                <p className="text-sm text-gray-300 mt-1 leading-relaxed">{s.observation}</p>
              </div>
            )}
            <div className="mb-2">
              <span className="text-xs text-accent-amber font-medium">🧠 思考</span>
              <p className="text-sm text-gray-300 mt-1 leading-relaxed whitespace-pre-wrap">
                {s.thinking}
              </p>
            </div>
            {s.action && (
              <div>
                <span className="text-xs text-accent-green font-medium">⚡ 决策</span>
                <p className="text-sm text-gray-300 mt-1 font-mono bg-bg-primary rounded p-2 border border-border">
                  {s.action}
                </p>
              </div>
            )}
          </motion.div>
        ))}
      </div>
    </div>
  );
}
