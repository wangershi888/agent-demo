# Perception Lab — Computer Use & 空间智能技术文档

> AI 感知层革命：从"看屏幕操作"到"理解物理世界"

---

## 一、概述

### 1.1 背景与动机

AI Agent 正经历从"文本交互"到"操控数字界面"再到"理解物理世界"的演进。微软研究院将其列为 2026 年核心前沿方向。本次技术分享围绕 **Computer Use & 空间智能** 主题，通过 4 个可现场演示的 Demo，直观展示 AI 感知层的四个维度：

| 维度 | 核心能力 | 对应 Demo |
|------|---------|-----------|
| 屏幕操作 | 看 2D 屏幕 → 理解 UI → 生成鼠标键盘动作 | Demo 1: Computer Use Lab |
| 空间理解 | 看 2D 图片 → 推断深度 → 重建 3D 空间 | Demo 2: Spatial Intelligence Lab |
| 时序预测 | 看历史帧 → 理解物理规则 → 预测未来 | Demo 3: World Model Lab |
| 物理控制 | 理解语言 + 3D 空间 → 生成连续关节动作 | Demo 4: VLA Lab |

### 1.2 演进脉络

```
2022  LLM          Text → Text          "能说会道"
2023  VLM          Image+Text → Text     "能看懂图"
2024  Computer Use Screen → Action      "能操作电脑"     ← Demo 1
2025  空间智能      3D World → Reason     "能理解空间"     ← Demo 2
2025  世界模型      Time Series → Predict "能预测未来"     ← Demo 3
2026+ 具身智能      Physical → Action     "能操控物体"     ← Demo 4

核心趋势: 从「被动理解」到「主动交互」
         从「数字世界」到「物理世界」
         从「离散文本」到「连续空间」
```

### 1.3 技术栈总览

```
perception-lab/
├── app/
│   ├── page.tsx                    # 导航首页（4 个 Demo 入口）
│   ├── computer-use/               # Demo 1: 真实浏览器自动化
│   │   ├── page.tsx
│   │   └── api/
│   │       ├── run/route.ts        # Agent 执行循环 (SSE)
│   │       └── control/route.ts    # 暂停/继续/人工介入
│   ├── spatial-intelligence/       # Demo 2: 2D→3D 深度感知
│   │   ├── page.tsx
│   │   └── api/
│   │       ├── estimate/route.ts   # 深度估计
│   │       ├── pointcloud/route.ts  # 点云生成
│   │       └── reasoning/route.ts   # 空间推理问答
│   ├── world-model/                # Demo 3: 物理世界预测
│   │   ├── page.tsx
│   │   └── api/
│   │       └── predict/route.ts    # 物理预测
│   └── vla-lab/                    # Demo 4: 语言→物理动作
│       ├── page.tsx
│       └── api/
│           ├── plan/route.ts       # 动作规划
│           └── actions/route.ts    # 关节角度生成
├── components/
│   ├── BrowserView.tsx             # 实时浏览器画面 + 光标叠加
│   ├── ThinkingPanel.tsx          # AI 思维链可视化
│   ├── ActionLog.tsx               # 动作执行日志
│   ├── DepthViewer.tsx             # 深度图渲染
│   ├── PointCloudViewer.tsx        # Three.js 3D 点云
│   ├── PhysicsCanvas.tsx           # 物理场景画布
│   └── RobotArmScene.tsx           # 3D 机械臂仿真
├── lib/
│   ├── agents/
│   │   ├── computerUseAgent.ts     # Computer Use Agent (LangChain)
│   │   ├── worldModelAgent.ts      # 世界模型推理 Agent
│   │   └── vlaAgent.ts             # VLA 动作规划 Agent
│   ├── browser/
│   │   └── controller.ts           # Playwright 浏览器控制器
│   ├── depth/
│   │   └── estimator.ts            # 深度估计模型调用
│   ├── physics/
│   │   └── engine.ts               # Matter.js 物理引擎封装
│   └── simulation/
│       ├── robotArm.ts             # 机械臂运动学
│       └── ikSolver.ts             # 逆运动学求解器
└── package.json
```

---

## 二、模型选型方案

### 2.1 分层模型架构

4 个 Demo 不依赖单一模型，而是采用**分层组合**策略——每层用最合适的模型：

