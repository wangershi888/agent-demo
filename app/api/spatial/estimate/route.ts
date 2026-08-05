import { NextRequest } from 'next/server';
import { estimateDepth } from '@/lib/depth/estimator';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const { image } = (await req.json()) as { image: string };

  if (!image) {
    return Response.json({ error: 'image is required' }, { status: 400 });
  }

  try {
    const result = await estimateDepth(image);
    return Response.json(result);
  } catch (e) {
    return Response.json(
      { error: (e as Error).message },
      { status: 500 }
    );
  }
}
