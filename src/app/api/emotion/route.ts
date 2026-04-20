import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

const EMOTION_PROMPT = `你是一个情绪分析助手。根据以下文案内容，生成一个不超过5个字的中文情绪标签，类似微信状态。只输出标签本身，不要任何解释、标点或前缀。
可选参考：开心、emo了、美滋滋、无聊、感动、期待、想念、治愈、释然、小确幸、心花怒放、有点丧、温暖、自由、随性等。但不必局限于这些，根据文案内容自由发挥。`;

export async function POST(request: NextRequest) {
  try {
    const { text } = await request.json();

    if (!text || !text.trim()) {
      return NextResponse.json({ emotion: "随性" });
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    const res = await client.invoke(
      [
        { role: "system", content: EMOTION_PROMPT },
        { role: "user", content: text },
      ],
      {
        model: "doubao-seed-2-0-lite-260215",
        temperature: 0.3,
      }
    );

    const emotion = (res.content || "").trim().replace(/[「」""''。，！？\s]/g, "").slice(0, 5) || "随性";
    return NextResponse.json({ emotion });
  } catch (error: unknown) {
    console.error("Emotion error:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ emotion: "随性" });
  }
}