```
┌─────────────────────────────────────────────────────────────┐
│                       模型分层架构                            │
│                                                             │
│  ┌─────────────────────┐   视觉理解层 (必须 VLM)             │
│  │  Qwen-VL-Max / GLM-4V │   看截图/图片 → 理解内容            │
│  │  (多模态模型)         │   Demo 1/2/3/4 均需要              │
│  └──────────┬──────────┘                                    │
│             │                                               │
│  ┌──────────▼──────────┐   推理规划层 (文本 LLM 即可)          │
│  │  DeepSeek-V4-Flash   │   任务分解 → 步骤规划 → 决策         │
│  │  (文本大模型)        │   接收 VLM 描述 → 输出动作计划       │
│  └──────────┬──────────┘                                    │
│             │                                               │
│  ┌──────────▼──────────┐   专项能力层 (专门模型)              │
│  │  Depth Anything V2  │   深度估计 (Demo 2 专用)            │
│  │  (CV 模型)          │   单张图片 → 深度图                  │
│  └─────────────────────┘                                    │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 各 Demo 模型组合

| Demo | 视觉理解层 (VLM) | 推理规划层 (LLM) | 专项模型 | 执行层 |
|------|-----------------|-----------------|---------|--------|
| **Demo 1: Computer Use** | Qwen-VL-Max / GPT-4o | DeepSeek-V4-Flash | — | Playwright |
| **Demo 2: 空间智能** | Qwen-VL-Max | DeepSeek-V4-Flash | Depth Anything V2 | Three.js |
| **Demo 3: 世界模型** | Qwen-VL-Max | DeepSeek-V4-Flash | — | Matter.js |
| **Demo 4: VLA** | Qwen-VL-Max | DeepSeek-V4-Flash | — | Three.js + IK Solver |

### 2.3 模型能力要求详解

#### 视觉理解层 (VLM) — 不可被文本模型替代

| 能力 | Demo 1 | Demo 2 | Demo 3 | Demo 4 |
|------|:---:|:---:|:---:|:---:|
| 看截图理解 UI 元素 | ✅ 必须 | — | — | — |
| 输出像素坐标 (x, y) | ✅ 必须 | — | — | — |
| 看图片理解场景内容 | — | ✅ 必须 | — | ✅ 必须 |
| 看帧序列理解物理运动 | — | — | ✅ 必须 | — |
| 看场景理解物体位置关系 | — | — | — | ✅ 必须 |

#### 推理规划层 (LLM) — DeepSeek-V4-Flash 可覆盖

| 能力 | Demo 1 | Demo 2 | Demo 3 | Demo 4 |
|------|:---:|:---:|:---:|:---:|
| 任务分解为多步计划 | ✅ | — | ✅ | ✅ |
| 基于描述做决策 | ✅ | — | ✅ | ✅ |
| 空间推理问答 | — | ✅ | — | — |
| 生成结构化输出 | ✅ | ✅ | ✅ | ✅ |

#### 专项模型层 — 不可被 LLM 替代

| 模型 | Demo | 作用 | 为什么 LLM 不行 |
|------|------|------|----------------|
| Depth Anything V2 | Demo 2 | 逐像素深度估计 | 这是密集预测任务，需要专门 CV 模型，LLM 只能粗略描述"近处远处" |

### 2.4 VLM 模型对比与推荐

| 模型 | 视觉能力 | 坐标精度 | 价格 | 国内可用 | 推荐场景 |
|------|:---:|:---:|:---:|:---:|---|
| **Qwen-VL-Max** (通义千问) | ⭐⭐⭐⭐ | ⭐⭐⭐ | 低 | ✅ 原生 | 全部 Demo，性价比最优 |
| **GLM-4V** (智谱) | ⭐⭐⭐⭐ | ⭐⭐⭐ | 低 | ✅ 原生 | 全部 Demo，备选方案 |
| **GPT-4o** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | 中 | 需代理 | Demo 1 最佳（坐标精度最高） |
| **Claude 3.5 Sonnet** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | 中 | 需代理 | Demo 1 最佳（原生 Computer Use） |
| **DeepSeek-VL2** | ⭐⭐⭐ | ⭐⭐ | 低 | ✅ 原生 | Demo 2/3/4（Computer Use 精度可能不够） |

**推荐方案**：
- **默认**：Qwen-VL-Max（视觉）+ DeepSeek-V4-Flash（推理）— 国内可用，成本低
- **Demo 1 加配**：如果预算允许，Computer Use 部分用 GPT-4o — 坐标精度直接影响演示效果
- **深度估计**：Depth Anything V2 via Hugging Face Inference API — 唯一选择

### 2.5 成本估算

以 Qwen-VL-Max + DeepSeek-V4-Flash 组合为例：

| Demo | VLM 调用次数/轮 | DeepSeek 调用次数/轮 | 预估成本/次演示 |
|------|:---:|:---:|:---:|
| Demo 1 (约 15 步) | ~15 次截图分析 | ~15 次规划 | ~¥1-2 |
| Demo 2 | 1 次图片理解 | 1 次空间推理 | ~¥0.1 |
| Demo 3 | 1 次帧分析 | 1 次物理推理 | ~¥0.1 |
| Demo 4 | 1 次场景理解 | 1 次动作规划 | ~¥0.1 |

---

## 三、Demo 1: Computer Use Lab — 真实浏览器自动化

### 3.1 核心特性

> **AI 看真实屏幕 → 理解真实页面 → 生成真实操作 → 执行真实点击**
>
> 这是 AI 从"对话"到"操作"的跨越。不是模拟，不是 mock，是 AI 真实操控 Chromium 浏览器完成任务。

### 3.2 要突出的技术特点

| 特点 | 说明 | 演示中如何体现 |
|------|------|---------------|
| **Visual Grounding** | AI 从像素级截图中定位 UI 元素并输出精确坐标 | 思维链面板显示"搜索框位于页面顶部中央，坐标约 (640, 120)"，光标动画移动到该位置 |
| **多步规划** | AI 将复杂任务分解为多步并逐步执行 | AI 先制定 5 步计划，逐步执行，每步完成后根据结果调整 |
| **错误恢复** | 页面加载慢、弹窗、元素位置变化时的自适应 | 故意让页面加载慢，展示 AI 等待 + 重试；模拟弹窗，展示 AI 关闭弹窗 |
| **状态追踪** | 跨页面信息保持 | AI 记住项目 A 的 star 数，进入项目 B 后仍能记住，最终汇总 |
| **人类介入** | 暂停 + 人类接管 + AI 继续 | 暂停按钮 → 人类手动操作一步 → AI 接管继续 |
| **两种技术路线对比** | 端到端 VLM vs 解析器组合 | 可切换模式，对比同一步骤的不同输出 |

### 3.3 技术架构

```
┌──────────────────────── Next.js 前端 ────────────────────────┐
│                                                               │
│  ┌─────────────────┐  ┌──────────────┐  ┌────────────────┐  │
│  │  实时浏览器画面   │  │  AI 思维链    │  │  动作执行日志   │  │
│  │                  │  │              │  │                │  │
│  │  Playwright      │  │ Step 1:      │  │ screenshot()   │  │
│  │  截图流 (15fps)   │  │ "页面已加载   │  │ click(347,218) │  │
│  │                  │  │  搜索框在顶部" │  │ type("AI...")  │  │
│  │  光标叠加层      │  │              │  │ press("Enter") │  │
│  │  (实时位置动画)   │  │ Step 2:      │  │ scroll(0,500)  │  │
│  │                  │  │ "需要输入搜索  │  │ ...            │  │
│  │                  │  │  关键词"      │  │                │  │
│  └─────────────────┘  └──────────────┘  └────────────────┘  │
│                                                               │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  任务输入: "去GitHub搜索AI Agent项目，对比star最多的3个    │ │
│  │            的技术栈和活跃度"       [开始执行] [暂停]      │ │
│  └─────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────┘
         │ SSE (Server-Sent Events)
         ▼
┌──────────────────────── Next.js API Routes ──────────────────┐
│                                                                │
│  /api/computer-use/run                                         │
│    │                                                           │
│    ├── 1. Playwright 启动真实 Chromium 浏览器                    │
│    ├── 2. Agent 循环:                                          │
│    │     ├── page.screenshot() → 真实截图 (base64)              │
│    │     ├── VLM.analyze(截图, 任务, 历史) → 理解 + 下一步动作   │
│    │     ├── DeepSeek.plan(理解, 任务, 历史) → 动作决策          │
│    │     ├── 解析动作: click/type/scroll/press/wait             │
│    │     ├── Playwright 执行动作 (真实点击/输入)                 │
│    │     ├── page.screenshot() → 验证执行结果                   │
│    │     └── SSE 推送: {截图, 思维, 动作} → 前端                 │
│    └── 3. 任务完成 → 生成总结报告                                │
│                                                                │
│  /api/computer-use/control                                     │
│    ├── 暂停/继续执行                                           │
│    └── 人工介入 (人类接管操作)                                   │
└────────────────────────────────────────────────────────────────┘
```

### 3.4 Agentic Loop 详解

Computer Use 的核心是 **Observe-Think-Act** 闭环：

```
┌─────────────────────────────────────────────┐
│              Agentic Loop                    │
│                                             │
│  ┌─────────┐    ┌─────────┐    ┌────────┐  │
│  │ Observe  │───▶│  Think  │───▶│  Act   │  │
│  │ (截图)   │    │ (VLM+LLM)│   │(鼠标/键盘)│  │
│  └─────────┘    └─────────┘    └────────┘  │
│       ▲                              │      │
│       └────────── Feedback ──────────┘      │
│                                             │
│  每一步都是：截图 → 理解 → 决策 → 执行 → 再截图  │
└─────────────────────────────────────────────┘
```

每一步的详细流程：

```
Step N:
  1. Observe: page.screenshot() → base64 图片
  2. VLM Analyze: 发送截图 + 任务 + 历史给 Qwen-VL-Max
     → "页面显示 GitHub 搜索结果，第一个项目是 langchain-ai/langchain，
        star 数 85.2k，位于搜索结果列表第一行，仓库链接坐标约 (400, 350)"
  3. LLM Plan: 发送 VLM 描述给 DeepSeek-V4-Flash
     → "当前需要查看第一个项目的 README，下一步点击该仓库链接"
  4. Act: Playwright 执行 page.mouse.click(400, 350)
  5. Wait: page.waitForNavigation() 或 page.waitForTimeout(1000)
  6. Verify: page.screenshot() → VLM 确认页面已跳转
  7. SSE Push: {screenshot, thinking, action} → 前端实时更新
