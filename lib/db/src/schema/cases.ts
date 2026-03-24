import { pgTable, text, serial, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const caseTypeEnum = pgEnum("case_type", [
  "fir",
  "cybercrime",
  "consumer",
  "domestic_violence",
  "traffic",
  "property",
  "other",
]);

export const caseStatusEnum = pgEnum("case_status", [
  "submitted",
  "in_progress",
  "resolved",
]);

export const riskLevelEnum = pgEnum("risk_level", ["LOW", "MEDIUM", "HIGH"]);

export const casesTable = pgTable("cases", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  caseType: caseTypeEnum("case_type").notNull().default("other"),
  status: caseStatusEnum("status").notNull().default("submitted"),
  riskLevel: riskLevelEnum("risk_level").notNull().default("LOW"),
  location: text("location"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertCaseSchema = createInsertSchema(casesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCase = z.infer<typeof insertCaseSchema>;
export type Case = typeof casesTable.$inferSelect;
