import { pgTable, serial, varchar, text, timestamp, boolean, index } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const plogs = pgTable(
  "plogs",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    image_key: varchar("image_key", { length: 512 }).notNull(),
    audio_key: varchar("audio_key", { length: 512 }),
    raw_text: text("raw_text"),
    polished_text: text("polished_text"),
    style: varchar("style", { length: 20 }).notNull().default("cute"),
    font_style: varchar("font_style", { length: 20 }).notNull().default("literary"),
    emotion: varchar("emotion", { length: 20 }),
    entity: varchar("entity", { length: 100 }),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("plogs_created_at_idx").on(table.created_at),
  ]
);

// "回响" 卡片：由 plogs 生成，需要持久化以保留点赞/点踩/收藏状态
export const echoCards = pgTable(
  "echo_cards",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    type: varchar("type", { length: 20 }).notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    body: text("body").notNull(),
    source_plog_id: varchar("source_plog_id", { length: 36 }).notNull(),
    source_entity: varchar("source_entity", { length: 100 }),
    source_date: timestamp("source_date", { withTimezone: true }),
    source_image_key: varchar("source_image_key", { length: 512 }),
    liked: boolean("liked").notNull().default(false),
    disliked: boolean("disliked").notNull().default(false),
    favorited: boolean("favorited").notNull().default(false),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("echo_cards_created_at_idx").on(table.created_at),
  ]
);