```

### 3.5 两条技术路线对比

Demo 支持切换两种模式，现场对比：

**路线 A: 端到端 VLM**
```
截图 ──▶ Qwen-VL-Max ──▶ 直接输出 {理解 + 动作 + 坐标}
```
- 优点：流程简单，通用性强
- 缺点：坐标精度依赖模型能力，高分辨率下容易偏移

**路线 B: 解析器 + VLM 组合 (OmniParser 思路)**
```
截图 ──▶ [YOLOv8 图标检测] ──▶ 标注可交互元素位置
      ──▶ [VLM 功能描述]  ──▶ 每个元素的语义标签
      ──▶ [DeepSeek 决策] ──▶ 选择元素 + 生成动作
```
- 优点：坐标更精准，元素理解更细
- 缺点：需要额外检测模型，pipeline 更复杂

### 3.6 LangChain Agent 设计

```typescript
// lib/agents/computerUseAgent.ts

const tools = [
  new DynamicTool({
    name: "screenshot",
    description: "截取当前浏览器画面，返回截图的视觉分析结果",
    func: async () => {
      const screenshot = await page.screenshot({ encoding: "base64" });
      // 调用 VLM 分析截图
      const analysis = await qwenVL.analyze({
        image: screenshot,
        task: currentTask,
        history: actionHistory,
      });
      // 返回结构化描述
      return analysis;
      // 例: "页面显示GitHub首页，顶部有搜索栏，坐标(640,120)。
      //       搜索栏右侧有搜索按钮，坐标(820,120)。页面中央显示
      //       推荐项目列表。底部有页脚链接。"
    },
  }),
  new DynamicTool({
    name: "click",
    description: "点击浏览器中指定坐标。输入: {x: number, y: number}",
    func: async ({ x, y }) => {
      await page.mouse.click(x, y);
      await page.waitForTimeout(800);
      return `已点击坐标 (${x}, ${y})`;
    },
  }),
  new DynamicTool({
    name: "type",
    description: "在当前焦点元素中输入文本。输入: {text: string}",
    func: async ({ text }) => {
      await page.keyboard.type(text, { delay: 50 });
      return `已输入文本: "${text}"`;
    },
  }),
  new DynamicTool({
    name: "press_key",
    description: "按键。输入: {key: string}，如 Enter, Tab, Escape, Backspace",
    func: async ({ key }) => {
      await page.keyboard.press(key);
      return `已按键: ${key}`;
    },
  }),
  new DynamicTool({
    name: "scroll",
    description: "滚动页面。输入: {dx: number, dy: number}",
    func: async ({ dx, dy }) => {
      await page.mouse.wheel(dx, dy);
      await page.waitForTimeout(500);
      return `已滚动 (${dx}, ${dy})`;
    },
  }),
  new DynamicTool({
    name: "wait",
    description: "等待页面加载或动画完成。输入: {ms: number}",
    func: async ({ ms }) => {
      await page.waitForTimeout(ms);
      return `已等待 ${ms}ms`;
    },
  }),
  new DynamicTool({
    name: "extract_text",
    description: "提取当前页面所有可见文本内容",
    func: async () => {
      const text = await page.evaluate(() => document.body.innerText);
      return text.substring(0, 5000); // 截断防止超长
    },
  }),
  new DynamicTool({
    name: "report",
    description: "当所有信息收集完毕，生成最终报告",
    func: async ({ content }) => {
      // 调用 DeepSeek 生成结构化报告
      const report = await deepSeek.generate({
        prompt: `基于以下收集的信息生成对比报告: ${content}`,
        schema: reportSchema, // Zod schema 定义输出格式
      });
      return report;
    },
  }),
];

// Agent 执行循环
const agent = AgentExecutor.fromAgentAndTools({
  agent: new StructuredChatAgent({ llm: deepSeek, tools }),
  tools,
  maxIterations: 30,     // 最多 30 步
  earlyStoppingMethod: "generate",
  returnIntermediateSteps: true, // 保留中间步骤用于展示
});
```

### 3.7 演示任务

```
任务: "去 GitHub 搜索 'AI Agent framework'，找到 star 最多的 3 个项目，
      分别进入查看它们的 README，总结每个项目使用的编程语言、
      核心依赖、最近一次 commit 时间，最后生成对比表格"
```

**为什么选这个任务**：
- 需要多步规划（搜索 → 筛选 → 逐个进入 → 信息提取 → 汇总）
- 涉及多种操作（搜索、点击、滚动、跨页面信息保持）
- 有真实业务价值（技术选型调研）
- 会出现意外情况（页面加载慢、元素位置变化、需要滚动才能看到内容）
- 最终产出结构化报告，体现 Agent 的信息聚合能力

### 3.8 前端关键组件

```typescript
// components/BrowserView.tsx
// 实时浏览器画面 + 光标叠加层

interface BrowserViewProps {
  screenshot: string;        // base64 截图
  cursorPos: { x: number; y: number };  // 当前光标位置
  cursorTarget: { x: number; y: number }; // 目标位置
  isExecuting: boolean;
}

// 使用 Framer Motion 实现光标从当前位置到目标位置的平滑动画
// 动画时长 500ms，模拟真实鼠标移动轨迹
// 点击时显示涟漪效果

// components/ThinkingPanel.tsx
// AI 思维链实时展示

interface ThinkingStep {
  step: number;
  observation: string;  // VLM 看到了什么
  thinking: string;     // LLM 在想什么
  action: string;       // 决定做什么
  timestamp: number;
}

// 使用 SSE 接收实时数据流
// 每一步以打字机效果逐字显示
// 支持 Markdown 渲染

// components/ActionLog.tsx
// 动作执行日志

interface ActionEntry {
  step: number;
  tool: string;         // screenshot/click/type/press_key/scroll
  input: any;           // 工具输入参数
  output: string;       // 工具执行结果
  duration: number;     // 执行耗时
  success: boolean;
}

