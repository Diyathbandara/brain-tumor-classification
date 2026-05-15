import { index, pgTableCreator } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const createTable = pgTableCreator((name) => `brain-tumour_${name}`);

// ── Auth Tables ────────────────────────────────────────────────────────────
export const user = createTable(
  "user",
  (d) => ({
    id: d.text("id").primaryKey(),
    name: d.text("name").notNull(),
    email: d.text("email").notNull().unique(),
    emailVerified: d.boolean("email_verified").notNull().default(false),
    image: d.text("image"),
    createdAt: d.timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: d.timestamp("updated_at", { withTimezone: true }).notNull(),
    // Admin plugin fields
    role: d.text("role").notNull().default("patient"),
    banned: d.boolean("banned").notNull().default(false),
    banReason: d.text("ban_reason"),
    banExpires: d.timestamp("ban_expires", { withTimezone: true }),
    // Custom field: doctor can be assigned to patient
    assignedDoctorId: d.text("assigned_doctor_id"),
  }),
  (t) => [index("email_idx").on(t.email)],
);

export const session = createTable("session", (d) => ({
  id: d.text("id").primaryKey(),
  expiresAt: d.timestamp("expires_at", { withTimezone: true }).notNull(),
  token: d.text("token").notNull().unique(),
  createdAt: d.timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: d.timestamp("updated_at", { withTimezone: true }).notNull(),
  ipAddress: d.text("ip_address"),
  userAgent: d.text("user_agent"),
  userId: d.text("user_id").notNull(),
  impersonatedBy: d.text("impersonated_by"),
}));

export const account = createTable("account", (d) => ({
  id: d.text("id").primaryKey(),
  accountId: d.text("account_id").notNull(),
  providerId: d.text("provider_id").notNull(),
  userId: d.text("user_id").notNull(),
  accessToken: d.text("access_token"),
  refreshToken: d.text("refresh_token"),
  idToken: d.text("id_token"),
  accessTokenExpiresAt: d.timestamp("access_token_expires_at", {
    withTimezone: true,
  }),
  refreshTokenExpiresAt: d.timestamp("refresh_token_expires_at", {
    withTimezone: true,
  }),
  scope: d.text("scope"),
  password: d.text("password"),
  createdAt: d.timestamp("created_at", { withTimezone: true }).notNull(),
  updatedAt: d.timestamp("updated_at", { withTimezone: true }).notNull(),
}));

export const verification = createTable("verification", (d) => ({
  id: d.text("id").primaryKey(),
  identifier: d.text("identifier").notNull(),
  value: d.text("value").notNull(),
  expiresAt: d.timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: d.timestamp("created_at", { withTimezone: true }),
  updatedAt: d.timestamp("updated_at", { withTimezone: true }),
}));

// ── Scan Table ────────────────────────────────────────────────────────────
export const scans = createTable(
  "scan",
  (d) => ({
    id: d.integer().primaryKey().generatedByDefaultAsIdentity(),
    patientId: d.text("patient_id"),
    imageUrl: d.varchar({ length: 512 }).notNull(),
    heatmapBase64: d.text(),
    prediction: d.varchar({ length: 64 }).notNull(),
    confidence: d.real().notNull(),
    allScores: d.jsonb().$type<Record<string, number>>().notNull(),
    isTumour: d.boolean().notNull(),
    processingTimeMs: d.integer().notNull(),
    createdAt: d
      .timestamp({ withTimezone: true })
      .$defaultFn(() => new Date())
      .notNull(),
    doctorEmail: d.varchar("doctor_email", { length: 255 }),
    sharedAt: d.timestamp("shared_at", { withTimezone: true }),
  }),
  (t) => [
    index("prediction_idx").on(t.prediction),
    index("patient_id_idx").on(t.patientId),
  ],
);
