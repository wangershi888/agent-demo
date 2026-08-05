import { createVLM } from '@/lib/models';
import { HumanMessage } from '@langchain/core/messages';
import { safeParseJsonResponse } from '@/lib/utils';

export interface DepthEstimationResult {
  gridData: number[][];
  sceneDescription: string;
  gridCols: number;
  gridRows: number;
}

const DEPTH_PROMPT = `分析这张图片的深度信息。

请将图片划分为 12列×8行 的网格，对每个格子评估其深度值：
- 0 = 离镜头最近
- 9 = 离镜头最远

你需要输出 JSON 格式（不要包含 markdown 代码块标记）：
{
  "grid": [
    [第1行12个深度值, 用逗号分隔],
    [第2行12个深度值],
    ...共8行
  ],
  "description": "简要描述场景中的主要物体及其空间深度关系，100字以内"
}

注意：
- grid 是 8行×12列 的二维数组
- 每个值是 0-9 的整数
- 前景物体深度值小(0-2)，中景(3-5)，背景(6-9)
- 天空、远处墙壁等深度值最大
- 桌面、地面等水平面从近到远深度递增`;

export async function estimateDepth(
  imageBase64: string
): Promise<DepthEstimationResult> {
  const vlm = createVLM();

  const response = await vlm.invoke([
    new HumanMessage({
      content: [
        { type: 'text', text: DEPTH_PROMPT },
        {
          type: 'image_url',
          image_url: { url: `data:image/png;base64,${imageBase64}` },
        },
      ],
    }),
  ]);

  const rawText = response.content.toString();
  const parsed = safeParseJsonResponse(rawText);

  const gridCols = 12;
  const gridRows = 8;

  if (parsed.ok && parsed.data?.grid) {
    const grid: number[][] = parsed.data.grid;
    const normalizedGrid: number[][] = [];

    for (let r = 0; r < gridRows; r++) {
      const row: number[] = [];
      const rawRow = grid[r] || [];
      for (let c = 0; c < gridCols; c++) {
        const val = rawRow[c];
        row.push(typeof val === 'number' ? Math.max(0, Math.min(9, val)) : 5);
      }
      normalizedGrid.push(row);
    }

    return {
      gridData: normalizedGrid,
      sceneDescription: parsed.data.description || '场景分析不可用',
      gridCols,
      gridRows,
    };
  }

  return {
    gridData: Array.from({ length: gridRows }, () =>
      Array.from({ length: gridCols }, () => 5)
    ),
    sceneDescription: `深度分析解析失败，使用默认值。原始返回: ${rawText.substring(0, 300)}`,
    gridCols,
    gridRows,
  };
}
