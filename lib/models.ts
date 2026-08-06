import { ChatOpenAI } from '@langchain/openai';

const bailianBase =
  process.env.BAILIAN_API_BASE ||
  'https://dashscope.aliyuncs.com/compatible-mode/v1';
const bailianKey = process.env.BAILIAN_API_KEY || '';

export function createVLM(): ChatOpenAI {
  return new ChatOpenAI({
    model: process.env.VLM_MODEL_NAME || 'qwen3.8-max',
    apiKey: bailianKey,
    configuration: { baseURL: bailianBase },
    temperature: 0.7,
    maxTokens: 2000,
  });
}

export function createLLM(): ChatOpenAI {
  return new ChatOpenAI({
    model: process.env.LLM_MODEL_NAME || 'qwen3.7-plus',
    apiKey: bailianKey,
    configuration: { baseURL: bailianBase },
    temperature: 0.3,
    maxTokens: 2000,
  });
}

export function createLLMWithJson(): ChatOpenAI {
  return new ChatOpenAI({
    model: process.env.LLM_MODEL_NAME || 'qwen3.7-plus',
    apiKey: bailianKey,
    configuration: { baseURL: bailianBase },
    temperature: 0.3,
    maxTokens: 2000,
    modelKwargs: { response_format: { type: 'json_object' } },
  });
}
