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

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new ASRClient(config, customHeaders);

    const result = await client.recognize({
      uid: "plog-user",
      ...(audioUrl ? { url: audioUrl } : { base64Data: audioBase64 }),
    });

    return NextResponse.json({
      text: result.text,
      duration: result.duration,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "语音识别失败";
    console.error("ASR error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