// 以代码块风格展示，类似终端输出
// 每个动作有时间戳和耗时
// 失败的动作标红
```

### 3.9 技术选型

| 模块 | 技术 | 作用 |
|------|------|------|
| 浏览器控制 | Playwright (Node.js) | 启动真实 Chromium，截图、点击、输入、滚动 |
| Agent 编排 | LangChain.js (AgentExecutor + StructuredChatAgent) | 管理多步推理循环，工具调用 |
| VLM 视觉理解 | Qwen-VL-Max (通义千问) | 分析截图，输出元素位置和语义描述 |
| LLM 推理规划 | DeepSeek-V4-Flash | 基于 VLM 描述做任务分解和动作决策 |
| 实时通信 | SSE (Server-Sent Events) | 流式推送截图 + 思维 + 动作到前端 |
| 光标动画 | Framer Motion | 前端叠加层模拟鼠标移动轨迹 |
| 截图传输 | base64 编码 | 截图通过 SSE 传输到前端展示 |

---

## 四、Demo 2: Spatial Intelligence Lab — 2D 到 3D 深度感知

### 4.1 核心特性

> **从单张 2D 照片 → 理解深度关系 → 重建 3D 空间 → 空间推理问答**
>
> 这是 AI 从"看懂 2D 画面"到"理解 3D 物理世界"的跨越。不是简单的图片分类，而是逐像素的深度感知和三维空间重建。

### 4.2 要突出的技术特点

| 特点 | 说明 | 演示中如何体现 |
|------|------|---------------|
| **单目深度估计** | 从单张 2D 图片推断每个像素的深度值 | 上传室内照片 → 即时生成深度热力图，近处红色远处蓝色 |
| **2D→3D 重建** | 深度图 + RGB → 3D 点云 | 深度图 + 原始 RGB → 3D 点云，鼠标旋转查看，感受从平面到立体的跨越 |
| **空间推理** | 基于深度数据做空间关系推理 | 问 AI "书架离桌子多远"，AI 基于深度值计算实际距离 |
| **泛化能力** | 对任意图片都能生成合理深度 | 换不同场景照片（室内/室外/街景），都能生成合理的深度和 3D |
| **与 Computer Use 对比** | 感知维度的升级 | Computer Use 是"看 2D 屏幕操作 2D 界面"，空间智能是"看 2D 图片理解 3D 世界" |

### 4.3 技术架构

```
上传图片 (或选择示例)
  │
  ├──▶ /api/depth/estimate
  │      ├── 调用 Depth Anything V2 (Hugging Face Inference API)
  │      ├── 输入: RGB image (base64)
  │      ├── 模型: Depth Anything V2 (Large)
  │      └── 输出: depth map (灰度图 + 归一化深度值矩阵 0-1)
  │
  ├──▶ 前端: 深度图伪彩色渲染 (Canvas API)
  │      ├── 灰度值 → 伪彩色映射 (近=红, 中=绿, 远=蓝)
  │      ├── 并排展示: 原始图 | 深度图
  │      └── 鼠标悬停显示该像素深度值
  │
  ├──▶ /api/depth/pointcloud
  │      ├── 输入: RGB + Depth Map
  │      ├── 逐像素反投影 → 3D 坐标
  │      │   对每个像素 (px, py):
  │      │     z = depth_map[py][px] * max_depth    // 深度值
  │      │     x = (px - cx) * z / fx               // 水平坐标
  │      │     y = (py - cy) * z / fy               // 垂直坐标
  │      │   其中 cx, cy 为图像中心, fx, fy 为焦距参数
  │      └── 输出: 点云数据 [{x, y, z, r, g, b}, ...] (JSON)
  │
  ├──▶ 前端: Three.js 点云渲染
  │      ├── Points + PointsMaterial (vertexColors)
  │      ├── OrbitControls (旋转/缩放/平移)
  │      ├── 点大小根据深度自适应
  │      └── 实时渲染 60fps
  │
  └──▶ /api/depth/reasoning
         ├── 输入: 深度统计信息 + VLM 对图片的理解
         ├── VLM 分析: "画面中有桌子(前景,深度0.3m)、椅子(中景,深度1.2m)、
         │              书架(背景,深度3.5m)"
         ├── DeepSeek 推理: 基于深度数据回答空间问题
         └── 支持多轮自然语言空间推理问答
```

### 4.4 深度估计原理

```
单目深度估计 (Monocular Depth Estimation):
  输入: 单张 RGB 图片 (H x W x 3)
  输出: 深度图 (H x W x 1), 每个像素一个深度值

  Depth Anything V2 工作原理:
  1. 编码器 (Encoder): ViT (Vision Transformer)
     - 将图片分割为 patch (16x16)
     - 每个 patch 编码为向量
     - 提取多尺度特征

  2. 解码器 (Decoder): DPT (Dense Prediction Transformer)
     - 将特征图上采样回原始分辨率
     - 逐像素预测深度值
     - 输出归一化深度图 (0=近, 1=远)

  3. 训练数据: 150 万张标注深度图片
     - 室内/室外/合成/真实场景
     - 泛化到任意未见图片
```

### 4.5 点云生成算法

```typescript
// lib/depth/pointcloud.ts

interface Point3D {
  x: number; y: number; z: number;
  r: number; g: number; b: number;
}

function depthToPointCloud(
  rgb: Uint8Array,      // RGB 数据
  depth: Float32Array,  // 深度数据 (归一化 0-1)
  width: number,
  height: number,
  cameraParams: { fx: number; fy: number; cx: number; cy: number },
  maxDepth: number = 10.0,  // 最大深度 (米)
): Point3D[] {
  const { fx, fy, cx, cy } = cameraParams;
  const points: Point3D[] = [];

  for (let py = 0; py < height; py += 2) {       // 降采样 2x 提升性能
    for (let px = 0; px < width; px += 2) {
      const idx = py * width + px;
      const z = depth[idx] * maxDepth;
      if (z < 0.01) continue;                    // 过滤无效深度

      const x = (px - cx) * z / fx;
      const y = (py - cy) * z / fy;

      const colorIdx = idx * 3;
      points.push({
        x, y, z,
        r: rgb[colorIdx],
        g: rgb[colorIdx + 1],
        b: rgb[colorIdx + 2],
      });
    }
  }
  return points;
}
```

### 4.6 空间推理实现

```typescript
// /api/depth/reasoning/route.ts

