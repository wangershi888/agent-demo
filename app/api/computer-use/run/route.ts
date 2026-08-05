import { NextRequest } from 'next/server';
import { runComputerUseAgent } from '@/lib/agents/computerUseAgent';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { task, url = 'https://github.com' } = body as {
    task: string;
    url?: string;
  };

  if (!task) {
    return Response.json({ error: 'task is required' }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (type: string, data: any) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type, ...data })}\n\n`)
        );
      };

      try {
        sendEvent('start', { task, url });

        for await (const step of runComputerUseAgent(task, url)) {
          sendEvent('step', { step });
          if (step.isComplete) {
            sendEvent('done', { step });
            break;
          }
        }
      } catch (e) {
        sendEvent('error', { message: (e as Error).message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
