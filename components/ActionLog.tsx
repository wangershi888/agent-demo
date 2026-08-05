'use client';

import { motion } from 'framer-motion';

export interface ActionEntry {
  step: number;
  tool: string;
  input: string;
  output: string;
  duration: number;
  success: boolean;
}

export default function ActionLog({
  logs,
  isStreaming,
  title = '动作执行日志',
}: {
  logs: ActionEntry[];
  isStreaming?: boolean;
  title?: string;
}) {
  return (
    <div className="panel flex flex-col h-full">
      <div className="panel-header">
        <span className="w-2 h-2 rounded-full bg-accent-green" />
        {title}
        {isStreaming && (
          <span className="text-xs text-accent-green animate-pulse ml-auto">执行中...</span>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-2">
        {logs.length === 0 && (
          <div className="text-gray-600 text-center py-8">等待动作执行...</div>
        )}
        {logs.map((log, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            className={`rounded p-2 border ${
              log.success
                ? 'border-accent-green/30 bg-accent-green/5'
                : 'border-accent-red/30 bg-accent-red/5'
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-gray-500">#{log.step}</span>
              <span className="text-accent-blue font-bold">{log.tool}</span>
              <span className="text-gray-600 ml-auto">{log.duration}ms</span>
              {log.success ? (
                <span className="text-accent-green">✓</span>
              ) : (
                <span className="text-accent-red">✗</span>
              )}
            </div>
            <div className="text-gray-400 pl-4">
              <span className="text-gray-600">input: </span>
              {log.input}
            </div>
            <div className="text-gray-400 pl-4">
              <span className="text-gray-600">output: </span>
              {log.output}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
