import { createVLM, createLLMWithJson } from '@/lib/models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { safeParseJsonResponse } from '@/lib/utils';

export interface WorldModelPrediction {
  vlmAnalysis: string;
  physicsParams: {
    gravity: number;
    restitution: number;
    friction: number;
  };
  predictionDescription: string;
  confidencePerFrame: number[];
  reasoning: string;
}

export async function predictWorldModel(
  frames: string[],
  scenario: string
): Promise<WorldModelPrediction> {
  const vlm = createVLM();
  const llm = createLLMWithJson();

  const vlmMessage = new HumanMessage({
    content: [
      {
        type: 'text',
        text: `你是一个物理场景分析专家。以下是 ${frames.length} 帧物理模拟的连续截图（按时间顺序排列）。

请仔细分析这些帧中的物理现象：
1. 画面中有哪些物体？它们的颜色、形状、大小
2. 物体的运动轨迹和速度变化
3. 观察到的物理规律（重力、碰撞、弹性、摩擦等）
4. 物体的运动趋势预测

场景类型: ${scenario}

请详细描述你的分析。`,
      },
      ...frames.map(
        (f) =>
          ({
            type: 'image_url',
            image_url: { url: `data:image/png;base64,${f}` },
          }) as any
      ),
    ],
  });

  const vlmResponse = await vlm.invoke([vlmMessage]);
  const vlmAnalysis = vlmResponse.content.toString();

  const llmResponse = await llm.invoke([
    new SystemMessage({
      content: `你是一个物理引擎参数推断器。基于视觉分析结果，推断物理参数并预测后续运动。

你必须输出 JSON 格式：
{
  "physicsParams": {
    "gravity": 数字(0-2, 1=标准重力),
    "restitution": 数字(0-1, 弹性系数),
    "friction": 数字(0-1, 摩擦系数)
  },
  "predictionDescription": "对后续4帧运动的文字预测描述",
  "confidencePerFrame": [数字, 数字, 数字, 数字],
  "reasoning": "物理推理过程，解释为什么做出这些预测"
}

注意：
- gravity: 0=无重力, 0.5=弱重力, 1=标准重力(9.8m/s²), 2=强重力
- restitution: 0=完全非弹性, 0.5=中等弹性, 1=完全弹性
- confidencePerFrame: 每帧的预测置信度(0-1)，应该递减（越远预测越不确定）
- reasoning: 要体现对物理规律的理解`,
    }),
    new HumanMessage({
      content: `视觉分析结果:\n${vlmAnalysis}\n\n场景类型: ${scenario}\n\n请推断物理参数并预测后续运动。`,
    }),
  ]);

  const parsed = safeParseJsonResponse(llmResponse.content.toString());

  if (parsed.ok && parsed.data) {
    const d = parsed.data;
    return {
      vlmAnalysis,
      physicsParams: {
        gravity: d.physicsParams?.gravity ?? 1,
        restitution: d.physicsParams?.restitution ?? 0.6,
        friction: d.physicsParams?.friction ?? 0.1,
      },
      predictionDescription: d.predictionDescription || '预测不可用',
      confidencePerFrame: d.confidencePerFrame || [0.9, 0.75, 0.6, 0.45],
      reasoning: d.reasoning || '推理过程不可用',
    };
  }

  return {
    vlmAnalysis,
    physicsParams: { gravity: 1, restitution: 0.6, friction: 0.1 },
    predictionDescription: 'LLM 返回解析失败，使用默认参数',
    confidencePerFrame: [0.9, 0.75, 0.6, 0.45],
    reasoning: `原始返回: ${llmResponse.content.toString().substring(0, 500)}`,
  };
}
