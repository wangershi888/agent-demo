import { NextRequest } from 'next/server';
import { generateMusic } from '@/lib/agents/musicAgent';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const { prompt, lyrics, gender, isInstrumental } = (await req.json()) as {
    prompt: string;
    lyrics: string;
    gender: 'male' | 'female';
    isInstrumental: boolean;
  };

  if (!prompt && !lyrics) {
    return Response.json(
      { error: 'prompt 或 lyrics 至少需要提供一个' },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        send({
          type: 'step',
          step: 1,
          thinking: `正在通过 DeepAgent 分析音乐创作需求并生成音乐... ${
            isInstrumental ? '纯音乐模式' : lyrics ? '自定义歌词模式' : '提示词模式'
          }`,
          model: 'qwen3.7-plus',
        });

        const result = await generateMusic(prompt, lyrics, gender, isInstrumental);

        send({
          type: 'step',
          step: 2,
          observation: `风格: ${result.analysis.style} | 情绪: ${result.analysis.mood} | 乐器: ${result.analysis.instruments.join(', ')} | 节奏: ${result.analysis.tempo}`,
          thinking: result.analysis.reasoning,
          action: `增强提示词: ${result.analysis.enhancedPrompt.substring(0, 100)}...`,
          model: 'qwen3.7-plus',
        });

        send({
          type: 'done',
          step: 3,
          audioUrl: result.audioUrl,
          analysis: result.analysis,
        });
      } catch (e) {
        send({
          type: 'error',
          error: (e as Error).message,
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
