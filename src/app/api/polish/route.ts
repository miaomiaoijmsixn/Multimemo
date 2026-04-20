import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

/* ── 文本风格提示词（按顺序：萌萌哒、搞笑女、淡淡的、文艺b） ── */

const TEXT_STYLE_PROMPTS: Record<string, string> = {
  cute: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：萌系可爱风格，可适当使用颜文字。
输出要求：
1. 修正语音识别的错误和口语化表达
2. 每个句子都要另起一行，每行不超过16字
2. 只输出润色后的文字，不要任何解释或前缀`,

  funny: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：网感无厘头抽象风格，语调带点吐槽感、自嘲、用搞笑消解负面情绪，适当加入网感梗、谐音梗，一本正经的胡说八道
输出要求：
1. 修正语音识别的错误和口语化表达
2. 每个句子都要另起一行，每行不超过16字
2. 只输出润色后的文字，不要任何解释或前缀`,

  light: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：简约现代风格。语言简洁有力、直白表达，去掉多余修饰，像社交媒体的精炼文案。
输出要求：
1. 修正语音识别的错误和口语化表达
2. 每个句子都要另起一行，每行不过12字
2. 只输出润色后的文字，不要任何解释或前缀`,

  literary: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：郭敬明文艺风，善用意象、情感和心理感受描写细腻。
输出要求：
1. 修正语音识别的错误和口语化表达
2. 每个句子都要另起一行，每行不超过16字
2. 只输出润色后的文字，不要任何解释或前缀`,
};

export async function POST(request: NextRequest) {
  try {
    const { text, style = "cute" } = await request.json();

    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: "请提供需要润色的文字" },
        { status: 400 }
      );
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    const systemPrompt = TEXT_STYLE_PROMPTS[style] || TEXT_STYLE_PROMPTS.cute;

    const messages = [
      { role: "system" as const, content: systemPrompt },
      {
        role: "user" as const,
        content: `请润色以下语音转写文字：\n\n${text}`,
      },
    ];

    // Use streaming for SSE response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const llmStream = client.stream(messages, {
            model: "doubao-seed-2-0-lite-260215",
            temperature: 0.8,
          });

          for await (const chunk of llmStream) {
            const content = chunk.content;
            if (content) {
              const data = typeof content === "string" ? content : String(content);
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ text: data })}\n\n`)
              );
            }
          }
          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
          controller.close();
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : "LLM 流式输出错误";
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "润色失败";
    console.error("Polish error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
