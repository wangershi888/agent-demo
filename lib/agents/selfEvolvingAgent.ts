import { createDeepAgent } from 'deepagents';
import { tool } from 'langchain';
import { z } from 'zod';
import { createLLM, createLLMWithJson } from '@/lib/models';
import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { safeParseJsonResponse } from '@/lib/utils';

export interface Reflection {
  id: string;
  taskType: string;
  failureReason: string;
  lesson: string;
  timestamp: number;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  steps: string;
  toolSequence: string[];
  successCount: number;
  createdAt: number;
}

export interface TaskRecord {
  task: string;
  steps: number;
  success: boolean;
  toolCalls: string[];
  timestamp: number;
}

export interface EvolutionState {
  reflections: Reflection[];
  skills: Skill[];
  promptVersion: number;
  taskHistory: TaskRecord[];
}

const agentMemory: EvolutionState = {
  reflections: [],
  skills: [],
  promptVersion: 1,
  taskHistory: [],
};

let currentSystemPrompt = '';

const BASE_PROMPT = `你是一个自我进化的任务执行 Agent。你的目标是高效完成用户任务。

工作流程：
1. 调用 search_web 搜索相关信息
2. 调用 read_page 阅读关键页面
3. 调用 analyze_data 分析提取的数据
4. 调用 create_comparison 生成对比结果
5. 调用 done 完成任务

原则：
- 尽量用最少的步骤完成任务
- 搜索时使用精确的关键词
- 只阅读最相关的页面
- 直接提取关键信息，避免冗余分析`;

function buildPromptWithEvolution(): string {
  let prompt = BASE_PROMPT;

  if (agentMemory.reflections.length > 0) {
    const reflectionText = agentMemory.reflections
      .map((r, i) => `${i + 1}. ${r.lesson}`)
      .join('\n');
    prompt += `\n\n## 历史经验教训（从过去执行中学到）\n${reflectionText}`;
  }

  if (agentMemory.skills.length > 0) {
    const skillText = agentMemory.skills
      .map((s) => `【${s.name}】${s.description}\n步骤: ${s.steps}`)
      .join('\n\n');
    prompt += `\n\n## 已积累技能库（可参考复用）\n${skillText}`;
  }

  return prompt;
}

async function reflectOnRun(
  task: string,
  toolCalls: string[],
  stepCount: number,
  success: boolean
): Promise<Reflection | null> {
  const llm = createLLMWithJson();
  const response = await llm.invoke([
    new SystemMessage({
      content: `你是一个自我反思模块。分析 Agent 的执行过程，提取可复用的经验教训。

如果执行成功但步骤较多，反思如何更高效。
如果执行失败，反思失败原因和改进方法。

输出 JSON: { "failureReason": "问题描述", "lesson": "下次应该..." }
lesson 应该是具体可执行的建议。`,
    }),
    new HumanMessage({
      content: `任务: ${task}\n工具调用序列: ${toolCalls.join(' → ')}\n总步骤: ${stepCount}\n成功: ${success}`,
    }),
  ]);

  const parsed = safeParseJsonResponse(response.content.toString());
  if (parsed.ok && parsed.data) {
    return {
      id: `ref_${Date.now()}`,
      taskType: task.substring(0, 30),
      failureReason: parsed.data.failureReason || '',
      lesson: parsed.data.lesson || '',
      timestamp: Date.now(),
    };
  }
  return null;
}

async function extractSkill(
  task: string,
  toolCalls: string[]
): Promise<Skill | null> {
  const llm = createLLMWithJson();
  const response = await llm.invoke([
    new SystemMessage({
      content: `从成功的 Agent 执行轨迹中提取可复用技能。
输出 JSON: { "name": "技能名称", "description": "适用场景描述", "steps": "执行步骤概述", "toolSequence": ["工具调用序列"] }`,
    }),
    new HumanMessage({
      content: `任务: ${task}\n工具调用序列: ${toolCalls.join(' → ')}`,
    }),
  ]);

  const parsed = safeParseJsonResponse(response.content.toString());
  if (parsed.ok && parsed.data) {
    return {
      id: `skill_${Date.now()}`,
      name: parsed.data.name || '',
      description: parsed.data.description || '',
      steps: parsed.data.steps || '',
      toolSequence: parsed.data.toolSequence || toolCalls,
      successCount: 1,
      createdAt: Date.now(),
    };
  }
  return null;
}

