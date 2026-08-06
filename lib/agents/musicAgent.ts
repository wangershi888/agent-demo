import { createDeepAgent } from 'deepagents';
import { tool } from 'langchain';
import { z } from 'zod';
import { createLLM, createLLMWithJson } from '@/lib/models';
import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { safeParseJsonResponse } from '@/lib/utils';

export interface MusicAnalysis {
  style: string;
  mood: string;
  instruments: string[];
  tempo: string;
  enhancedPrompt: string;
  reasoning: string;
}

export interface MusicGenerationResult {
  analysis: MusicAnalysis;
  audioUrl: string;
  lyrics?: string;
}

function getDashScopeBase(): string {
  const base = process.env.BAILIAN_API_BASE || 'https://dashscope.aliyuncs.com/compatible-mode/v1';
  return base.replace('/compatible-mode/v1', '/api/v1');
}

export async function analyzeMusicPrompt(
  prompt: string,
  isInstrumental: boolean
): Promise<{ analysis: MusicAnalysis; audioUrl: string }> {
  const analyzeTool = tool(
    async ({ userPrompt, instrumental }) => {
      const llm = createLLMWithJson();
      const response = await llm.invoke([
        new SystemMessage({
          content: `你是一个音乐制作专家。分析用户的音乐创作需求，并生成增强后的提示词。

输出 JSON 格式：
{
  "style": "音乐风格（如民谣、摇滚、电子、古风等）",
  "mood": "情绪基调（如温暖、伤感、热血、宁静等）",
  "instruments": ["主要乐器1", "主要乐器2"],
  "tempo": "节奏描述（如慢板、中板、快板）",
  "enhancedPrompt": "增强后的英文+中文混合提示词，更详细地描述音乐风格、乐器、节奏和情绪",
  "reasoning": "分析过程说明"
}

注意：
- enhancedPrompt 应该比原始提示词更具体，包含乐器、节奏、情绪、场景等细节
- 如果用户已经提供了足够详细的描述，可以适度优化而非完全重写
- 纯音乐模式下，enhancedPrompt 不应包含人声相关描述`,
        }),
        new HumanMessage({
          content: `用户输入: ${userPrompt}\n纯音乐模式: ${instrumental ? '是' : '否'}\n请分析并生成增强提示词。`,
        }),
      ]);
      return response.content.toString();
    },
    {
      name: 'analyze_music_prompt',
      description: '分析用户的音乐创作需求，生成增强后的提示词',
      schema: z.object({
        userPrompt: z.string().describe('用户的音乐描述'),
        instrumental: z.boolean().describe('是否为纯音乐模式'),
      }),
    }
  );

  const generateMusicTool = tool(
    async ({ enhancedPrompt, lyrics, gender, instrumental }) => {
      const apiKey = process.env.BAILIAN_API_KEY || '';
      const musicModel = process.env.MUSIC_MODEL_NAME || 'fun-music-v1';
      const baseUrl = getDashScopeBase();
      const url = `${baseUrl}/services/audio/music/generation`;

      const input: Record<string, any> = {};

      if (instrumental) {
        input.prompt = enhancedPrompt;
        input.is_instrumental = true;
      } else if (lyrics) {
        input.lyrics = lyrics;
        input.gender = gender;
      } else {
        input.prompt = enhancedPrompt;
        input.gender = gender;
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: musicModel,
          input,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        if (res.status === 403 || res.status === 401) {
          return `错误: Fun-Music 模型尚未开通。请前往百炼控制台 > 模型广场 > fun-music-v1 申请开通后使用。原始错误: ${errText.substring(0, 200)}`;
        }
        return `错误: 音乐生成 API 错误 (${res.status}): ${errText.substring(0, 200)}`;
      }

      const data = await res.json();
      const audioUrl = data?.output?.audio?.url;

      if (!audioUrl) {
        return `错误: 音乐生成 API 未返回音频 URL`;
      }

      return audioUrl;
    },
    {
      name: 'generate_music',
      description: '调用 Fun-Music 模型生成音乐',
      schema: z.object({
        enhancedPrompt: z.string().describe('增强后的音乐提示词'),
        lyrics: z.string().optional().describe('自定义歌词（可选）'),
        gender: z.enum(['male', 'female']).describe('声音性别'),
        instrumental: z.boolean().describe('是否为纯音乐'),
      }),
    }
  );

  const agent = await createDeepAgent({
    model: createLLM(),
    tools: [analyzeTool, generateMusicTool],
    systemPrompt: '你是一个音乐制作助手。请先调用 analyze_music_prompt 分析用户的音乐需求，然后调用 generate_music 生成音乐。',
  });

  const result = await agent.invoke({
    messages: [{
      role: 'user',
      content: `请为以下需求生成音乐: ${prompt}${isInstrumental ? '（纯音乐模式）' : ''}`,
    }],
  });

  const messages: any[] = (result as any).messages || [];
  let analysis: MusicAnalysis = {
    style: '未知',
    mood: '未知',
    instruments: [],
    tempo: '中板',
    enhancedPrompt: prompt,
    reasoning: '',
  };
  let audioUrl = '';

  for (const msg of messages) {
    if (msg._getType && msg._getType() === 'tool' && msg.name === 'analyze_music_prompt') {
      const parsed = safeParseJsonResponse(msg.content.toString());
      if (parsed.ok && parsed.data) {
        const d = parsed.data;
        analysis = {
          style: d.style || '未知',
          mood: d.mood || '未知',
          instruments: d.instruments || [],
          tempo: d.tempo || '中板',
          enhancedPrompt: d.enhancedPrompt || prompt,
          reasoning: d.reasoning || '',
        };
      }
    }
    if (msg._getType && msg._getType() === 'tool' && msg.name === 'generate_music') {
      const content = msg.content.toString();
      if (!content.startsWith('错误')) {
        audioUrl = content;
      } else {
        throw new Error(content);
      }
    }
  }

  if (!audioUrl) {
    throw new Error('未能生成音乐');
  }

  return { analysis, audioUrl };
}

export async function generateMusic(
  prompt: string,
  lyrics: string,
  gender: 'male' | 'female',
  isInstrumental: boolean
): Promise<MusicGenerationResult> {
  const result = await analyzeMusicPrompt(
    lyrics || prompt,
    isInstrumental
  );

  return {
    analysis: result.analysis,
    audioUrl: result.audioUrl,
    lyrics: lyrics || undefined,
  };
}