async function spatialReasoning(image: string, depthMap: Float32Array, question: string) {
  // 1. VLM 理解图片内容
  const sceneDescription = await qwenVL.analyze({
    image: image,
    prompt: "详细描述这张图片中的所有物体及其大致位置关系",
  });
  // 例: "画面中有一张木质桌子在前景中央，桌上有咖啡杯和笔记本电脑。
  //       桌子后方约1米处有一把办公椅，椅子后方是白色墙壁，
  //       墙上有书架，位于画面左侧。"

  // 2. 计算深度统计信息
  const depthStats = analyzeDepthRegions(depthMap);
  // 例: {
  //   foreground: { avgDepth: 0.3, region: "center", objects: ["桌子", "咖啡杯"] },
  //   midground: { avgDepth: 1.2, region: "center-back", objects: ["椅子"] },
  //   background: { avgDepth: 3.5, region: "left", objects: ["书架"] },
  // }

  // 3. DeepSeek 做空间推理
  const answer = await deepSeek.chat({
    messages: [
      {
        role: "system",
        content: `你是一个空间推理助手。基于以下信息回答用户问题:
                 场景描述: ${sceneDescription}
                 深度数据: ${JSON.stringify(depthStats)}
                 注意: 深度值单位为米，值越小表示离镜头越近。`,
      },
      { role: "user", content: question },
    ],
  });

  return answer;
  // 问: "书架离桌子多远？"
  // 答: "根据深度分析，桌子前景深度约0.3米，书架背景深度约3.5米，
  //      两者距离约3.2米。书架位于桌子后方左侧位置。"
}
```

### 4.7 界面设计

```
┌─────────────────────────────────────────────────────────────┐
│                    Spatial Intelligence Lab                   │
├──────────────────┬──────────────────┬───────────────────────┤
│                  │                  │                       │
│  原始 2D 图片     │  深度图 (伪彩色)  │  3D 点云 (可交互)      │
│                  │                  │                       │
│  [上传图片]      │  近=红色         │   鼠标拖拽旋转        │
│  或选择示例      │  远=蓝色         │   滚轮缩放            │
│                  │                  │   右键平移            │
│  ┌────────────┐  │  ┌────────────┐  │                       │
│  │            │  │  │            │  │   ┌───────────────┐  │
│  │  原始照片   │  │  │ 深度热力图  │  │   │  3D 点云渲染   │  │
│  │            │  │  │            │  │   │               │  │
│  └────────────┘  │  └────────────┘  │   └───────────────┘  │
│                  │                  │                       │
├──────────────────┴──────────────────┴───────────────────────┤
│                    空间推理问答                                │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 问: "画面中哪个物体离镜头最近？"                          ││
│  │ 答: "根据深度图分析，桌子前景部分深度值最小(约0.3m)，     ││
│  │      离镜头最近的是桌面上的咖啡杯"                        ││
│  └─────────────────────────────────────────────────────────┘│
│  [输入你的空间问题...]                              [提问]   │
└─────────────────────────────────────────────────────────────┘
```

### 4.8 技术选型

| 模块 | 技术 | 作用 |
|------|------|------|
| 深度估计 | Depth Anything V2 (Hugging Face Inference API) | 单张图片 → 深度图 |
| 点云生成 | 自研算法 (服务端 TypeScript) | RGB + Depth → 3D 点云坐标 |
| 3D 渲染 | Three.js + @react-three/fiber | 交互式 3D 点云查看 |
| 空间推理 | Qwen-VL-Max (场景理解) + DeepSeek-V4-Flash (推理) | 自然语言空间问答 |
| 图片处理 | Sharp (Node.js) | 服务端图片缩放/格式转换 |
| 深度图渲染 | Canvas API (前端) | 伪彩色深度图实时渲染 |

---

## 五、Demo 3: World Model Lab — 物理世界预测

### 5.1 核心特性

> **AI 不只是"看懂当前画面"，而是"预测接下来会发生什么"——理解物理规律**
>
> 世界模型是 AI 从"静态理解"到"动态预测"的跨越。给 AI 前几帧画面，它推断物理规则并预测后续画面。

### 5.2 要突出的技术特点

| 特点 | 说明 | 演示中如何体现 |
|------|------|---------------|
| **物理规律理解** | AI 不只是"延续画面"，而是理解了重力、碰撞、能量衰减 | AI 输出"球受重力影响下落，碰到地面弹起，每次弹跳高度递减" |
| **时序预测** | 预测越远置信度越低 | 置信度面板: t5:92% → t6:78% → t7:61% → t8:45% 递减 |
| **因果推理** | 改变初始条件，预测结果相应变化 | 改变球的位置/材质，AI 预测的物理参数相应变化 |
| **与世界模型的关系** | Sora/Genie 2 本质上就是在做这件事 | 讲解时关联: "Sora 不只是生成视频，是在学习物理规则" |
| **预测 vs 真实对比** | AI 预测结果与物理引擎 ground truth 对比 | 上下两排帧对比，真实帧(绿色) vs 预测帧(紫色) |

### 5.3 技术架构

```
场景选择 (3 个预设物理场景)
  │
  ├── 场景A: 球体弹跳 (重力 + 碰撞 + 能量衰减)
  ├── 场景B: 积木倒塌 (堆叠稳定性 + 连锁反应)
  └── 场景C: 液体流动 (流体动力学)
  │
  ├──▶ 物理引擎 (Matter.js) 生成真实物理场景
  │      ├── 用真实物理参数运行模拟
  │      ├── 截取前 4 帧 (真实 ground truth)
  │      └── 继续运行生成后续 4 帧 (用于对比)
  │
  ├──▶ /api/world-model/predict
  │      ├── 输入: 前 4 帧截图 (base64 序列)
  │      ├── Step 1: VLM 分析帧序列
  │      │   └── "一个红色球从高处落下，碰到地面后弹起，
  │      │        每次弹跳高度递减，符合重力+弹性碰撞规律"
  │      ├── Step 2: DeepSeek 推断物理参数
  │      │   └── "重力加速度: ~9.8 m/s²
  │      │        弹性系数: ~0.7
  │      │        预测: 球将继续弹跳，高度按 0.7^n 衰减
  │      │        约 3-4 次弹跳后停止"
  │      ├── Step 3: 用 AI 推断的参数驱动第二个物理引擎实例
  │      └── 输出: 后 4 帧预测画面 + 物理推理文本 + 逐帧置信度
  │
  └──▶ 前端: 分帧对比展示
         ├── 上排: 真实帧 (绿色边框, ground truth)
         ├── 下排: 预测帧 (紫色边框 + 置信度标签)
         └── 播放控制: 逐帧 / 连续 / 对比模式
```

### 5.4 实现策略

真正的世界模型 (Sora/Genie 2) API 尚未公开，采用 **VLM 物理理解 + 物理引擎验证** 的混合方案：

```
方案: VLM 物理理解 + 物理引擎验证

1. 用 Matter.js 生成真实物理场景 (球弹跳/积木倒塌)
   - 使用真实物理参数 (gravity=9.81, restitution=0.65, ...)
   - 截取前 4 帧 → 作为 AI 的"观测输入"
   - 继续运行 → 生成后续 4 帧 → 作为"ground truth"对比

2. 截取前 4 帧 → 发送给 VLM (Qwen-VL-Max)
   - VLM 分析帧序列:
     "红色球从约 200px 高度下落
      第 1 帧球在顶部，第 4 帧球接近地面
      球的运动符合自由落体规律
      检测到碰撞反弹迹象"

3. VLM 分析结果 → 发送给 DeepSeek 做物理参数推断
   - DeepSeek 输出:
     "推断物理参数:
        gravity: ~9.5-10.0 m/s² (自由落体)
        restitution: ~0.6-0.8 (弹性碰撞,能量衰减)
        预测: 球将弹起至约 70% 原高度
        约 3-4 次弹跳后能量耗尽停止
        逐帧置信度: t5:92%, t6:78%, t7:61%, t8:45%"

4. 用 AI 推断的参数驱动另一个 Matter.js 实例
   - AI 参数: gravity=9.8, restitution=0.7
   - 生成预测的后续 4 帧

5. 对比两个引擎的输出 (真实参数 vs AI 推断参数)
   - 帧间差异 → 置信度
   - 展示 AI 对物理规律的理解程度
```

### 5.5 物理场景设计

```typescript
// lib/physics/engine.ts

// 场景A: 球体弹跳
function createBallBounceScene() {
  const engine = Matter.Engine.create({
    gravity: { x: 0, y: 1, scale: 0.001 },  // 真实重力参数
  });

  const ball = Matter.Bodies.circle(400, 100, 30, {
    restitution: 0.65,  // 弹性系数
    render: { fillStyle: "#e74c3c" },
  });

  const ground = Matter.Bodies.rectangle(400, 580, 800, 20, {
    isStatic: true,
    restitution: 0.65,
  });

  Matter.World.add(engine.world, [ball, ground]);
  return { engine, bodies: { ball, ground } };
}

// 场景B: 积木倒塌
function createBlockTowerScene() {
  const engine = Matter.Engine.create({
    gravity: { x: 0, y: 1, scale: 0.001 },
  });

  const blocks: Matter.Body[] = [];
  for (let i = 0; i < 5; i++) {
    const block = Matter.Bodies.rectangle(400, 500 - i * 50, 80, 45, {
      restitution: 0.3,
      friction: 0.8,
    });
    blocks.push(block);
  }

  // 小球撞击
  const ball = Matter.Bodies.circle(100, 400, 25, {
    velocity: { x: 15, y: 0 },
    restitution: 0.5,
  });

  Matter.World.add(engine.world, [...blocks, ball]);
  return { engine, bodies: { blocks, ball } };
}

// 场景C: 液体流动 (粒子模拟)
function createLiquidScene() {
  // 用多个小圆形粒子模拟液体
  const particles: Matter.Body[] = [];
  for (let i = 0; i < 50; i++) {
    const particle = Matter.Bodies.circle(
      200 + Math.random() * 100,
      100 + Math.random() * 50,
      8,
      { restitution: 0.2, friction: 0.1, density: 0.001 }
    );
    particles.push(particle);
  }
  // 容器墙壁
  const walls = [
    Matter.Bodies.rectangle(150, 300, 20, 400, { isStatic: true }),
    Matter.Bodies.rectangle(450, 300, 20, 400, { isStatic: true }),
    Matter.Bodies.rectangle(300, 500, 320, 20, { isStatic: true }),
  ];
  Matter.World.add(engine.world, [...particles, ...walls]);
  return { engine, bodies: { particles, walls } };
}
```

### 5.6 VLM 物理分析

```typescript
// /api/world-model/predict/route.ts

