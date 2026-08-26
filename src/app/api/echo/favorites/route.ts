import { NextResponse } from "next/server";
import { S3Storage } from "coze-coding-dev-sdk";
import { getSupabaseClient } from "@/storage/database/supabase-client";

interface EchoCardRow {
  id: string;
  type: string;
  title: string;
  body: string;
  source_plog_id: string;
  source_entity: string | null;
  source_date: string | null;
  source_image_key: string | null;
  liked: boolean;
  disliked: boolean;
  favorited: boolean;
  created_at: string;
}

export async function GET() {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("echo_cards")
      .select("*")
      .eq("favorited", true)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`查询收藏失败: ${error.message}`);
    }

    const rows = (data || []) as EchoCardRow[];

    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: "",
      secretKey: "",
      bucketName: process.env.COZE_BUCKET_NAME,
      region: "cn-beijing",
    });

    const cards = await Promise.all(
      rows.map(async (row) => {
        let sourceImageUrl = "";

        if (row.source_image_key) {
          try {
            sourceImageUrl = await storage.generatePresignedUrl({
              key: row.source_image_key,
              expireTime: 86400,
            });
          } catch {
            sourceImageUrl = "";
          }
        }

        return {
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          sourcePlogId: row.source_plog_id,
          sourceEntity: row.source_entity,
          sourceDate: row.source_date,
          sourceImageUrl,
          liked: row.liked,
          disliked: row.disliked,
          favorited: row.favorited,
        };
      })
    );

    return NextResponse.json({ cards });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "查询收藏失败";
    console.warn("Echo favorites error:", message);
    return NextResponse.json({ cards: [] });
  }
}
