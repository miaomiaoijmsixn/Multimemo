import { NextRequest, NextResponse } from "next/server";
import { S3Storage } from "coze-coding-dev-sdk";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function POST(request: NextRequest) {
  try {
    const {
      imageBase64,
      audioBase64,
      rawText,
      polishedText,
      style,
      fontStyle,
      emotion,
    } = await request.json();

    if (!imageBase64) {
      return NextResponse.json(
        { error: "请提供图片数据" },
        { status: 400 }
      );
    }

    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: "",
      secretKey: "",
      bucketName: process.env.COZE_BUCKET_NAME,
      region: "cn-beijing",
    });

    // Upload image
    const imgBase64Data = imageBase64.replace(
      /^data:image\/\w+;base64,/,
      ""
    );
    const imgBuffer = Buffer.from(imgBase64Data, "base64");
    const imageKey = await storage.uploadFile({
      fileContent: imgBuffer,
      fileName: `plogs/plog_${Date.now()}.png`,
      contentType: "image/png",
    });

    // Upload audio (if provided)
    let audioKey: string | null = null;
    if (audioBase64) {
      const audBase64Data = audioBase64.replace(
        /^data:audio\/\w+;base64,/,
        ""
      );
      const audBuffer = Buffer.from(audBase64Data, "base64");
      audioKey = await storage.uploadFile({
        fileContent: audBuffer,
        fileName: `plogs/audio_${Date.now()}.wav`,
        contentType: "audio/wav",
      });
    }

    // Save metadata to database
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("plogs")
      .insert({
        image_key: imageKey,
        audio_key: audioKey,
        raw_text: rawText || null,
        polished_text: polishedText || null,
        style: style || "cute",
        font_style: fontStyle || "literary",
        emotion: emotion || null,
      })
      .select("id")
      .single();

    if (error) {
      throw new Error(`保存到数据库失败: ${error.message}`);
    }

    // Generate download URL
    const downloadUrl = await storage.generatePresignedUrl({
      key: imageKey,
      expireTime: 86400,
    });

    return NextResponse.json({
      id: data.id,
      imageKey,
      audioKey,
      downloadUrl,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "保存失败";
    console.error("Save plog error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
