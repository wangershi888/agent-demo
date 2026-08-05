import { chromium, type Browser, type Page } from 'playwright';
import { createVLM } from '@/lib/models';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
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

你需要分析当前截图，理解页面内容，然后决定下一步操作。

你必须输出 JSON 格式（不要包含 markdown 代码块标记）：
{
  "observation": "描述你在截图中看到的内容，包括可见的UI元素、文本、按钮位置等",
  "thinking": "分析当前状态，推理下一步应该做什么，以及为什么",
  "action": {
    "tool": "操作名称",
    "params": { 操作参数 }
  },
  "is_complete": false
}

可用操作：
1. click: 点击坐标 { "tool": "click", "params": { "x": 数字, "y": 数字 } }
2. type: 输入文本 { "tool": "type", "params": { "text": "文本内容" } }
3. scroll: 滚动页面 { "tool": "scroll", "params": { "dy": 数字 } }  dy正数向下，负数向上
4. press_key: 按键 { "tool": "press_key", "params": { "key": "Enter" } }  支持: Enter, Tab, Escape, Backspace
5. wait: 等待 { "tool": "wait", "params": { "ms": 1000 } }
6. navigate: 导航 { "tool": "navigate", "params": { "url": "https://..." } }
7. done: 任务完成 { "tool": "done", "params": { "summary": "任务完成总结" } }

注意：
- 截图分辨率为 1280x720，坐标范围 x:0-1280, y:0-720
- 每次只执行一个操作
- 如果页面正在加载，使用 wait 等待
- 任务完成后必须调用 done 操作
- 坐标要尽量精确，基于截图中元素的实际位置`;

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

    const vlm = createVLM();
    const history: { action: string; result: string }[] = [];
    let step = 0;
    let isComplete = false;

    while (!isComplete && step < 25) {
      step++;
      const screenshot = (await page.screenshot()).toString('base64');

      const historyText =
        history.length > 0
          ? history
              .map((h, i) => `Step ${i + 1}: ${h.action} → ${h.result}`)
              .join('\n')
          : '（无历史操作）';

      const userMessage = new HumanMessage({
        content: [
          {
            type: 'text',
            text: `${SYSTEM_PROMPT}\n\n用户任务: ${task}\n\n已执行的操作历史:\n${historyText}\n\n请分析当前截图并输出下一步操作的 JSON。`,
          },
          {
            type: 'image_url',
            image_url: { url: `data:image/png;base64,${screenshot}` },
          },
        ],
      });

      const response = await vlm.invoke([userMessage]);
      const rawText = response.content.toString();
      const parsed = safeParseJsonResponse(rawText);

      let observation = '';
      let thinking = '';
      let action: { tool: string; params: any } = { tool: 'wait', params: { ms: 1000 } };
      let actionResult = '';

      if (parsed.ok && parsed.data) {
        observation = parsed.data.observation || '';
        thinking = parsed.data.thinking || '';
        action = parsed.data.action || { tool: 'wait', params: { ms: 1000 } };
        isComplete = parsed.data.is_complete === true || action.tool === 'done';
      } else {
        thinking = `模型返回解析失败: ${parsed.error}\n原始返回: ${rawText.substring(0, 500)}`;
        action = { tool: 'wait', params: { ms: 1000 } };
      }

      const startTime = Date.now();

      try {
        switch (action.tool) {
          case 'click': {
            const { x, y } = action.params;
            await page.mouse.click(x, y);
            await page.waitForTimeout(1000);
            actionResult = `已点击 (${x}, ${y})`;
            break;
          }
          case 'type': {
            const { text } = action.params;
            await page.keyboard.type(text, { delay: 50 });
            await page.waitForTimeout(500);
            actionResult = `已输入: "${text}"`;
            break;
          }
          case 'scroll': {
            const { dy = 300 } = action.params;
            await page.mouse.wheel(0, dy);
            await page.waitForTimeout(800);
            actionResult = `已滚动 dy=${dy}`;
            break;
          }
          case 'press_key': {
            const { key } = action.params;
            await page.keyboard.press(key);
            await page.waitForTimeout(800);
            actionResult = `已按键: ${key}`;
            break;
          }
          case 'wait': {
            const { ms = 1000 } = action.params;
            await page.waitForTimeout(ms);
            actionResult = `已等待 ${ms}ms`;
            break;
          }
          case 'navigate': {
            const { url } = action.params;
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
            await page.waitForTimeout(2000);
            actionResult = `已导航到 ${url}`;
            break;
          }
          case 'done': {
            actionResult = action.params?.summary || '任务完成';
            isComplete = true;
            break;
          }
          default:
            actionResult = `未知操作: ${action.tool}`;
        }
      } catch (e) {
        actionResult = `执行错误: ${(e as Error).message}`;
      }

      const duration = Date.now() - startTime;
      history.push({
        action: `${action.tool}(${JSON.stringify(action.params)})`,
        result: actionResult,
      });

      yield {
        step,
        screenshot,
        observation,
        thinking,
        action,
        actionResult: `${actionResult} (${duration}ms)`,
        isComplete,
        model: 'qwen-vl-max',
      };
    }

    if (!isComplete) {
      yield {
        step: step + 1,
        screenshot: '',
        observation: '',
        thinking: '已达到最大步数限制 (25步)，任务自动终止',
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
