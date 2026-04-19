import { NextRequest, NextResponse } from "next/server";
import { S3Storage } from "coze-coding-dev-sdk";

export async function POST(request: NextRequest) {
  try {
    const { imageBase64, fileName } = await request.json();

    if (!imageBase64) {
      return NextResponse.json(
        { error: "请提供图片数据" },
        { status: 400 }
      );
    }

    // Decode base64 to buffer
    const base64Data = imageBase64.replace(
      /^data:image\/\w+;base64,/,
      ""
    );
    const buffer = Buffer.from(base64Data, "base64");

    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: "",
      secretKey: "",
      bucketName: process.env.COZE_BUCKET_NAME,
      region: "cn-beijing",
    });

    const safeName = fileName || `plog_${Date.now()}.png`;
    const key = await storage.uploadFile({
      fileContent: buffer,
      fileName: safeName,
      contentType: "image/png",
    });

    const downloadUrl = await storage.generatePresignedUrl({
      key,
      expireTime: 86400,
    });

    return NextResponse.json({
      key,
      downloadUrl,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "保存失败";
    console.error("Save plog error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