async function evolveSystemPrompt(
  recentHistory: TaskRecord[]
): Promise<string> {
  const llm = createLLM();
  const response = await llm.invoke([
    new SystemMessage({
      content: `你是一个 Prompt 优化器。分析 Agent 最近的执行表现，优化系统 prompt。

要求：
1. 保留有效的指导
2. 针对低效模式添加具体改进建议
3. 注入从经验中学到的最佳实践
4. 保持简洁

输出优化后的完整 system prompt。`,
    }),
    new HumanMessage({
      content: `当前 prompt:\n${currentSystemPrompt || BASE_PROMPT}\n\n最近执行记录:\n${JSON.stringify(recentHistory.map(h => ({ task: h.task, steps: h.steps, success: h.success })))}`,
    }),
  ]);
  return response.content.toString();
}

export function getEvolutionState(): EvolutionState {
  return {
    reflections: [...agentMemory.reflections],
    skills: [...agentMemory.skills],
    promptVersion: agentMemory.promptVersion,
    taskHistory: [...agentMemory.taskHistory],
  };
}

export function resetEvolution(): void {
  agentMemory.reflections = [];
  agentMemory.skills = [];
  agentMemory.promptVersion = 1;
  agentMemory.taskHistory = [];
  currentSystemPrompt = '';
}

export interface EvolutionStep {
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

export async function* runSelfEvolvingAgent(
  task: string
): AsyncGenerator<EvolutionStep> {
  currentSystemPrompt = buildPromptWithEvolution();
  let stepCount = 0;
  const toolCalls: string[] = [];
  let taskSuccess = false;

  const searchWebTool = tool(
    async ({ query }) => {
      const llm = createLLM();
      const response = await llm.invoke([
        new SystemMessage({
          content: `你是一个搜索引擎模拟器。根据搜索关键词返回 5 条相关结果。每条包含标题、URL和摘要。格式清晰。`,
        }),
        new HumanMessage({ content: `搜索: ${query}` }),
      ]);
      return response.content.toString();
    },
    {
      name: 'search_web',
      description: '搜索网络获取相关信息，返回搜索结果列表',
      schema: z.object({ query: z.string().describe('搜索关键词') }),
    }
  );

  const readPageTool = tool(
    async ({ url }) => {
      const llm = createLLM();
      const response = await llm.invoke([
        new SystemMessage({
          content: `你是一个网页内容提取器。模拟读取指定 URL 的页面内容，返回关键信息（项目名、star数、功能特点、技术栈等）。简洁提取，不超过 200 字。`,
        }),
        new HumanMessage({ content: `读取页面: ${url}` }),
      ]);
      return response.content.toString();
    },
    {
      name: 'read_page',
      description: '读取指定网页内容，提取关键信息',
      schema: z.object({ url: z.string().describe('要读取的页面 URL') }),
    }
  );

  const analyzeDataTool = tool(
    async ({ data, question }) => {
      const llm = createLLM();
      const response = await llm.invoke([
        new SystemMessage({
          content: `你是一个数据分析助手。根据提供的数据回答问题。简洁回答。`,
        }),
        new HumanMessage({ content: `数据:\n${data}\n\n问题: ${question}` }),
      ]);
      return response.content.toString();
    },
    {
      name: 'analyze_data',
      description: '分析提取的数据，回答特定问题',
      schema: z.object({
        data: z.string().describe('要分析的数据'),
        question: z.string().describe('要回答的问题'),
      }),
    }
  );

  const createComparisonTool = tool(
    async ({ items, criteria }) => {
      const llm = createLLM();
      const response = await llm.invoke([
        new SystemMessage({
          content: `你是一个对比分析专家。根据给定项目和标准生成简洁的对比表格。`,
        }),
        new HumanMessage({ content: `项目:\n${items}\n\n对比标准: ${criteria}` }),
      ]);
      return response.content.toString();
    },
    {
      name: 'create_comparison',
      description: '生成项目对比分析',
      schema: z.object({
        items: z.string().describe('要对比的项目数据'),
        criteria: z.string().describe('对比标准'),
      }),
    }
  );

  const doneTool = tool(
    async ({ summary }) => {
      taskSuccess = true;
      return `任务完成: ${summary}`;
    },
    {
      name: 'done',
      description: '标记任务完成',
      schema: z.object({ summary: z.string().describe('任务完成总结') }),
    }
  );

  const agent = await createDeepAgent({
    model: createLLM(),
    tools: [searchWebTool, readPageTool, analyzeDataTool, createComparisonTool, doneTool],
    systemPrompt: currentSystemPrompt,
  });

  const stream = await (agent as any).stream(
    {
      messages: [{ role: 'user', content: task }],
    },
    { streamMode: 'values' }
  );

  for await (const state of stream) {
    const messages: any[] = (state as any).messages || [];
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg) continue;

    const msgType = lastMsg._getType();

    if (msgType === 'ai' && lastMsg.tool_calls && lastMsg.tool_calls.length > 0) {
      for (const tc of lastMsg.tool_calls) {
        stepCount++;
        toolCalls.push(tc.name);
        const aiContent = typeof lastMsg.content === 'string'
          ? lastMsg.content
          : Array.isArray(lastMsg.content)
            ? lastMsg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')
            : '';

        yield {
          step: stepCount,
          type: 'action',
          thinking: aiContent || `调用工具: ${tc.name}`,
          action: `${tc.name}(${JSON.stringify(tc.args).substring(0, 80)})`,
        };
      }
    } else if (msgType === 'tool') {
      const toolName = (lastMsg as any).name || '';
      const toolContent = typeof lastMsg.content === 'string'
        ? lastMsg.content
        : Array.isArray(lastMsg.content)
          ? lastMsg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')
          : '';

      yield {
        step: stepCount,
        type: 'action',
        result: `[${toolName}] ${toolContent.substring(0, 200)}`,
      };

      if (toolName === 'done') break;
    }

    if (stepCount >= 30) break;
  }

