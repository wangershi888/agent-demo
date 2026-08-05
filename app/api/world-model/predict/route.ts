import { NextRequest } from 'next/server';
import { predictWorldModel } from '@/lib/agents/worldModelAgent';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const { frames, scenario } = (await req.json()) as {
    frames: string[];
    scenario: string;
  };

  if (!frames || frames.length < 2) {
    return Response.json(
      { error: '至少需要 2 帧截图' },
      { status: 400 }
    );
  }

  try {
    const prediction = await predictWorldModel(frames, scenario);
    return Response.json(prediction);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
