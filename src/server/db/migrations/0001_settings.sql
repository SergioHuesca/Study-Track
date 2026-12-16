CREATE TABLE "daily_visit" (
	"user_id" text NOT NULL,
	"local_date" date NOT NULL,
	CONSTRAINT "daily_visit_user_id_local_date_pk" PRIMARY KEY("user_id","local_date")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"exam_date" date NOT NULL,
	"plan_start" date NOT NULL,
	"time_zone" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "settings_exam_after_start" CHECK ("settings"."exam_date" > "settings"."plan_start"),
	CONSTRAINT "settings_start_monday" CHECK (extract(isodow from "settings"."plan_start") = 1),
	CONSTRAINT "settings_time_zone_len" CHECK (char_length("settings"."time_zone") BETWEEN 1 AND 64)
);
--> statement-breakpoint
CREATE TABLE "weekly_goal" (
	"user_id" text NOT NULL,
	"effective_from" date NOT NULL,
	"goal_min" integer NOT NULL,
	CONSTRAINT "weekly_goal_user_id_effective_from_pk" PRIMARY KEY("user_id","effective_from"),
	CONSTRAINT "weekly_goal_range" CHECK ("weekly_goal"."goal_min" BETWEEN 30 AND 3000)
);
--> statement-breakpoint
ALTER TABLE "daily_visit" ADD CONSTRAINT "daily_visit_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_goal" ADD CONSTRAINT "weekly_goal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;