async function predictWorldModel(frames: string[], scenario: string) {
  // 1. VLM 分析帧序列
  const vlmAnalysis = await qwenVL.analyze({
    images: frames,  // 前 4 帧 base64 图片
    prompt: `分析这 ${frames.length} 帧物理场景画面。
             请描述:
             1. 画面中有哪些物体
             2. 物体的运动轨迹和速度变化
             3. 观察到的物理规律 (重力/碰撞/摩擦/弹性)
             4. 预测物体接下来 4 帧的运动趋势
             场景类型: ${scenario}`,
  });
  // 例: "红色球从画面上方下落，速度逐渐加快(重力加速)。
  //       第 4 帧球接近地面，预计下一帧将发生碰撞。
  //       碰撞后球会反弹，高度约为原来的 65-70%。
  //       每次弹跳高度递减，约 3-4 次后停止。"

  // 2. DeepSeek 推断物理参数 + 生成预测
  const physicsPrediction = await deepSeek.chat({
    messages: [
      {
        role: "system",
        content: `你是一个物理引擎参数推断器。基于视觉分析结果，
                 推断物理参数并预测后续运动。
                 输出 JSON 格式:
                 {
                   "physics_params": {
                     "gravity": number,
                     "restitution": number,
                     "friction": number
                   },
                   "prediction_description": "后续运动描述",
                   "confidence_per_frame": [number, number, number, number],
                   "reasoning": "物理推理过程"
                 }`,
      },
      { role: "user", content: vlmAnalysis },
    ],
    responseFormat: "json",
  });

  // 3. 用 AI 参数驱动物理引擎生成预测帧
  const predictedFrames = await simulateWithParams(
    physicsPrediction.physics_params,
    frames.length,
    4  // 预测 4 帧
  );

  return {
    vlmAnalysis,
    physicsPrediction,
    predictedFrames,
    confidence: physicsPrediction.confidence_per_frame,
  };
}
```

### 5.7 界面设计

```
┌─────────────────────────────────────────────────────────────┐
│                    World Model Lab                           │
├───────────────────────────┬─────────────────────────────────┤
│                           │                                 │
│   视频帧序列 (时间轴)      │    AI 物理理解                   │
│                           │                                 │
│   ┌───┐┌───┐┌───┐┌───┐  │  已观测帧 (真实):                 │
│   │ t1││ t2││ t3││ t4│  │  ┌───┐┌───┐┌───┐┌───┐            │
│   └───┘└───┘└───┘└───┘  │  │ t1││ t2││ t3││ t4│ 已观测     │
│      真实观测帧           │  └───┘└───┘└───┘└───┘            │
│   ┌───┐┌───┐┌───┐┌───┐  │  ┌───┐┌───┐┌───┐┌───┐            │
│   │ t5││ t6││ t7││ t8│  │  │ t5││ t6││ t7││ t8│ AI 预测    │
│   └───┘└───┘└───┘└───┘  │  └───┘└───┘└───┘└───┘            │
│      AI 预测帧            │                                 │
│                           │  物理推理:                       │
│   ┌─────────────────────┐│  "球受重力影响下落                │
│   │                     ││   碰到地面后弹起                  │
│   │  视频/动画播放区域   ││   每次弹跳高度递减(能量损失)      │
│   │  (真实 vs 预测对比)  ││   预测弹跳3次后停止"             │
│   │                     ││                                 │
│   └─────────────────────┘│  ┌──────────────────────────┐   │
│                           │  │ 置信度: t5: 92%          │   │
│   [选择场景] [播放] [暂停]│  │          t6: 78%          │   │
│   场景A: 球体弹跳         │  │          t7: 61%          │   │
│   场景B: 积木倒塌         │  │          t8: 45% (递减)   │   │
│   场景C: 液体流动         │  └──────────────────────────┘   │
└───────────────────────────┴─────────────────────────────────┘
```

### 5.8 技术选型

| 模块 | 技术 | 作用 |
|------|------|------|
| 物理引擎 | Matter.js (2D) | 生成真实物理场景作为 ground truth |
| 帧渲染 | Canvas 2D API | 渲染物理场景帧 |
| VLM 物理理解 | Qwen-VL-Max | 分析帧序列，理解物理运动 |
| 物理参数推断 | DeepSeek-V4-Flash | 基于 VLM 描述推断物理参数和预测 |
| 对比可视化 | React + CSS | 真实帧 vs 预测帧并排对比 |

---

## 六、Demo 4: VLA Lab — 语言到物理动作

### 6.1 核心特性

> **从 `click(x, y)` 离散动作 → `[θ1, θ2, θ3, θ4, θ5, θ6, θ7]` 连续关节控制**
>
> VLA (Vision-Language-Action) 模型是 AI 从"操控数字界面"到"操控物理世界"的桥梁。自然语言指令 → 3D 场景理解 → 连续关节动作序列。

### 6.2 要突出的技术特点

| 特点 | 说明 | 演示中如何体现 |
|------|------|---------------|
| **连续动作空间** | 每步输出 7 维连续关节角度向量 | 动作面板展示 `joints: [0, -30, 45, 0, 15, -20, 0]`，对比 Computer Use 的离散 `click(x,y)` |
| **语言到动作** | 自然语言指令 → 语义理解 → 动作序列 | "把蓝色方块放到红色上面" → AI 理解颜色、位置、空间关系 → 生成动作 |
| **3D 空间感知** | 机械臂在 3D 空间中运动 | Three.js 3D 场景，需理解深度、距离、碰撞 |
| **多步规划** | 移动→下降→抓取→抬起→移动→放置→松开 | 动作序列面板展示 7 步计划，逐步执行 |
| **与 Computer Use 对比** | 动作空间的本质差异 | 同一页面对比表: 离散 vs 连续、2D vs 3D、屏幕 vs 物理世界 |

### 6.3 技术架构

```
用户输入自然语言指令
例: "把蓝色方块放到红色方块上面"
  │
  ├──▶ /api/vla/plan
  │      ├── Step 1: VLM 分析当前场景截图
  │      │   └── "场景中有三个方块: 红色(左, x:-200)、蓝色(中, x:0)、
  │      │        绿色(右, x:+200)，都在桌面上，机械臂在初始位置"
  │      │
  │      ├── Step 2: DeepSeek 做任务分解
  │      │   └── "目标: 将蓝色方块移到红色方块上方
  │      │        Step 1: 机械臂移动到蓝色方块上方 (x:0, y:0, z:150)
  │      │        Step 2: 下降至抓取高度 (x:0, y:0, z:50)
  │      │        Step 3: 闭合夹爪抓取
  │      │        Step 4: 抬升至安全高度 (x:0, y:0, z:200)
  │      │        Step 5: 移动到红色方块上方 (x:-200, y:0, z:200)
  │      │        Step 6: 下降至放置高度 (x:-200, y:0, z:80)
  │      │        Step 7: 松开夹爪"
  │      │
  │      └── 输出: 动作步骤列表 [{step, target_pos, gripper, description}, ...]
  │
  ├──▶ /api/vla/actions
  │      ├── 输入: 每步的目标位置
  │      ├── IK Solver 计算关节角度
  │      │   ├── 输入: 目标位置 (x, y, z) + 当前关节状态
  │      │   ├── 算法: 逆运动学 (Inverse Kinematics)
  │      │   └── 输出: 7 个关节角度 [θ1...θ7]
  │      └── 输出: 关节角度序列 [{step, joints[7], gripper, duration}, ...]
  │
  └──▶ 前端: Three.js 机械臂动画
         ├── 逐帧插值关节角度 → 平滑动画
         ├── 夹爪开合动画
         ├── 物体抓取/放置物理交互
         └── 实时渲染 60fps
