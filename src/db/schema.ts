import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const campConfig = pgTable('camp_config', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(), // YYYY-MM-DD (2026-12-22)
  endDate: text('end_date').notNull(), // YYYY-MM-DD (2027-01-15)
  totalDays: integer('total_days').notNull().default(25),
  farisEmailAllowlist: text('faris_email_allowlist'),
  aliEmailAllowlist: text('ali_email_allowlist'),
  adminUid: text('admin_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const campParticipants = pgTable(
  'camp_participants',
  {
    id: serial('id').primaryKey(),
    competitorKey: text('competitor_key').notNull(), // 'faris' | 'ali'
    displayName: text('display_name').notNull(),
    arabicName: text('arabic_name').notNull(),
    firebaseUid: text('firebase_uid'),
    email: text('email'),
    avatarUrl: text('avatar_url'),
    isAdmin: boolean('is_admin').notNull().default(false),
    claimedAt: timestamp('claimed_at'),
    lastSeenAt: timestamp('last_seen_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('camp_participants_competitor_key_idx').on(table.competitorKey),
    uniqueIndex('camp_participants_firebase_uid_idx').on(table.firebaseUid),
  ],
);

export const campDays = pgTable('camp_days', {
  id: serial('id').primaryKey(),
  dayNumber: integer('day_number').notNull().unique(), // 1..25
  dateIso: text('date_iso').notNull().unique(), // YYYY-MM-DD
  weekdayAr: text('weekday_ar').notNull(),
  dateLabelAr: text('date_label_ar').notNull(),
  isArabicOnly: boolean('is_arabic_only').notNull().default(false),
  arabicLabel: text('arabic_label'),
});

export const studyTasks = pgTable('study_tasks', {
  id: serial('id').primaryKey(),
  competitorKey: text('competitor_key').notNull(), // 'faris' | 'ali'
  dayNumber: integer('day_number')
    .notNull()
    .references(() => campDays.dayNumber, { onDelete: 'cascade' }),
  subject: text('subject').notNull(), // 'physics' | 'history' | 'arabic' | 'english' | 'review'
  title: text('title').notNull(),
  durationHours: doublePrecision('duration_hours').notNull().default(2),
  points: integer('points').notNull().default(50),
  sortOrder: integer('sort_order').notNull().default(0),
  isCompleted: boolean('is_completed').notNull().default(false),
  completedAt: timestamp('completed_at'),
  completedByUid: text('completed_by_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const dayCompletions = pgTable(
  'day_completions',
  {
    id: serial('id').primaryKey(),
    competitorKey: text('competitor_key').notNull(), // 'faris' | 'ali'
    dayNumber: integer('day_number')
      .notNull()
      .references(() => campDays.dayNumber, { onDelete: 'cascade' }),
    bonusPoints: integer('bonus_points').notNull().default(100),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('day_completions_competitor_day_idx').on(table.competitorKey, table.dayNumber),
  ],
);

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  competitorKey: text('competitor_key').notNull(), // 'faris' | 'ali'
  eventType: text('event_type').notNull(), // 'task_completed' | 'task_unchecked' | 'day_completed' | 'schedule_updated'
  dayNumber: integer('day_number'),
  taskTitle: text('task_title'),
  messageAr: text('message_ar').notNull(),
  pointsDelta: integer('points_delta').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
