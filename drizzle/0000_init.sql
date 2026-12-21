CREATE TABLE "drive_time_cache" (
	"origin" text NOT NULL,
	"dest" text NOT NULL,
	"miles" double precision NOT NULL,
	"minutes" integer NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "drive_time_cache_origin_dest_pk" PRIMARY KEY("origin","dest")
);
--> statement-breakpoint
ALTER TABLE "drive_time_cache" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"town" text NOT NULL,
	"start_time" timestamp with time zone,
	"end_time" timestamp with time zone,
	"all_day" boolean DEFAULT false NOT NULL,
	"venue_name" text NOT NULL,
	"address" text NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"indoor_outdoor" text NOT NULL,
	"cost_label" text NOT NULL,
	"is_free" boolean DEFAULT false NOT NULL,
	"price_min" double precision,
	"age_groups" text[] DEFAULT '{}' NOT NULL,
	"categories" text[] DEFAULT '{}' NOT NULL,
	"time_windows" text[] DEFAULT '{}' NOT NULL,
	"description" text NOT NULL,
	"source_url" text,
	"image_url" text,
	"image_credit" text,
	"ticket_status" text DEFAULT 'walk_in' NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"sell_out_risk" boolean DEFAULT false NOT NULL,
	"registration_deadline" timestamp with time zone,
	"is_standing" boolean DEFAULT false NOT NULL,
	"open_days" integer[] DEFAULT '{}' NOT NULL,
	"closed_dates" text[] DEFAULT '{}' NOT NULL,
	"hours_note" text,
	"editors_pick" boolean DEFAULT false NOT NULL,
	"publish_state" text DEFAULT 'pending' NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL,
	"origin" text DEFAULT 'agent' NOT NULL,
	"submitter_name" text,
	"submitter_email" text,
	"locked_fields" text[] DEFAULT '{}' NOT NULL,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rate_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "subscribers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"prefs" jsonb NOT NULL,
	"pending_prefs" jsonb,
	"token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"confirmed_at" timestamp with time zone,
	"last_digest" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscribers_email_unique" UNIQUE("email"),
	CONSTRAINT "subscribers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "subscribers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "venues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"aliases" text[] DEFAULT '{}' NOT NULL,
	"town" text NOT NULL,
	"address" text NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"website" text,
	CONSTRAINT "venues_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "venues" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "zip_origins" (
	"zip" text PRIMARY KEY NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL
);
--> statement-breakpoint
ALTER TABLE "zip_origins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "events_state_start" ON "events" USING btree ("publish_state","start_time");--> statement-breakpoint
CREATE INDEX "events_standing" ON "events" USING btree ("is_standing");