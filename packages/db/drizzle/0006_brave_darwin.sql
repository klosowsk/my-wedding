ALTER TABLE "pages" ADD COLUMN "title_en_manual" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "title_es_manual" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "content_en_manual" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "content_es_manual" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Translations written before this were typed by a person: never replaced by an automatic one.
UPDATE "pages" SET
  "title_en_manual" = coalesce("title_en", '') <> '',
  "title_es_manual" = coalesce("title_es", '') <> '',
  "content_en_manual" = coalesce("content_en", '') <> '',
  "content_es_manual" = coalesce("content_es", '') <> '';
