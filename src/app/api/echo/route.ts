import { NextRequest, NextResponse } from "next/server";
import { LLMClient, S3Storage, Config, HeaderUtils } from "coze-coding-dev-sdk";
import { getSupabaseClient } from "@/storage/database/supabase-client";

const CARD_TYPES = ["insight", "story", "media", "food", "spot", "event"] as const;
type CardType = (typeof CARD_TYPES)[number];

const ECHO_PROMPT = `你是"回响"功能的内容生成助手。你会看到用户最近保存的一些记忆片段（每条包含：编号 id、日期、地点或实体、心情、记录下的文字内容）。请基于这些记忆，生成 3~6 张"回响卡片"，帮用户从不同角度重新看见这些记忆。

卡片类型（type）：
- insight：从某条记忆里流露出的状态，给出简短的情绪洞察和一句贴心的建议
- story：从记忆中出现的人、物、地点，联想到一个相关的典故、传说或小故事
- media：根据记忆的氛围或心情，推荐一部相关的电影、书籍或一首歌，并说明为什么合适
- food：根据记忆里出现的地点或氛围，联想到一类适合的吃喝玩乐去处（说"这类地方"、"这种氛围的店"，不要编造具体店名或地址）
- spot：根据记忆里的地点或心情，联想到一类适合去走走的景点或去处（同样只说类型/氛围，不编造具体名称）
- event：根据记忆的氛围，联想到"最近这类展览/演出/活动通常会有"，语气是提醒和启发，不要编造具体的展览名、时间或地点，因为你并不知道当下真实在办的活动

规则：
1. 每张卡片必须准确对应一条记忆的 id（写进 sourcePlogId 字段），禁止编造不存在的 id
2. title 不超过 12 个字，body 控制在 60~100 字，语气自然温柔，像朋友在说话，不要说教
3. 六种卡片类型尽量覆盖多种，不要全部集中在一两种类型
4. food / spot / event 三类禁止提供任何具体的真实店名、地址、展览名或日期，只能给方向性、氛围性的建议，避免误导用户当真
5. 只输出 JSON 数组本身，不要任何多余文字、解释或 markdown 代码块标记
6. 数组每个元素的格式：{"type":"insight|story|media|food|spot|event","title":"...","body":"...","sourcePlogId":"..."}`;

interface EchoPlogSource {
  id: string;
  createdAt: string;
  entity: string | null;
  emotion: string | null;
  text: string;
  imageKey: string;
}

interface RawCard {
  type?: string;
  title?: string;
  body?: string;
  sourcePlogId?: string;
}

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

async function mapRowsToCards(rows: EchoCardRow[], storage: InstanceType<typeof S3Storage>) {
  return Promise.all(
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
}

export async function GET(request: NextRequest) {
  try {
    const client = getSupabaseClient();
    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: "",
      secretKey: "",
      bucketName: process.env.COZE_BUCKET_NAME,
      region: "cn-beijing",
    });

    const { data: existingRows, error: existingError } = await client
      .from("echo_cards")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (existingError) {
      throw new Error(`查询回响卡片失败: ${existingError.message}`);
    }

    const { data: plogRows, error: plogsError } = await client
      .from("plogs")
      .select("id, image_key, raw_text, polished_text, emotion, entity, created_at")
      .order("created_at", { ascending: false })
      .limit(20);

    if (plogsError) {
      throw new Error(`查询记忆失败: ${plogsError.message}`);
    }

    const plogList = (plogRows || []) as Record<string, unknown>[];
    const sources: EchoPlogSource[] = plogList
      .map((row) => ({
        id: row.id as string,
        createdAt: row.created_at as string,
        entity: (row.entity as string) || null,
        emotion: (row.emotion as string) || null,
        text: ((row.polished_text as string) || (row.raw_text as string) || "").slice(0, 120),
        imageKey: row.image_key as string,
      }))
      .filter((s) => s.text.trim().length > 0);

    const existing = (existingRows || []) as EchoCardRow[];
    const newestCardTime = existing[0] ? new Date(existing[0].created_at).getTime() : 0;
    const newestPlogTime = sources[0] ? new Date(sources[0].createdAt).getTime() : 0;

    let allRows = existing;

    // 只有在有新记忆（比已有卡片更晚）时才重新生成，避免每次刷新都重复生成
    if (sources.length > 0 && (existing.length === 0 || newestPlogTime > newestCardTime)) {
      const memoryList = sources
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
      const sourceMap = new Map(sources.map((s) => [s.id, s]));

      const toInsert = rawCards
        .map((c) => {
          const source = c.sourcePlogId ? sourceMap.get(c.sourcePlogId) : undefined;

          if (!source || !c.title || !c.body) {
            return null;
          }

          const type: CardType = (CARD_TYPES as readonly string[]).includes(c.type || "")
            ? (c.type as CardType)
            : "insight";

          return {
            type,
            title: c.title.slice(0, 20),
            body: c.body.slice(0, 200),
            source_plog_id: source.id,
            source_entity: source.entity,
            source_date: source.createdAt,
            source_image_key: source.imageKey,
          };
        })
        .filter((c): c is NonNullable<typeof c> => c !== null);

      if (toInsert.length > 0) {
        const { data: inserted, error: insertError } = await client
          .from("echo_cards")
          .insert(toInsert)
          .select("*");

        if (insertError) {
          console.warn("Insert echo cards error:", insertError.message);
        } else if (inserted) {
          allRows = [...(inserted as EchoCardRow[]), ...existing];
        }
      }
    }

    const cards = await mapRowsToCards(allRows, storage);
    return NextResponse.json({ cards });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "生成回响失败";
    console.warn("Echo generation error:", message);
    return NextResponse.json({ cards: [] });
  }
}
