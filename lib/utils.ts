export function parseJsonResponse(text: string): any {
  const cleaned = text
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim();
  return JSON.parse(cleaned);
}

export function safeParseJsonResponse(text: string): { ok: boolean; data?: any; error?: string } {
  try {
    return { ok: true, data: parseJsonResponse(text) };
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return { ok: true, data: JSON.parse(match[0]) };
      } catch (e) {
        return { ok: false, error: `JSON parse failed: ${(e as Error).message}` };
      }
    }
    return { ok: false, error: 'No JSON found in response' };
  }
}
