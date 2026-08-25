import { NextRequest, NextResponse } from "next/server";
import { LLMClient, S3Storage, Config, HeaderUtils } from "coze-coding-dev-sdk";
import { getSupabaseClient } from "@/storage/database/supabase-client";

const ECHO_PROMPT = `你是"回响"功能的内容生成助手。你会看到用户最近保存的一些记忆片段（每条包含：编号 id、日期、地点或实体、心情、记录下的文字内容）。请基于这些记忆，生成 3~5 张"回响卡片"，帮用户从不同角度重新看见这些记忆。

卡片类型（type）：
- insight：从某条记忆里流露出的状态，给出简短的情绪洞察和一句贴心的建议
- story：从记忆中出现的人、物、地点，联想到一个相关的典故、传说或小故事
- media：根据记忆的氛围或心情，推荐一部相关的电影、书籍或一首歌，并说明为什么合适

规则：
1. 每张卡片必须准确对应一条记忆的 id（写进 sourcePlogId 字段），禁止编造不存在的 id
2. title 不超过 12 个字，body 控制在 60~100 字，语气自然温柔，像朋友在说话，不要说教
3. 三种卡片类型尽量都覆盖到，不要全部是同一种类型
4. 只输出 JSON 数组本身，不要任何多余文字、解释或 markdown 代码块标记
5. 数组每个元素的格式：{"type":"insight|story|media","title":"...","body":"...","sourcePlogId":"..."}`;

interface EchoPlogSource {
  id: string;
  createdAt: string;
  entity: string | null;
  emotion: string | null;
  text: string;
  imageUrl: string;
}

interface RawCard {
  type?: string;
  title?: string;
  body?: string;
  sourcePlogId?: string;
}

function parseCards(raw: string): RawCard[] {
  const trimmed = raw.trim().replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  const start = trimmed.indexOf("[");
  const end = trimmed.lastIndexOf("]");

  if (start === -1 || end === -1 || end < start) {
    return [];
  }

  try {
    const parsed = JSON.parse(trimmed.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from("plogs")
      .select("id, image_key, raw_text, polished_text, emotion, entity, created_at")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      throw new Error(`查询失败: ${error.message}`);
    }

    const rows = (data || []) as Record<string, unknown>[];

    if (rows.length === 0) {
      return NextResponse.json({ cards: [] });
    }

    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: "",
      secretKey: "",
      bucketName: process.env.COZE_BUCKET_NAME,
      region: "cn-beijing",
    });

    const sources: EchoPlogSource[] = await Promise.all(
      rows.map(async (row) => {
        const imageUrl = await storage.generatePresignedUrl({
          key: row.image_key as string,
          expireTime: 86400,
        });

        return {
          id: row.id as string,
          createdAt: row.created_at as string,
          entity: (row.entity as string) || null,
          emotion: (row.emotion as string) || null,
          text: ((row.polished_text as string) || (row.raw_text as string) || "").slice(0, 120),
          imageUrl,
        };
      })
    );

    const usableSources = sources.filter((s) => s.text.trim().length > 0);

    if (usableSources.length === 0) {
      return NextResponse.json({ cards: [] });
    }

    const memoryList = usableSources
      .map((s) => `[${s.id}] ${s.createdAt.slice(0, 10)} | ${s.entity || "未知地点"} | ${s.emotion || "无心情记录"} | ${s.text}`)
      .join("\n");

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const llmClient = new LLMClient(config, customHeaders);

    const res = await llmClient.invoke(
      [
        { role: "system", content: ECHO_PROMPT },
        { role: "user", content: memoryList },
      ],
      {
        model: "doubao-seed-2-0-lite-260215",
        temperature: 0.7,
      }
    );

    const rawCards = parseCards(res.content || "");
    const sourceMap = new Map(usableSources.map((s) => [s.id, s]));

    const cards = rawCards
      .map((c, idx) => {
        const source = c.sourcePlogId ? sourceMap.get(c.sourcePlogId) : undefined;

        if (!source || !c.title || !c.body) {
          return null;
        }

        const type = c.type === "story" || c.type === "media" ? c.type : "insight";

        return {
          id: `${source.id}-${idx}`,
          type,
          title: c.title.slice(0, 20),
          body: c.body.slice(0, 200),
          sourcePlogId: source.id,
          sourceDate: source.createdAt,
          sourceEntity: source.entity,
          sourceImageUrl: source.imageUrl,
          sourceText: source.text,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    return NextResponse.json({ cards });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "生成回响失败";
    console.warn("Echo generation error:", message);
    return NextResponse.json({ cards: [] });
  }
}
