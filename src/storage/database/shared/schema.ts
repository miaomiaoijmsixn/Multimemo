import { pgTable, serial, varchar, text, timestamp, index } from "drizzle-orm/pg-core"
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
