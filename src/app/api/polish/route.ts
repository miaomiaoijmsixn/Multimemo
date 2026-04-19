import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

const STYLE_PROMPTS: Record<string, string> = {
  playful: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：童趣手写风格。语言活泼可爱、带有童真感，可以用简单的比喻、拟人手法，像小朋友在画画本上写日记。
输出要求：
1. 修正语音识别的错误和口语化表达
2. 润色为30-80字的短文
3. 保留用户想表达的核心内容
4. 只输出润色后的文字，不要任何解释或前缀`,

  literary: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：文艺清新风格。语言细腻优雅、有诗意感，用词考究但不过度矫饰，像在写一首小诗或散文片段。
输出要求：
1. 修正语音识别的错误和口语化表达
2. 润色为30-80字的短文
3. 保留用户想表达的核心内容
4. 只输出润色后的文字，不要任何解释或前缀`,

  modern: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：简约现代风格。语言简洁有力、直白表达，去掉多余修饰，像社交媒体的精炼文案。
输出要求：
1. 修正语音识别的错误和口语化表达
2. 润色为20-60字的短文
3. 保留用户想表达的核心内容
4. 只输出润色后的文字，不要任何解释或前缀`,

  vintage: `你是一个帮助用户写图片日记的文案助手。用户会对一张照片录音，你需要将语音转写的原始文字进行润色。
风格要求：复古胶片风格。语言怀旧温暖、有年代感，像老照片背面的手写备注，带着淡淡的回忆味道。
输出要求：
1. 修正语音识别的错误和口语化表达
2. 润色为30-80字的短文
3. 保留用户想表达的核心内容
4. 只输出润色后的文字，不要任何解释或前缀`,
};

export async function POST(request: NextRequest) {
  try {
    const { text, style = "playful" } = await request.json();

    if (!text || !text.trim()) {
      return NextResponse.json(
        { error: "请提供需要润色的文字" },
        { status: 400 }
      );
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    const systemPrompt =
      STYLE_PROMPTS[style] || STYLE_PROMPTS.playful;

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
            if (chunk.content) {
              const data = chunk.content.toString();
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
