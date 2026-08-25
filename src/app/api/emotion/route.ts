import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

const EMOTION_PROMPT = `你是一个情绪分析助手。根据以下文案内容，生成一句不超过6个字的中文心情短语，会被手写在一张拍立得照片的日期旁边，像随手写的小注脚，不是正式的情绪标签。

要求：
1. 说话的口气，像自己随口念叨一句，不要用书面语或抽象词
2. 优先用具体、生活化的说法，而不是笼统的情绪词
参考语气（不要照抄，按内容发挥）：美滋滋、有点想哭、笑不活了、太治愈了、有点小emo、爽到了、好幸福啊、想哭一下、开心一整天、废了废了、被暖到了
3. 只输出短语本身，不要任何解释、标点、引号或前缀`;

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
        temperature: 0.5,
      }
    );

    const emotion = (res.content || "").trim().replace(/[「」""''。，！？\s]/g, "").slice(0, 6) || "随性";
    return NextResponse.json({ emotion });
  } catch (error: unknown) {
    console.error("Emotion error:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ emotion: "随性" });
  }
}
