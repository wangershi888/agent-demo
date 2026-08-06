import { NextRequest } from 'next/server';
import { runSelfEvolvingAgent, getEvolutionState, resetEvolution } from '@/lib/agents/selfEvolvingAgent';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const { task, action } = (await req.json()) as {
    task?: string;
    action?: string;
  };

  if (action === 'reset') {
    resetEvolution();
    return Response.json({ ok: true, message: '进化记忆已重置' });
  }

  if (action === 'state') {
    return Response.json(getEvolutionState());
  }

  if (!task) {
    return Response.json({ error: 'task is required' }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: any) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        send({ type: 'start', task });

        for await (const step of runSelfEvolvingAgent(task)) {
          send(step);
        }

        send({ type: 'complete', state: getEvolutionState() });
      } catch (e) {
        send({ type: 'error', error: (e as Error).message });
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
