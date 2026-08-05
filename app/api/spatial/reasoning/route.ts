import { NextRequest } from 'next/server';
import { createVLM, createLLM } from '@/lib/models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const { image, question, sceneDescription } = (await req.json()) as {
    image: string;
    question: string;
    sceneDescription?: string;
  };

  if (!image || !question) {
    return Response.json({ error: 'image and question are required' }, { status: 400 });
  }

  try {
    const vlm = createVLM();
    const llm = createLLM();

    const vlmResponse = await vlm.invoke([
      new HumanMessage({
        content: [
          {
            type: 'text',
            text: `仔细分析这张图片中的空间关系。对于每个物体，描述它的位置（左/中/右、前/中/后景）、大小和与其他物体的距离关系。${sceneDescription ? `之前的初步分析: ${sceneDescription}` : ''}`,
          },
          {
            type: 'image_url',
            image_url: { url: `data:image/png;base64,${image}` },
          },
        ],
      }),
    ]);
    const spatialAnalysis = vlmResponse.content.toString();

    const llmResponse = await llm.invoke([
      new SystemMessage({
        content: `你是一个空间推理助手。基于以下视觉分析结果，回答用户的空间相关问题。回答要具体、有依据，指出你判断的依据。

视觉分析结果:
${spatialAnalysis}`,
      }),
      new HumanMessage({ content: question }),
    ]);

    return Response.json({
      answer: llmResponse.content.toString(),
      spatialAnalysis,
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