  const prevAvgSteps = agentMemory.taskHistory.length > 0
    ? agentMemory.taskHistory.reduce((sum, h) => sum + h.steps, 0) / agentMemory.taskHistory.length
    : stepCount;
  const efficiencyGain = prevAvgSteps > 0
    ? Math.round(((prevAvgSteps - stepCount) / prevAvgSteps) * 100)
    : 0;

  agentMemory.taskHistory.push({
    task,
    steps: stepCount,
    success: taskSuccess,
    toolCalls,
    timestamp: Date.now(),
  });

  if (!taskSuccess || stepCount > 5) {
    const reflection = await reflectOnRun(task, toolCalls, stepCount, taskSuccess);
    if (reflection) {
      agentMemory.reflections.push(reflection);
      yield {
        step: stepCount + 1,
        type: 'reflection',
        reflection,
      };
    }
  }

  if (taskSuccess) {
    const skill = await extractSkill(task, toolCalls);
    if (skill) {
      const existing = agentMemory.skills.find(s => s.name === skill.name);
      if (existing) {
        existing.successCount++;
      } else {
        agentMemory.skills.push(skill);
      }
      yield {
        step: stepCount + 2,
        type: 'skill',
        skill,
      };
    }
  }

  if (agentMemory.taskHistory.length >= 2 && agentMemory.taskHistory.length % 2 === 0) {
    const newPrompt = await evolveSystemPrompt(agentMemory.taskHistory.slice(-4));
    if (newPrompt && newPrompt.length > 50) {
      currentSystemPrompt = newPrompt;
      agentMemory.promptVersion++;
      yield {
        step: stepCount + 3,
        type: 'prompt_evolution',
        newPrompt: newPrompt.substring(0, 300),
      };
    }
  }

  yield {
    step: stepCount + 4,
    type: 'done',
    performance: { steps: stepCount, success: taskSuccess, efficiencyGain },
  };
}
