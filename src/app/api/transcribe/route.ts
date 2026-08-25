import { NextRequest, NextResponse } from "next/server";
import { ASRClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

export async function POST(request: NextRequest) {
  try {
    const { audioBase64, audioUrl } = await request.json();

    if (!audioBase64 && !audioUrl) {
      return NextResponse.json(
        { error: "请提供音频数据 (audioBase64 或 audioUrl)" },
        { status: 400 }
      );
    }

    // Strip data URI prefix if present (e.g. "data:audio/wav;base64,")
    const rawBase64 = audioBase64.replace(/^data:audio\/[^;]+;base64,/, "");

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new ASRClient(config, customHeaders);

    const result = await client.recognize({
      uid: "plog-user",
      ...(audioUrl ? { url: audioUrl } : { base64Data: rawBase64 }),
    });

    return NextResponse.json({
      text: result.text,
      duration: result.duration,
    });
  } catch (error: unknown) {
    const upstreamStatus =
      (error as { response?: { status?: number }; status?: number })
        ?.response?.status ??
      (error as { status?: number })?.status;
    const message =
      error instanceof Error ? error.message : "语音识别失败";

    // 语音识别服务额度不足（上游返回 402），不是代码 bug，给出可理解的提示
    if (upstreamStatus === 402 || message.includes("402")) {
      console.warn("ASR quota exhausted:", message);
      return NextResponse.json(
        { error: "语音识别服务额度已用完，请稍后再试" },
        { status: 402 }
      );
    }

    console.error("ASR error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
