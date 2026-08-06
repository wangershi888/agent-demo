'use client';

import { useState } from 'react';
import ComputerUseDemo from '@/components/ComputerUseDemo';
import SpatialDemo from '@/components/SpatialDemo';
import WorldModelDemo from '@/components/WorldModelDemo';
import VlaDemo from '@/components/VlaDemo';
import MusicDemo from '@/components/MusicDemo';
import SelfEvolvingDemo from '@/components/SelfEvolvingDemo';

type TabId = 'computer-use' | 'spatial' | 'world-model' | 'vla' | 'music' | 'self-evolving';

const TABS: { id: TabId; label: string; subtitle: string; icon: string }[] = [
  { id: 'computer-use', label: 'Computer Use', subtitle: '真实浏览器自动化', icon: '🖥️' },
  { id: 'spatial', label: 'Spatial Intelligence', subtitle: '2D→3D 深度感知', icon: '🌐' },
  { id: 'world-model', label: 'World Model', subtitle: '物理世界预测', icon: '🔮' },
  { id: 'vla', label: 'VLA Lab', subtitle: '语言→物理动作', icon: '🤖' },
  { id: 'music', label: 'Music Lab', subtitle: 'AI 音乐创作', icon: '🎵' },
  { id: 'self-evolving', label: 'Self-Evolving', subtitle: 'Agent 自我进化', icon: '🧬' },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabId>('computer-use');

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-border bg-bg-secondary">
        <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">
              Perception Lab
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Computer Use &amp; 空间智能 — AI 感知层革命
            </p>
          </div>
          <div className="text-xs text-gray-600 font-mono">
            Powered by Qwen3.8-Max + Qwen3.7-Plus + Fun-Music via 百炼
          </div>
        </div>
      </header>

      <nav className="border-b border-border bg-bg-primary">
        <div className="max-w-[1600px] mx-auto px-6 flex gap-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`tab-btn ${activeTab === tab.id ? 'tab-active' : 'tab-inactive'}`}
            >
              <span className="mr-1.5">{tab.icon}</span>
              {tab.label}
              <span className="ml-1.5 text-xs text-gray-500 hidden md:inline">
                {tab.subtitle}
              </span>
            </button>
          ))}
        </div>
      </nav>

      <main className="flex-1 max-w-[1600px] mx-auto w-full px-6 py-6">
        {activeTab === 'computer-use' && <ComputerUseDemo />}
        {activeTab === 'spatial' && <SpatialDemo />}
        {activeTab === 'world-model' && <WorldModelDemo />}
        {activeTab === 'vla' && <VlaDemo />}
        {activeTab === 'music' && <MusicDemo />}
        {activeTab === 'self-evolving' && <SelfEvolvingDemo />}
      </main>
    </div>
  );
}
