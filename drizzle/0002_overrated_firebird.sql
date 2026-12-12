CREATE TABLE "ten_min_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"goal" text NOT NULL,
	"status" text NOT NULL,
	"planned_seconds" integer DEFAULT 600 NOT NULL,
	"actual_seconds" integer NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "tenmin_started_idx" ON "ten_min_sessions" USING btree ("started_at");