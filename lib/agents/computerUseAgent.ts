import { chromium, type Browser, type Page } from 'playwright';
import { createDeepAgent } from 'deepagents';
import { tool } from 'langchain';
import { z } from 'zod';
import { createVLM } from '@/lib/models';
import { safeParseJsonResponse } from '@/lib/utils';

export interface ComputerUseStep {
  step: number;
  screenshot: string;
  observation: string;
  thinking: string;
  action: { tool: string; params: any };
  actionResult: string;
  isComplete: boolean;
  model: string;
}

const SYSTEM_PROMPT = `你是一个 Computer Use Agent，通过操控浏览器来完成用户的任务。

你有以下工具可用：
- take_screenshot: 截取当前浏览器画面
- click: 点击指定坐标 (x, y)
- type: 输入文本 (text)
- scroll: 滚动页面 (dy, 正数向下负数向上)
- press_key: 按键 (key, 支持: Enter, Tab, Escape, Backspace)
- wait: 等待指定毫秒 (ms)
- navigate: 导航到指定 URL (url)
- done: 任务完成 (summary)

工作流程：
1. 先调用 take_screenshot 查看当前页面
2. 分析页面内容，决定下一步操作
3. 执行操作后再次 take_screenshot 查看结果
4. 重复直到任务完成，调用 done

注意：
- 截图分辨率为 1280x720，坐标范围 x:0-1280, y:0-720
- 每次只执行一个操作
- 如果页面正在加载，使用 wait 等待
- 任务完成后必须调用 done 操作`;

export async function* runComputerUseAgent(
  task: string,
  startUrl: string
): AsyncGenerator<ComputerUseStep> {
  let browser: Browser | null = null;

  try {
    browser = await chromium.launch({ headless: true, channel: 'chrome' });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(startUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);

    let stepCount = 0;
    let lastScreenshot = '';
    let isComplete = false;

    const takeScreenshotTool = tool(
      async () => {
        const screenshot = (await page.screenshot()).toString('base64');
        lastScreenshot = screenshot;
        return `截图已完成，页面分辨率为 1280x720。请分析截图内容并决定下一步操作。`;
      },
      {
        name: 'take_screenshot',
        description: '截取当前浏览器画面，返回页面截图。调用此工具后你可以看到当前页面的内容。',
        schema: z.object({}),
      }
    );

    const clickTool = tool(
      async ({ x, y }) => {
        await page.mouse.click(x, y);
        await page.waitForTimeout(1000);
        return `已点击坐标 (${x}, ${y})`;
      },
      {
        name: 'click',
        description: '在指定坐标点击鼠标。坐标范围 x:0-1280, y:0-720',
        schema: z.object({
          x: z.number().describe('横坐标 0-1280'),
          y: z.number().describe('纵坐标 0-720'),
        }),
      }
    );

    const typeTool = tool(
      async ({ text }) => {
        await page.keyboard.type(text, { delay: 50 });
        await page.waitForTimeout(500);
        return `已输入文本: "${text}"`;
      },
      {
        name: 'type',
        description: '在当前焦点位置输入文本',
        schema: z.object({
          text: z.string().describe('要输入的文本内容'),
        }),
      }
    );

    const scrollTool = tool(
      async ({ dy }) => {
        await page.mouse.wheel(0, dy);
        await page.waitForTimeout(800);
        return `已滚动 ${dy > 0 ? '向下' : '向上'} ${Math.abs(dy)} 像素`;
      },
      {
        name: 'scroll',
        description: '滚动页面，dy 为正数向下滚动，负数向上滚动',
        schema: z.object({
          dy: z.number().describe('滚动距离，正数向下，负数向上'),
        }),
      }
    );

    const pressKeyTool = tool(
      async ({ key }) => {
        await page.keyboard.press(key);
        await page.waitForTimeout(800);
        return `已按键: ${key}`;
      },
      {
        name: 'press_key',
        description: '按下键盘按键，支持: Enter, Tab, Escape, Backspace',
        schema: z.object({
          key: z.string().describe('按键名称'),
        }),
      }
    );

    const waitTool = tool(
      async ({ ms }) => {
        await page.waitForTimeout(ms);
        return `已等待 ${ms}ms`;
      },
      {
        name: 'wait',
        description: '等待指定时间',
        schema: z.object({
          ms: z.number().describe('等待毫秒数'),
        }),
      }
    );

    const navigateTool = tool(
      async ({ url }) => {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(2000);
        return `已导航到 ${url}`;
      },
      {
        name: 'navigate',
        description: '导航到指定 URL',
        schema: z.object({
          url: z.string().describe('目标 URL'),
        }),
      }
    );

    const doneTool = tool(
      async ({ summary }) => {
        isComplete = true;
        return `任务完成: ${summary}`;
      },
      {
        name: 'done',
        description: '标记任务完成，并提供完成总结',
        schema: z.object({
          summary: z.string().describe('任务完成总结'),
        }),
      }
    );

    const vlm = createVLM();
    const agent = await createDeepAgent({
      model: vlm,
      tools: [takeScreenshotTool, clickTool, typeTool, scrollTool, pressKeyTool, waitTool, navigateTool, doneTool],
      systemPrompt: SYSTEM_PROMPT,
    });

    const stream = await (agent as any).stream(
      {
        messages: [{ role: 'user', content: `用户任务: ${task}\n\n请先调用 take_screenshot 查看当前页面，然后逐步完成任务。` }],
      },
      { streamMode: 'values' }
    );

    for await (const state of stream) {
      const messages: any[] = (state as any).messages || [];
      const lastMsg = messages[messages.length - 1];

      if (!lastMsg) continue;

      const msgType = lastMsg._getType();

      if (msgType === 'ai' && lastMsg.tool_calls && lastMsg.tool_calls.length > 0) {
        for (const tc of lastMsg.tool_calls) {
          stepCount++;
          const aiContent = typeof lastMsg.content === 'string'
            ? lastMsg.content
            : Array.isArray(lastMsg.content)
              ? lastMsg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')
              : '';

          yield {
            step: stepCount,
            screenshot: lastScreenshot,
            observation: '',
            thinking: aiContent || `调用工具: ${tc.name}`,
            action: { tool: tc.name, params: tc.args },
            actionResult: '',
            isComplete: false,
            model: 'qwen3.8-max',
          };
        }
      } else if (msgType === 'tool') {
        const toolName = (lastMsg as any).name || '';
        const toolContent = typeof lastMsg.content === 'string'
          ? lastMsg.content
          : Array.isArray(lastMsg.content)
            ? lastMsg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('')
            : '';

        yield {
          step: stepCount,
          screenshot: toolName === 'take_screenshot' ? lastScreenshot : lastScreenshot,
          observation: '',
          thinking: '',
          action: { tool: toolName, params: {} },
          actionResult: toolContent,
          isComplete: toolName === 'done',
          model: 'tool',
        };
      }

      if (isComplete || stepCount >= 50) break;
    }

    if (!isComplete) {
      yield {
        step: stepCount + 1,
        screenshot: lastScreenshot,
        observation: '',
        thinking: '已达到最大步数限制，任务自动终止',
        action: { tool: 'done', params: {} },
        actionResult: '达到步数上限',
        isComplete: true,
        model: 'system',
      };
    }
  } finally {
    if (browser) await browser.close();
  }
}
