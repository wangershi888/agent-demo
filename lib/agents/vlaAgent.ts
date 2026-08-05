import { createVLM, createLLMWithJson } from '@/lib/models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { safeParseJsonResponse } from '@/lib/utils';

export interface VLAActionStep {
  step: number;
  description: string;
  targetPos: [number, number, number];
  gripper: 'open' | 'close';
  duration: number;
}

export interface VLAPlan {
  understanding: string;
  targetObject: string;
  sourcePosition: [number, number, number];
  targetPosition: [number, number, number];
  steps: VLAActionStep[];
}

export async function planVLAActions(
  instruction: string,
  sceneImage: string
): Promise<VLAPlan> {
  const vlm = createVLM();
  const llm = createLLMWithJson();

  const vlmResponse = await vlm.invoke([
    new HumanMessage({
      content: [
        {
          type: 'text',
          text: `分析这个 3D 桌面场景的截图。请描述：
1. 桌面上有哪些物体（颜色、形状、位置）
2. 机械臂的当前状态
3. 各物体的大致 3D 坐标（以桌面中心为原点，x: 左负右正，y: 上正下负，z: 前负后正，单位为像素）

请尽量准确地给出每个物体的坐标。`,
        },
        {
          type: 'image_url',
          image_url: { url: `data:image/png;base64,${sceneImage}` },
        },
      ],
    }),
  ]);
  const sceneUnderstanding = vlmResponse.content.toString();

  const llmResponse = await llm.invoke([
    new SystemMessage({
      content: `你是一个机器人动作规划器 (VLA: Vision-Language-Action)。

基于场景理解和用户指令，生成详细的机械臂动作步骤序列。

输出 JSON 格式：
{
  "understanding": "对指令和场景的理解",
  "targetObject": "要操作的物体名称",
  "sourcePosition": [x, y, z],
  "targetPosition": [x, y, z],
  "steps": [
    {
      "step": 1,
      "description": "步骤描述",
      "targetPos": [x, y, z],
      "gripper": "open" | "close",
      "duration": 毫秒数
    }
  ]
}

规划原则：
1. 先移动到目标物体上方 (z+150)
2. 下降至抓取高度 (z约30-50)
3. 闭合夹爪抓取
4. 抬升至安全高度 (z+200)
5. 水平移动到目标位置上方
6. 下降至放置高度
7. 松开夹爪
8. 抬升回安全高度

坐标范围: x: -250 到 250, y: -100 到 100, z: 0 到 400
桌面高度 z=0，物体在桌面上 z 约 0-40`,
    }),
    new HumanMessage({
      content: `场景分析:\n${sceneUnderstanding}\n\n用户指令: ${instruction}\n\n请生成动作规划。`,
    }),
  ]);

  const parsed = safeParseJsonResponse(llmResponse.content.toString());

  if (parsed.ok && parsed.data) {
    const d = parsed.data;
    return {
      understanding: d.understanding || '',
      targetObject: d.targetObject || '',
      sourcePosition: d.sourcePosition || [0, 0, 0],
      targetPosition: d.targetPosition || [0, 0, 0],
      steps: (d.steps || []).map((s: any, i: number) => ({
        step: s.step || i + 1,
        description: s.description || '',
        targetPos: s.targetPos || [0, 0, 0],
        gripper: s.gripper || 'open',
        duration: s.duration || 1500,
      })),
    };
  }

  return {
    understanding: `LLM 解析失败: ${parsed.error}`,
    targetObject: '',
    sourcePosition: [0, 0, 0],
    targetPosition: [0, 0, 0],
    steps: [],
  };
}
