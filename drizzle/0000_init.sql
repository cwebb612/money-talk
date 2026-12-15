CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"institution_url" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_type_check" CHECK ("accounts"."type" in ('cash', 'investment', 'liability')),
	CONSTRAINT "accounts_notes_length_check" CHECK (char_length("accounts"."notes") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "api_keys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"key_hash" text NOT NULL,
	"prefix" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "api_keys_key_hash_unique" UNIQUE("key_hash")
);
--> statement-breakpoint
CREATE TABLE "goal_accounts" (
	"goal_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	CONSTRAINT "goal_accounts_goal_id_account_id_pk" PRIMARY KEY("goal_id","account_id")
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"metric" text NOT NULL,
	"direction" text NOT NULL,
	"start_value" double precision NOT NULL,
	"start_date" date NOT NULL,
	"target_mode" text NOT NULL,
	"target_amount" double precision NOT NULL,
	"target_growth_rate" double precision DEFAULT 0 NOT NULL,
	"target_date" date,
	"fire_inputs" jsonb,
	"status" text DEFAULT 'active' NOT NULL,
	"achieved_at" date,
	"show_on_dashboard" boolean DEFAULT true NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"color" text,
	"template" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_title_length_check" CHECK (char_length("goals"."title") <= 100),
	CONSTRAINT "goals_notes_length_check" CHECK (char_length("goals"."notes") <= 2000),
	CONSTRAINT "goals_metric_check" CHECK ("goals"."metric" in ('netWorth', 'assets', 'investments', 'cash', 'liabilities', 'debtRatio', 'accounts')),
	CONSTRAINT "goals_direction_check" CHECK ("goals"."direction" in ('increase', 'decrease')),
	CONSTRAINT "goals_target_mode_check" CHECK ("goals"."target_mode" in ('fixed', 'growing', 'contribution', 'fire', 'coastFire')),
	CONSTRAINT "goals_status_check" CHECK ("goals"."status" in ('active', 'achieved', 'archived')),
	CONSTRAINT "goals_color_check" CHECK ("goals"."color" in ('default', 'red', 'blue', 'green', 'pink'))
);
--> statement-breakpoint
CREATE TABLE "history_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"value" double precision NOT NULL,
	"holdings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"date" date NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "history_entries_account_date_key" UNIQUE("account_id","date"),
	CONSTRAINT "history_entries_value_finite_check" CHECK ("history_entries"."value" not in ('NaN'::float8, 'Infinity'::float8, '-Infinity'::float8)),
	CONSTRAINT "history_entries_holdings_array_check" CHECK (jsonb_typeof("history_entries"."holdings") = 'array')
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"body" text NOT NULL,
	"date" date,
	"account_id" uuid,
	"author_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notes_body_length_check" CHECK (char_length("notes"."body") <= 2000)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"session_version" integer DEFAULT 0 NOT NULL,
	"password_changed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone,
	CONSTRAINT "users_role_check" CHECK ("users"."role" in ('admin', 'member'))
);
--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_accounts" ADD CONSTRAINT "goal_accounts_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_accounts" ADD CONSTRAINT "goal_accounts_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "history_entries" ADD CONSTRAINT "history_entries_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "api_keys_user_id_idx" ON "api_keys" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "goal_accounts_account_id_idx" ON "goal_accounts" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "goals_status_priority_idx" ON "goals" USING btree ("status","priority");--> statement-breakpoint
CREATE INDEX "history_entries_date_idx" ON "history_entries" USING btree ("date");--> statement-breakpoint
CREATE INDEX "history_entries_recorded_at_idx" ON "history_entries" USING btree ("recorded_at");--> statement-breakpoint
CREATE INDEX "notes_date_idx" ON "notes" USING btree ("date");--> statement-breakpoint
CREATE INDEX "notes_account_id_idx" ON "notes" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_lower_key" ON "users" USING btree (lower("username"));