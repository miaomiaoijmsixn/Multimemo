import { NextRequest, NextResponse } from "next/server";
import { S3Storage, LLMClient, Config } from "coze-coding-dev-sdk";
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
      entity,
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

    // Extract entity if not provided: use VLM to understand the image + LLM to extract core entity
    let finalEntity = entity || null;
    if (!finalEntity && rawText) {
      try {
        const config = new Config();
        const llmClient = new LLMClient(config);

        const messages = [
          {
            role: "user" as const,
            content: [
              {
                type: "text" as const,
                text: `分析这张图片和用户描述，提取出最能代表这个记忆的核心实体（一个具体的名词，如"草莓"、"五月天演唱会"、"落日"、"咖啡"等）。只返回实体名称，不超过10个字，不要有任何额外解释。\n\n用户描述：${rawText}`,
              },
              {
                type: "image_url" as const,
                image_url: {
                  url: `data:image/png;base64,${imgBase64Data}`,
                  detail: "high" as const,
                },
              },
            ],
          },
        ];

        const response = await llmClient.invoke(messages, {
          model: "doubao-seed-2-0-lite-260215",
          temperature: 0.3,
        });

        finalEntity = response.content?.trim() || null;
        if (finalEntity && finalEntity.length > 20) {
          finalEntity = finalEntity.slice(0, 20);
        }
      } catch (extractErr) {
        console.error("Entity extraction error:", extractErr);
        // Non-critical: proceed without entity if extraction fails
      }
    }

    // Generate emotion if not provided
    let finalEmotion = emotion || null;
    if (!finalEmotion && (polishedText || rawText)) {
      try {
        const config2 = new Config();
        const llmClient2 = new LLMClient(config2);
        const emotionResponse = await llmClient2.invoke(
          [
            { role: "system", content: "根据用户提供的文字内容，用一个简洁的情绪标签概括（不超过5个字，如'开心''感动''怀念''治愈'等）。只返回标签，不要解释。" },
            { role: "user", content: polishedText || rawText },
          ],
          { model: "doubao-seed-2-0-lite-260215", temperature: 0.3 }
        );
        finalEmotion = emotionResponse.content?.trim() || null;
        if (finalEmotion && finalEmotion.length > 10) {
          finalEmotion = finalEmotion.slice(0, 10);
        }
      } catch (emotionErr) {
        console.error("Emotion generation error:", emotionErr);
      }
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
        emotion: finalEmotion,
        entity: finalEntity,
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
      entity: finalEntity,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "保存失败";
    console.error("Save plog error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}