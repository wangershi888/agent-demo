'use client';

import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ThinkingPanel, { type ThinkingStep } from './ThinkingPanel';

interface MusicAnalysis {
  style: string;
  mood: string;
  instruments: string[];
  tempo: string;
  enhancedPrompt: string;
  reasoning: string;
}

const PRESET_PROMPTS = [
  { label: '夏日民谣', prompt: '夏日清新民谣，木吉他与口琴伴奏，轻快节奏，适合旅行Vlog背景音乐' },
  { label: '古风', prompt: '古风歌曲，古筝与竹笛伴奏，水墨山水般的悠远意境，诉说江湖离别' },
  { label: '热血摇滚', prompt: '热血摇滚，电吉他失真音墙，密集鼓点，唱出青春的叛逆与自由' },
  { label: '深夜钢琴', prompt: '宁静的钢琴曲，适合深夜阅读的背景音乐，舒缓优美' },
  { label: '电子舞曲', prompt: '节奏感强的电子舞曲，合成器音效，充满能量，适合健身运动场景' },
  { label: '说唱', prompt: '节拍鲜明的嘻哈说唱，808低音鼓，充满街头活力，讲述城市生活故事' },
];

export default function MusicDemo() {
  const [prompt, setPrompt] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('female');
  const [isInstrumental, setIsInstrumental] = useState(false);
  const [useLyrics, setUseLyrics] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [analysis, setAnalysis] = useState<MusicAnalysis | null>(null);
  const [thinkingSteps, setThinkingSteps] = useState<ThinkingStep[]>([]);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() && !lyrics.trim()) return;
    setIsGenerating(true);
    setAudioUrl('');
    setAnalysis(null);
    setThinkingSteps([]);
    setError('');

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch('/api/music/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, lyrics, gender, isInstrumental }),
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

          if (data.type === 'step') {
            setThinkingSteps((prev) => [
              ...prev,
              {
                step: data.step,
                observation: data.observation,
                thinking: data.thinking,
                action: data.action,
                timestamp: Date.now(),
                model: data.model,
              },
            ]);
          } else if (data.type === 'done') {
            setAudioUrl(data.audioUrl);
            setAnalysis(data.analysis);
            setThinkingSteps((prev) => [
              ...prev,
              {
                step: data.step,
                observation: `音乐生成完成`,
                thinking: `音频已生成，URL: ${data.audioUrl.substring(0, 60)}...`,
                action: '生成完成',
                timestamp: Date.now(),
                model: 'fun-music-v1',
              },
            ]);
          } else if (data.type === 'error') {
            setError(data.error);
            setThinkingSteps((prev) => [
              ...prev,
              {
                step: prev.length + 1,
                thinking: `错误: ${data.error}`,
                timestamp: Date.now(),
              },
            ]);
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setError((e as Error).message);
      }
    } finally {
      setIsGenerating(false);
    }
  }, [prompt, lyrics, gender, isInstrumental]);

  const handleStop = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
  };

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span className="badge bg-accent-amber/10 text-accent-amber">Demo 5</span>
            <span>Music Generation — Fun-Music 端到端音乐生成，支持提示词/歌词/纯音乐</span>
          </div>
          <div className="flex gap-2 flex-wrap">
            {PRESET_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                onClick={() => {
                  setPrompt(preset.prompt);
                  setUseLyrics(false);
                }}
                className="btn-secondary text-xs"
                disabled={isGenerating}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2 items-center">
            <button
              onClick={() => setUseLyrics(false)}
              className={`btn text-xs ${!useLyrics ? 'bg-accent-amber/20 text-accent-amber border border-accent-amber/40' : 'btn-secondary'}`}
              disabled={isGenerating}
            >
              提示词模式
            </button>
            <button
              onClick={() => setUseLyrics(true)}
              className={`btn text-xs ${useLyrics ? 'bg-accent-amber/20 text-accent-amber border border-accent-amber/40' : 'btn-secondary'}`}
              disabled={isGenerating}
            >
              自定义歌词
            </button>
            <label className="flex items-center gap-1.5 text-xs text-gray-400 ml-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isInstrumental}
                onChange={(e) => setIsInstrumental(e.target.checked)}
                disabled={isGenerating}
                className="accent-amber-500"
              />
              纯音乐
            </label>
            {!isInstrumental && (
              <div className="flex gap-1 ml-2">
                <button
                  onClick={() => setGender('female')}
                  className={`btn text-xs ${gender === 'female' ? 'bg-accent-purple/20 text-accent-purple border border-accent-purple/40' : 'btn-secondary'}`}
                  disabled={isGenerating}
                >
                  女声
                </button>
                <button
                  onClick={() => setGender('male')}
                  className={`btn text-xs ${gender === 'male' ? 'bg-accent-blue/20 text-accent-blue border border-accent-blue/40' : 'btn-secondary'}`}
                  disabled={isGenerating}
                >
                  男声
                </button>
              </div>
            )}
          </div>
          {useLyrics ? (
            <textarea
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              placeholder="[verse]&#10;清晨的阳光穿过窗帘,&#10;咖啡的香气弥漫房间.&#10;&#10;[chorus]&#10;慢慢来不着急,&#10;生活本该如此惬意."
              className="input font-mono text-sm h-32 resize-none"
              disabled={isGenerating}
            />
          ) : (
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="描述你想要的音乐风格、情绪、乐器、场景..."
              className="input"
              disabled={isGenerating}
            />
          )}
          <div className="flex gap-2 items-center">
            {isGenerating ? (
              <button onClick={handleStop} className="btn bg-accent-red text-white hover:bg-red-600">
                停止生成
              </button>
            ) : (
              <button
                onClick={handleGenerate}
                disabled={(!prompt.trim() && !lyrics.trim())}
                className="btn-primary"
              >
                生成音乐
              </button>
            )}
            {isGenerating && (
              <span className="text-xs text-accent-amber animate-pulse">
                Fun-Music 生成中... (预计 30-60 秒)
              </span>
            )}
          </div>
          {error && (
            <div className="text-sm text-accent-red">{error}</div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 h-[calc(100vh-280px)] min-h-[500px]">
        <div className="panel flex flex-col flex-1 min-h-[300px]">
          <div className="panel-header">
            <span className="w-2 h-2 rounded-full bg-accent-amber" />
            音乐播放器
            {audioUrl && (
              <span className="text-xs text-gray-500 ml-auto">生成完成</span>
            )}
          </div>
          <div className="flex-1 flex items-center justify-center overflow-hidden">
            {audioUrl ? (
              <div className="w-full max-w-2xl px-8 flex flex-col items-center gap-6">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="w-32 h-32 rounded-full bg-gradient-to-br from-accent-amber/30 to-accent-purple/30 flex items-center justify-center text-6xl"
                >
                  🎵
                </motion.div>
                {analysis && (
                  <div className="flex gap-3 flex-wrap justify-center">
                    <span className="badge bg-accent-amber/10 text-accent-amber">{analysis.style}</span>
                    <span className="badge bg-accent-purple/10 text-accent-purple">{analysis.mood}</span>
                    <span className="badge bg-accent-blue/10 text-accent-blue">{analysis.tempo}</span>
                    {analysis.instruments.map((inst, i) => (
                      <span key={i} className="badge bg-accent-green/10 text-accent-green">{inst}</span>
                    ))}
                  </div>
                )}
                <audio
                  key={audioUrl}
                  controls
                  autoPlay
                  className="w-full"
                  src={audioUrl}
                />
                <a
                  href={audioUrl}
                  download="generated-music.mp3"
                  className="btn-secondary text-sm"
                >
                  下载音乐文件
                </a>
              </div>
            ) : (
              <div className="text-center">
                <motion.div
                  animate={isGenerating ? { rotate: 360 } : {}}
                  transition={isGenerating ? { duration: 2, repeat: Infinity, ease: 'linear' } : {}}
                  className="text-6xl mb-4"
                >
                  {isGenerating ? '🎶' : '🎵'}
                </motion.div>
                <div className="text-gray-600 text-sm">
                  {isGenerating ? 'Fun-Music 正在创作音乐...' : '输入提示词或歌词，点击"生成音乐"开始创作'}
                </div>
                {isGenerating && (
                  <div className="mt-4 flex gap-1 justify-center">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <motion.div
                        key={i}
                        animate={{ height: [8, 24, 8] }}
                        transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.1 }}
                        className="w-1.5 bg-accent-amber rounded-full"
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="max-h-[250px] min-h-[150px]">
          <ThinkingPanel
            steps={thinkingSteps}
            isStreaming={isGenerating}
            title="AI 分析与生成过程"
          />
        </div>
      </div>
    </div>
  );
}
