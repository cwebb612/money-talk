import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { USER_ROLES } from "../auth/roles";
import { ACCOUNT_TYPES, Holding } from "../types/account";
import { FireInputs, GOAL_COLORS, GOAL_METRICS, GOAL_STATUSES, TARGET_MODES } from "../utils/goals";

const GOAL_DIRECTIONS = ["increase", "decrease"] as const;

const oneOf = (values: readonly string[]) => sql.raw(values.map((value) => `'${value}'`).join(", "));

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: USER_ROLES }).notNull().default("member"),
    sessionVersion: integer("session_version").notNull().default(0),
    passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }),
    createdAt: createdAt(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("users_username_lower_key").on(sql`lower(${t.username})`),
    check("users_role_check", sql`${t.role} in (${oneOf(USER_ROLES)})`),
  ]
);

export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    type: text("type", { enum: ACCOUNT_TYPES }).notNull(),
    institutionUrl: text("institution_url"),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("accounts_type_check", sql`${t.type} in (${oneOf(ACCOUNT_TYPES)})`),
    check("accounts_notes_length_check", sql`char_length(${t.notes}) <= 1000`),
  ]
);

export const historyEntries = pgTable(
  "history_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    value: doublePrecision("value").notNull(),
    holdings: jsonb("holdings").$type<Holding[]>().notNull().default([]),
    date: date("date", { mode: "string" }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("history_entries_account_date_key").on(t.accountId, t.date),
    index("history_entries_date_idx").on(t.date),
    index("history_entries_recorded_at_idx").on(t.recordedAt),
    check("history_entries_value_finite_check", sql`${t.value} not in ('NaN'::float8, 'Infinity'::float8, '-Infinity'::float8)`),
    check("history_entries_holdings_array_check", sql`jsonb_typeof(${t.holdings}) = 'array'`),
  ]
);

export const notes = pgTable(
  "notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    body: text("body").notNull(),
    date: date("date", { mode: "string" }),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("notes_date_idx").on(t.date),
    index("notes_account_id_idx").on(t.accountId),
    check("notes_body_length_check", sql`char_length(${t.body}) <= 2000`),
  ]
);

export const goals = pgTable(
  "goals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    metric: text("metric", { enum: GOAL_METRICS }).notNull(),
    direction: text("direction", { enum: GOAL_DIRECTIONS }).notNull(),
    startValue: doublePrecision("start_value").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    targetMode: text("target_mode", { enum: TARGET_MODES }).notNull(),
    targetAmount: doublePrecision("target_amount").notNull(),
    targetGrowthRate: doublePrecision("target_growth_rate").notNull().default(0),
    targetDate: date("target_date", { mode: "string" }),
    fireInputs: jsonb("fire_inputs").$type<FireInputs>(),
    status: text("status", { enum: GOAL_STATUSES }).notNull().default("active"),
    achievedAt: date("achieved_at", { mode: "string" }),
    showOnDashboard: boolean("show_on_dashboard").notNull().default(true),
    priority: integer("priority").notNull().default(0),
    color: text("color", { enum: GOAL_COLORS }),
    template: text("template"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("goals_status_priority_idx").on(t.status, t.priority),
    check("goals_title_length_check", sql`char_length(${t.title}) <= 100`),
    check("goals_notes_length_check", sql`char_length(${t.notes}) <= 2000`),
    check("goals_metric_check", sql`${t.metric} in (${oneOf(GOAL_METRICS)})`),
    check("goals_direction_check", sql`${t.direction} in (${oneOf(GOAL_DIRECTIONS)})`),
    check("goals_target_mode_check", sql`${t.targetMode} in (${oneOf(TARGET_MODES)})`),
    check("goals_status_check", sql`${t.status} in (${oneOf(GOAL_STATUSES)})`),
    check("goals_color_check", sql`${t.color} in (${oneOf(GOAL_COLORS)})`),
  ]
);

export const goalAccounts = pgTable(
  "goal_accounts",
  {
    goalId: uuid("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.goalId, t.accountId] }), index("goal_accounts_account_id_idx").on(t.accountId)]
);

export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    prefix: text("prefix").notNull(),
    createdAt: createdAt(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (t) => [index("api_keys_user_id_idx").on(t.userId)]
);
