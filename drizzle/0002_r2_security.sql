CREATE TABLE "check_attempts" (
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"idx" integer NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "check_attempts_user_id_lesson_id_idx_pk" PRIMARY KEY("user_id","lesson_id","idx")
);
--> statement-breakpoint
CREATE TABLE "lab_reviews" (
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"idx" integer NOT NULL,
	"text_hash" text NOT NULL,
	"score" integer NOT NULL,
	"passed" integer NOT NULL,
	"feedback" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lab_reviews_user_id_lesson_id_idx_text_hash_pk" PRIMARY KEY("user_id","lesson_id","idx","text_hash")
);
--> statement-breakpoint
CREATE TABLE "stripe_events" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "license_key" text;--> statement-breakpoint
ALTER TABLE "check_attempts" ADD CONSTRAINT "check_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_reviews" ADD CONSTRAINT "lab_reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;