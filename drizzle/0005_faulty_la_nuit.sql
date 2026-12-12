CREATE TABLE "friendships" (
	"bot_id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD COLUMN "dm_bot_id" text;--> statement-breakpoint
ALTER TABLE "squads" ADD COLUMN "required_hours" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_bot_id_bots_id_fk" FOREIGN KEY ("bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_dm_bot_id_bots_id_fk" FOREIGN KEY ("dm_bot_id") REFERENCES "public"."bots"("id") ON DELETE cascade ON UPDATE no action;