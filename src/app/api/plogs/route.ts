import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { S3Storage } from "coze-coding-dev-sdk";

export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("plogs")
      .select("id, image_key, audio_key, raw_text, polished_text, style, font_style, emotion, entity, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      throw new Error(`查询失败: ${error.message}`);
    }

    // Generate presigned URLs for images and audio
    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: "",
      secretKey: "",
      bucketName: process.env.COZE_BUCKET_NAME,
      region: "cn-beijing",
    });

    const plogs = await Promise.all(
      (data || []).map(async (item: Record<string, unknown>) => {
        const imageUrl = await storage.generatePresignedUrl({
          key: item.image_key as string,
          expireTime: 86400,
        });

        let audioUrl: string | null = null;
        if (item.audio_key) {
          audioUrl = await storage.generatePresignedUrl({
            key: item.audio_key as string,
            expireTime: 86400,
          });
        }

        return {
          id: item.id,
          imageUrl,
          audioUrl,
          rawText: item.raw_text,
          polishedText: item.polished_text,
          style: item.style,
          fontStyle: item.font_style,
          emotion: item.emotion,
          entity: item.entity,
          createdAt: item.created_at,
        };
      })
    );

    return NextResponse.json({ plogs });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "获取列表失败";
    console.error("List plogs error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Try reading id from query params first, then from body as fallback
    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id");

    if (!id) {
      try {
        const body = await request.json();
        id = body.id;
      } catch {
        return NextResponse.json(
          { error: "请求体解析失败，请重试" },
          { status: 400 }
        );
      }
    }

    if (!id) {
      return NextResponse.json(
        { error: "请提供要删除的记录 ID" },
        { status: 400 }
      );
    }

    // First get the record to find S3 keys
    const client = getSupabaseClient();
    const { data: record, error: fetchError } = await client
      .from("plogs")
      .select("image_key, audio_key")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`查询失败: ${fetchError.message}`);
    }

    if (record) {
      // Delete from S3
      const storage = new S3Storage({
        endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
        accessKey: "",
        secretKey: "",
        bucketName: process.env.COZE_BUCKET_NAME,
        region: "cn-beijing",
      });

      const imageKey = (record as Record<string, unknown>).image_key as string;
      const audioKey = (record as Record<string, unknown>).audio_key as string | null;

      if (imageKey) {
        await storage.deleteFile({ fileKey: imageKey }).catch(() => {});
      }
      if (audioKey) {
        await storage.deleteFile({ fileKey: audioKey }).catch(() => {});
      }

      // Delete from database
      const { error: deleteError } = await client
        .from("plogs")
        .delete()
        .eq("id", id);

      if (deleteError) {
        throw new Error(`删除失败: ${deleteError.message}`);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "删除失败";
    console.error("Delete plog error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
