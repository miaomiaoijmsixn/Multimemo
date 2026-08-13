import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";

const ENTITY_PROMPT = `你是一个记忆实体抽取助手。根据用户提供的图片描述和文案，提取出这张记忆承载的**核心实体**。

实体是一个具象的名词，比如：
- 食物类：草莓蛋糕、火锅、奶茶、西瓜
- 地点类：海边、山顶、咖啡馆、书店
- 活动类：演唱会、露营、滑雪、毕业典礼
- 物品类：落日、樱花、猫咪、吉他
- 人物类：闺蜜、家人、宠物

规则：
1. 只输出一个实体名词，不超过6个字
2. 优先从图片内容中提取，文案辅助理解
3. 实体必须是具体的、可视觉化的对象
4. 不要输出解释、标点或前缀`;

export async function POST(request: NextRequest) {
  try {
    const { imageUrl, text } = await request.json();

    if (!imageUrl) {
      return NextResponse.json({ entity: "" });
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // Step 1: VLM image understanding
    const vlmRes = await client.invoke(
      [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: imageUrl },
            },
            {
              type: "text",
              text: "请用一句话描述这张图片的内容，重点描述画面中的主体对象、场景、氛围。不超过50字。",
            },
          ],
        },
      ],
      {
        model: "doubao-seed-2-0-lite-260215",
        temperature: 0.3,
      }
    );

    const imageDescription = (vlmRes.content || "").trim();

    // Step 2: Entity extraction
    const userContent = [
      `图片描述：${imageDescription}`,
      text ? `用户文案：${text}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const entityRes = await client.invoke(
      [
        { role: "system", content: ENTITY_PROMPT },
        { role: "user", content: userContent },
      ],
      {
        model: "doubao-seed-2-0-lite-260215",
        temperature: 0.3,
      }
    );

    const entity = (entityRes.content || "")
      .trim()
      .replace(/[「」""''。，！？、\s]/g, "")
      .slice(0, 10);

    return NextResponse.json({ entity: entity || "" });
  } catch (error: unknown) {
    console.error(
      "Entity extraction error:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json({ entity: "" });
  }
}