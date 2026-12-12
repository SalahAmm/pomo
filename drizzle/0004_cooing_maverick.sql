CREATE TABLE "bot_memories" (
	"id" text PRIMARY KEY NOT NULL,
	"bot_id" text NOT NULL,
	"subject_kind" text DEFAULT 'self' NOT NULL,
	"subject_key" text DEFAULT '' NOT NULL,
	"kind" text DEFAULT 'fact' NOT NULL,
	"body" text NOT NULL,
	"importance" integer DEFAULT 3 NOT NULL,
	"dedupe_key" text NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bot_relationships" (
	"bot_id" text NOT NULL,
	"other_key" text NOT NULL,
	"affinity" integer DEFAULT 0 NOT NULL,
	"familiarity" integer DEFAULT 0 NOT NULL,
	"last_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bot_relationships_bot_id_other_key_pk" PRIMARY KEY("bot_id","other_key")
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"scope" text DEFAULT 'global' NOT NULL,
	"squad_id" text,
	"bot_id" text,
	"reply_to_id" text,
	"thread_root_id" text,
	"body" text NOT NULL,
	"kind" text DEFAULT 'message' NOT NULL,
	"event_kind" text,
	"generated_by" text DEFAULT 'template' NOT NULL,
	"dedupe_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_queue" (
	"id" text PRIMARY KEY NOT NULL,
	"scope" text DEFAULT 'global' NOT NULL,
	"squad_id" text,
	"bot_id" text NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"kind" text NOT NULL,
	"context" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"dedupe_key" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "squads" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"motto" text DEFAULT '' NOT NULL,
	"color" text DEFAULT '#E23A2E' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bots" ADD COLUMN "squad_id" text;--> statement-breakpoint
ALTER TABLE "bots" ADD COLUMN "avatar_style" text DEFAULT 'adventurer' NOT NULL;--> statement-breakpoint
ALTER TABLE "bots" ADD COLUMN "avatar_seed" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "bot_memories" ADD CONSTRAINT "bot_memories_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bot_relationships" ADD CONSTRAINT "bot_relationships_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_queue" ADD CONSTRAINT "chat_queue_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_queue" ADD CONSTRAINT "chat_queue_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "botmem_bot_idx" ON "bot_memories" USING btree ("bot_id","importance");--> statement-breakpoint
CREATE UNIQUE INDEX "botmem_dedupe_idx" ON "bot_memories" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "botrel_bot_idx" ON "bot_relationships" USING btree ("bot_id");--> statement-breakpoint
CREATE INDEX "chat_scope_created_idx" ON "chat_messages" USING btree ("scope","squad_id","created_at");--> statement-breakpoint
CREATE INDEX "chat_bot_idx" ON "chat_messages" USING btree ("bot_id");--> statement-breakpoint
CREATE UNIQUE INDEX "chat_dedupe_idx" ON "chat_messages" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "chatqueue_due_idx" ON "chat_queue" USING btree ("status","due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "chatqueue_dedupe_idx" ON "chat_queue" USING btree ("dedupe_key");--> statement-breakpoint
CREATE UNIQUE INDEX "squads_slug_idx" ON "squads" USING btree ("slug");--> statement-breakpoint
ALTER TABLE "bots" ADD CONSTRAINT "bots_squad_id_squads_id_fk" FOREIGN KEY ("squad_id") REFERENCES "public"."squads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bots_squad_idx" ON "bots" USING btree ("squad_id");