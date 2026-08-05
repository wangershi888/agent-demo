import { NextRequest } from 'next/server';
import { planVLAActions } from '@/lib/agents/vlaAgent';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const { instruction, sceneImage } = (await req.json()) as {
    instruction: string;
    sceneImage: string;
  };

  if (!instruction || !sceneImage) {
    return Response.json(
      { error: 'instruction and sceneImage are required' },
      { status: 400 }
    );
  }

  try {
    const plan = await planVLAActions(instruction, sceneImage);
    return Response.json(plan);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
