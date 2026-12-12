CREATE TABLE "bot_day_stats" (
	"bot_id" text NOT NULL,
	"date_key" text NOT NULL,
	"total_seconds" integer NOT NULL,
	"session_count" integer DEFAULT 0 NOT NULL,
	"target_seconds" integer DEFAULT 0 NOT NULL,
	"mood" text DEFAULT 'normal' NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bot_day_stats_bot_id_date_key_pk" PRIMARY KEY("bot_id","date_key")
);
--> statement-breakpoint
CREATE TABLE "bots" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"color" text DEFAULT '#E23A2E' NOT NULL,
	"trait" text DEFAULT '' NOT NULL,
	"personality" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bot_day_stats" ADD CONSTRAINT "bot_day_stats_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "botday_date_idx" ON "bot_day_stats" USING btree ("date_key");--> statement-breakpoint
CREATE INDEX "botday_bot_idx" ON "bot_day_stats" USING btree ("bot_id");--> statement-breakpoint
CREATE UNIQUE INDEX "bots_slug_idx" ON "bots" USING btree ("slug");