import {
  pgTable,
  uuid,
  text,
  varchar,
  boolean,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";

export const pages = pgTable("pages", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  titlePt: text("title_pt").notNull(),
  titleEn: text("title_en"),
  titleEs: text("title_es"),
  contentPt: text("content_pt"),
  contentEn: text("content_en"),
  contentEs: text("content_es"),
  // Provenance flags: true when a locale field was authored/edited by a human,
  // false when it was machine-translated from the PT source. Manual fields are
  // never overwritten by auto-translation on later saves.
  titleEnManual: boolean("title_en_manual").notNull().default(false),
  titleEsManual: boolean("title_es_manual").notNull().default(false),
  contentEnManual: boolean("content_en_manual").notNull().default(false),
  contentEsManual: boolean("content_es_manual").notNull().default(false),
  icon: text("icon"),
  published: boolean("published").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
