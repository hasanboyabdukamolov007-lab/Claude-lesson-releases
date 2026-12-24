import { pgTable, text, timestamp, integer, primaryKey, index, uniqueIndex, jsonb } from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    locale: text("locale").notNull().default("uz"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the cookie token; the token itself is never stored.
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** A learner's own Claude API key, encrypted with AES-256-GCM under APP_SECRET. */
export const apiKeys = pgTable("api_keys", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  ciphertext: text("ciphertext").notNull(),
  last4: text("last4").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    plan: text("plan").notNull(), // "pro"
    status: text("status").notNull(), // active | canceled | past_due
    provider: text("provider").notNull(), // stripe | payme | click | manual
    providerRef: text("provider_ref"),
    // For a license key: the buyer's name from the signed license, shown on the Account page.
    holder: text("holder"),
    // For a license key: the whole signed key as the learner pasted it. hasPro verifies it again (signature, expiry,
    // revocation) on every check, so a row added to the local database by hand unlocks nothing.
    licenseKey: text("license_key"),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("subscriptions_user_idx").on(t.userId), uniqueIndex("subscriptions_ref_idx").on(t.provider, t.providerRef)],
);

/** One checkout attempt. Local payment systems (Payme, Click) confirm against an order, not a subscription. */
export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    plan: text("plan").notNull(),
    period: text("period").notNull(), // month | year
    amount: integer("amount").notNull(), // minor units
    currency: text("currency").notNull(),
    provider: text("provider").notNull(),
    status: text("status").notNull().default("pending"), // pending | paid | failed | canceled
    providerRef: text("provider_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [index("orders_user_idx").on(t.userId)],
);

export const progress = pgTable(
  "progress",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    bestScore: integer("best_score"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId] })],
);

export const attempts = pgTable(
  "attempts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    answer: text("answer").notNull(),
    score: integer("score").notNull(),
    feedback: jsonb("feedback").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attempts_user_lesson_idx").on(t.userId, t.lessonId)],
);

/** Daily Claude usage per learner, for fair-use limits on the platform's key. */
export const usage = pgTable(
  "usage",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(), // YYYY-MM-DD, UTC
    requests: integer("requests").notNull().default(0),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/** Fixed-window counters for sign-in and sign-up attempts. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull(),
});

/** Last seen state of each official page a lesson rests on. */
export const sourceSnapshots = pgTable("source_snapshots", {
  url: text("url").primaryKey(),
  hash: text("hash").notNull(),
  excerpt: text("excerpt").notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Work for an editor: a source changed, a page went missing, or a draft update waits for approval. */
export const reviewItems = pgTable(
  "review_items",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").notNull(),
    url: text("url").notNull(),
    kind: text("kind").notNull(), // source_changed | source_unreachable
    status: text("status").notNull().default("open"), // open | done | dismissed
    detail: text("detail").notNull(),
    draft: text("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [index("review_items_status_idx").on(t.status)],
);

/** How many times a learner has submitted each check: counted here, never taken from the browser. */
export const checkAttempts = pgTable(
  "check_attempts",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    idx: integer("idx").notNull(),
    count: integer("count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId, t.idx] })],
);

/**
 * Claude's verdict on a pasted lab text, by the SHA-256 of the text and the lab's criteria: the same text is never
 * paid for twice, and finishing a lesson reuses the verdict the learner already saw.
 */
export const labReviews = pgTable(
  "lab_reviews",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    idx: integer("idx").notNull(),
    textHash: text("text_hash").notNull(),
    score: integer("score").notNull(), // 0-100
    passed: integer("passed").notNull(), // 1 or 0
    feedback: text("feedback").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId, t.idx, t.textHash] })],
);

/** Stripe event ids already applied: Stripe resends events, and a resent one must change nothing. */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
