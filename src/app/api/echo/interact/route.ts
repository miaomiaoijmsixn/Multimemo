import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

type Action = "like" | "dislike" | "favorite";

export async function POST(request: NextRequest) {
  try {
    const { id, action } = (await request.json()) as { id?: string; action?: string };

    if (!id) {
      return NextResponse.json({ error: "缺少卡片 id" }, { status: 400 });
    }

    if (action !== "like" && action !== "dislike" && action !== "favorite") {
      return NextResponse.json({ error: "action 参数不合法" }, { status: 400 });
    }

    const client = getSupabaseClient();
    const { data: row, error: fetchError } = await client
      .from("echo_cards")
      .select("liked, disliked, favorited")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`查询失败: ${fetchError.message}`);
    }

    if (!row) {
      return NextResponse.json({ error: "卡片不存在" }, { status: 404 });
    }

    const current = row as { liked: boolean; disliked: boolean; favorited: boolean };
    let update: Partial<typeof current>;

    const act: Action = action;
    if (act === "like") {
      update = { liked: !current.liked, disliked: false };
    } else if (act === "dislike") {
      update = { disliked: !current.disliked, liked: false };
    } else {
      update = { favorited: !current.favorited };
    }

    const { data: updated, error: updateError } = await client
      .from("echo_cards")
      .update(update)
      .eq("id", id)
      .select("liked, disliked, favorited")
      .single();

    if (updateError) {
      throw new Error(`更新失败: ${updateError.message}`);
    }

    return NextResponse.json(updated);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "操作失败";
    console.error("Echo interact error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