```

### 6.4 VLA 与 Computer Use 的本质区别

```
Computer Use (Demo 1):
  输入: 2D 截图
  输出: 离散动作
    - click(x: 347, y: 218)     ← 像素坐标, 2D
    - type("hello world")       ← 离散字符
    - press("Enter")            ← 离散按键
  动作空间: 有限, 离散, 2D
  感知维度: 2D 像素

VLA (Demo 4):
  输入: 3D 场景
  输出: 连续动作
    - joints: [0.5, -1.2, 0.8, 0.0, 0.3, -0.7, 0.1]  ← 7维连续向量
    - gripper: 0.6  (0=开, 1=闭, 连续值)              ← 连续开合度
  动作空间: 无限, 连续, 7D+
  感知维度: 3D 空间

核心差异:
  - Computer Use: "看到按钮就点" → 离散决策
  - VLA: "规划路径并控制关节" → 连续控制
  - Computer Use 的错误: 点错位置
  - VLA 的错误: 关节角度偏差 → 抓不到/碰倒物体
```

### 6.5 机械臂仿真设计

```typescript
// lib/simulation/robotArm.ts

// 7-DOF 机械臂参数定义
interface RobotArm {
  joints: Joint[7];      // 7 个关节
  gripper: number;       // 夹爪开合度 0-1
  basePosition: Vector3; // 基座位置
}

interface Joint {
  angle: number;         // 当前角度 (弧度)
  minAngle: number;      // 最小角度限制
  maxAngle: number;      // 最大角度限制
  axis: 'x' | 'y' | 'z'; // 旋转轴
  length: number;        // 连杆长度
}

// 逆运动学求解 (IK)
// 给定目标位置 (x, y, z)，计算 7 个关节角度
function solveIK(
  target: Vector3,
  currentJoints: number[7],
  armParams: RobotArm
): number[7] {
  // 使用 CCD (Cyclic Coordinate Descent) 或 FABRIK 算法
  // 迭代调整每个关节角度，使末端执行器逼近目标位置
  const iterations = 100;
  const tolerance = 0.01;
  let joints = [...currentJoints];

  for (let i = 0; i < iterations; i++) {
    // 从末端到基座依次调整每个关节
    for (let j = 6; j >= 0; j--) {
      // 计算当前末端位置
      const endPos = forwardKinematics(joints, armParams);
      // 计算关节到末端的向量
      const jointPos = getJointPosition(j, joints, armParams);
      const toEnd = Vector3.sub(endPos, jointPos);
      const toTarget = Vector3.sub(target, jointPos);
      // 计算需要旋转的角度
      const angle = Vector3.angle(toEnd, toTarget);
      // 更新关节角度
      joints[j] += clampAngle(angle, joints[j], armParams.joints[j]);
    }
    // 检查是否收敛
    const endPos = forwardKinematics(joints, armParams);
    if (Vector3.distance(endPos, target) < tolerance) break;
  }

  return joints;
}
```

### 6.6 动作规划 Agent

```typescript
// /api/vla/plan/route.ts

async function planVLAActions(instruction: string, sceneScreenshot: string) {
  // 1. VLM 理解场景
  const sceneUnderstanding = await qwenVL.analyze({
    image: sceneScreenshot,
    prompt: `分析这个3D桌面场景。描述:
             1. 桌面上有哪些物体 (颜色、形状、位置)
             2. 机械臂的当前状态 (位置、夹爪状态)
             3. 各物体的 3D 坐标估计 (以桌面中心为原点)`,
  });
  // 例: "桌面上有三个方块: 红色方块(左侧, x:-200, y:0, z:0)、
  //       蓝色方块(中央, x:0, y:0, z:0)、绿色方块(右侧, x:200, y:0, z:0)。
  //       机械臂在初始位置 (x:0, y:0, z:300)，夹爪张开。"

  // 2. DeepSeek 做动作规划
  const actionPlan = await deepSeek.chat({
    messages: [
      {
        role: "system",
        content: `你是一个机器人动作规划器。基于场景理解和用户指令，
                 生成详细的动作步骤序列。

                 输出 JSON 格式:
                 {
                   "understanding": "对指令的理解",
                   "target_object": "目标物体",
                   "source_position": [x, y, z],
                   "target_position": [x, y, z],
                   "steps": [
                     {
                       "step": 1,
                       "description": "移动到目标上方",
                       "target_pos": [x, y, z+150],
                       "gripper": "open",
                       "duration": 2000
                     },
                     ...
                   ]
                 }`,
      },
      {
        role: "user",
        content: `场景: ${sceneUnderstanding}\n指令: ${instruction}`,
      },
    ],
    responseFormat: "json",
  });

  return actionPlan;
  // 例:
  // {
  //   "understanding": "将蓝色方块移动到红色方块上方",
  //   "target_object": "蓝色方块",
  //   "source_position": [0, 0, 0],
  //   "target_position": [-200, 0, 40],
  //   "steps": [
  //     { "step": 1, "description": "移动到蓝色方块上方", "target_pos": [0, 0, 150], "gripper": "open", "duration": 2000 },
  //     { "step": 2, "description": "下降至抓取高度", "target_pos": [0, 0, 50], "gripper": "open", "duration": 1000 },
  //     { "step": 3, "description": "闭合夹爪抓取", "target_pos": [0, 0, 50], "gripper": "close", "duration": 500 },
  //     { "step": 4, "description": "抬升至安全高度", "target_pos": [0, 0, 250], "gripper": "close", "duration": 1500 },
  //     { "step": 5, "description": "移动到红色方块上方", "target_pos": [-200, 0, 250], "gripper": "close", "duration": 2000 },
  //     { "step": 6, "description": "下降至放置高度", "target_pos": [-200, 0, 80], "gripper": "close", "duration": 1000 },
  //     { "step": 7, "description": "松开夹爪", "target_pos": [-200, 0, 80], "gripper": "open", "duration": 500 }
  //   ]
  // }
}
```

### 6.7 界面设计

```
┌─────────────────────────────────────────────────────────────┐
│                       VLA Lab                                │
├──────────────────────────┬──────────────────────────────────┤
│                          │                                  │
│   3D 机械臂仿真环境       │   指令 → 动作映射                │
│   (Three.js 实时渲染)     │                                  │
│                          │   自然语言指令:                   │
│   ┌────────────────────┐ │   "把红色方块从左边拿到右边"     │
│   │                    │ │                                  │
│   │    [机械臂]        │ │   AI 理解:                      │
│   │     /|\            │ │   ┌──────────────────────────┐ │
│   │    / | \           │ │   │ 目标物体: 红色方块        │ │
│   │   /  |  \          │ │   │ 源位置: 左侧 (x:-200)    │ │
│   │  /   |   \         │ │   │ 目标位置: 右侧 (x:+200)  │ │
│   │ [基座] [桌面]      │ │   │ 抓取高度: z:50           │ │
│   │                    │ │   └──────────────────────────┘ │
│   │  红 ←红色方块      │ │                                  │
│   │  蓝 ←蓝色方块      │ │   动作序列 (关节角度):          │
│   │  绿 ←绿色方块      │ │   ┌──────────────────────────┐ │
│   │                    │ │   │ Step 1: 移动到红块上方    │ │
│   └────────────────────┘ │   │   joints:[0,-30,45,0,15, │ │
│                          │   │           -20,0]         │ │
│   鼠标拖拽旋转视角       │   │ Step 2: 下降至抓取高度    │ │
│                          │   │   joints:[0,-10,30,0,8,  │ │
│  ┌─────────────────────┐ │   │           -15,0]         │ │
│  │ 输入指令:           │ │   │ Step 3: 闭合夹爪         │ │
│  │ "把蓝色方块放到红色  │ │   │   gripper: close         │ │
│  │  方块上面"          │ │   │ Step 4: 抬起+移动到右侧  │ │
│  └─────────────────────┘ │   │   joints:[45,-20,40,0,12,│ │
│      [发送指令]          │   │            -18,0]       │ │
│                          │   │ Step 5: 放下+松开        │ │
│                          │   │   joints:[...],gripper:open│ │
│                          │   └──────────────────────────┘ │
│                          │                                  │
│                          │   [执行动作] [暂停] [重置]      │
│                          │                                  │
│                          │   与 Computer Use 对比:         │
│                          │   ┌──────────┬──────┬────────┐ │
│                          │   │ Computer │ VLA  │ 差异    │ │
│                          │   │ Use      │      │         │ │
│                          │   ├──────────┼──────┼────────┤ │
│                          │   │ 离散动作  │ 连续  │ 动作空间│ │
│                          │   │ click(x,y)│ 7维向量│ 精度   │ │
│                          │   │ type("t")│      │         │ │
│                          │   │ 2D屏幕   │ 3D空间│ 感知维度│ │
│                          │   └──────────┴──────┴────────┘ │
└──────────────────────────┴──────────────────────────────────┘
```

### 6.8 技术选型

| 模块 | 技术 | 作用 |
|------|------|------|
| 3D 渲染 | Three.js + @react-three/fiber | 机械臂 + 场景渲染 |
| 机械臂模型 | URDFLoader / 自建几何体 | 7-DOF 机械臂可视化 |
| 运动学 | IK Solver (CCD/FABRIK 算法) | 逆运动学求解关节角度 |
| 场景理解 | Qwen-VL-Max | 看场景截图理解物体位置 |
| 动作规划 | DeepSeek-V4-Flash + LangChain | 自然语言 → 语义解析 → 动作步骤 |
| 物理交互 | @react-three/cannon | 物体抓取/放置碰撞检测 |
| 动画 | @react-three/drei + useFrame | 关节插值动画 |

---

## 七、四个 Demo 的串联逻辑

```
Demo 1: Computer Use     → AI 看 2D 屏幕，做 2D 操作 (离散动作)
    │                       "AI 能操控数字界面了"
    ↓
Demo 2: Spatial Intel    → AI 看 2D 图片，理解 3D 空间 (深度感知)
    │                       "AI 能理解物理空间了"
    ↓
Demo 3: World Model      → AI 不只看当前，还预测未来 (时序推理)
    │                       "AI 能预测物理演变了"
    ↓
Demo 4: VLA             → AI 理解语言 + 3D 空间 → 生成物理动作 (连续动作)
    │                       "AI 能操控物理世界了"
    ↓
    总结: 感知层的四个维度 — 屏幕操作 / 空间理解 / 时序预测 / 物理控制
```

### 对比表格 (可在分享中展示)

| 维度 | Demo 1 | Demo 2 | Demo 3 | Demo 4 |
|------|--------|--------|--------|--------|
| **感知输入** | 2D 截图 | 2D 照片 | 视频帧序列 | 3D 场景截图 |
| **理解层次** | UI 元素位置 | 深度+空间关系 | 物理运动规律 | 物体+空间+指令 |
| **输出类型** | 离散动作 | 深度图+3D点云 | 预测帧+物理参数 | 连续关节角度 |
| **动作空间** | click(x,y) | — | — | joints[7]+gripper |
| **动作维度** | 2D | 3D (重建) | 时序 | 7D 连续 |
| **核心模型** | VLM+LLM | Depth Anything+VLM+LLM | VLM+LLM | VLM+LLM+IK |
| **对应前沿** | Claude Computer Use | World Labs | Sora/Genie 2 | RT-2/OpenVLA/π₀ |

---

## 八、技术依赖总览

```json
{
  "dependencies": {
    "next": "^14.2",
    "react": "^18.3",
    "@langchain/core": "^0.3",
    "@langchain/openai": "^0.3",
    "@langchain/community": "^0.3",
    "playwright": "^1.40",
    "three": "^0.160",
    "@react-three/fiber": "^8.15",
    "@react-three/drei": "^9.99",
    "@react-three/cannon": "^6.6",
    "framer-motion": "^11.0",
    "matter-js": "^0.19",
    "sharp": "^0.33",
    "zod": "^3.22",
    "sse-stream": "^1.0"
  },
  "devDependencies": {
    "typescript": "^5.4",
    "@types/three": "^0.160",
    "@types/matter-js": "^0.19",
    "tailwindcss": "^3.4"
  }
}
```

### 环境变量

```env
# .env.local

# VLM 视觉理解层 (主用)
QWEN_VL_API_KEY=your_qwen_vl_api_key
QWEN_VL_API_BASE=https://dashscope.aliyuncs.com/compatible-mode/v1

# LLM 推理规划层
DEEPSEEK_API_KEY=your_deepseek_api_key
DEEPSEEK_API_BASE=https://api.deepseek.com/v1

# 深度估计模型 (Demo 2 专用)
HF_API_KEY=your_huggingface_api_key
HF_API_BASE=https://api-inference.huggingface.co/models

# 可选: GPT-4o (Demo 1 坐标精度增强)
OPENAI_API_KEY=your_openai_api_key
```

---

## 九、分享结构建议

| 时间 | 模块 | 内容 | Demo |
|------|------|------|------|
| 5 min | 开场 | 为什么感知层是 Agent 的下一个突破口 | — |
| 12 min | Computer Use 原理 | Agentic Loop + Visual Grounding + 技术路线对比 | **Demo 1** 实操浏览器 |
| 10 min | 空间智能 | 2D→3D 感知 + 深度估计 + 空间推理 | **Demo 2** 深度估计+3D点云 |
| 8 min | 世界模型 | 物理规律理解 + 时序预测 + 与 Sora/Genie 的关系 | **Demo 3** 物理预测对比 |
| 10 min | VLA | 语言→动作 + 连续动作空间 + 与 Computer Use 对比 | **Demo 4** 机械臂仿真 |
| 5 min | 总结 | 感知层四维度 + 产业影响 + Q&A | — |

---

## 十、关键概念速查

| 术语 | 全称 | 说明 |
|------|------|------|
| **Computer Use** | — | AI 通过看屏幕截图+模拟鼠标键盘来操控计算机 |
| **Visual Grounding** | — | 将视觉元素映射到像素坐标的能力 |
| **VLM** | Vision-Language Model | 多模态大模型，能同时理解图像和文本 |
| **VLA** | Vision-Language-Action | 视觉-语言-动作模型，输出物理动作 |
| **IK** | Inverse Kinematics | 逆运动学，给定目标位置反推关节角度 |
| **Depth Estimation** | — | 单目深度估计，从 2D 图片推断深度信息 |
| **World Model** | — | 世界模型，学习物理规律并预测环境演变 |
| **Agentic Loop** | — | Observe-Think-Act 闭环，Agent 的基本运行模式 |
| **OmniParser** | — | 微软的屏幕解析方案，检测+描述+决策三步 |
| **NeRF** | Neural Radiance Fields | 神经辐射场，用于新视角合成 |
| **3D Gaussian Splatting** | — | 3D 高斯泼溅，另一种新视角合成技术 |
