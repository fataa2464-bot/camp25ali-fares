import { calculateTaskPoints, type CompetitorKey, type SubjectKey } from '../shared/types.ts';

export interface SeedDay {
  dayNumber: number;
  dateIso: string;
  weekdayAr: string;
  dateLabelAr: string;
  isArabicOnly: boolean;
  arabicLabel: string | null;
}

export interface SeedTask {
  competitorKey: CompetitorKey;
  dayNumber: number;
  subject: SubjectKey;
  title: string;
  durationHours: number;
  points: number;
  sortOrder: number;
}

const WEEKDAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const ARABIC_FIXED_DAYS: Record<number, string> = {
  1: 'اليوم 1 من نظام 4×1 (مستر محمد صلاح)',
  4: 'اليوم 2 من نظام 4×1 (مستر محمد صلاح)',
  8: 'اليوم 3 من نظام 4×1 (مستر محمد صلاح)',
  11: 'اليوم 4 من نظام 4×1 (مستر محمد صلاح)',
};

export function buildCampDays(): SeedDay[] {
  const days: SeedDay[] = [];
  const start = new Date(Date.UTC(2026, 11, 22)); // 2026-12-22 (Tuesday)

  for (let i = 0; i < 25; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const dayNumber = i + 1;
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const dateIso = `${year}-${month}-${day}`;
    const weekdayAr = WEEKDAYS_AR[d.getUTCDay()];
    const dateLabelAr = `${d.getUTCDate()} ${MONTHS_AR[d.getUTCMonth()]} ${year}`;
    const arabicLabel = ARABIC_FIXED_DAYS[dayNumber] ?? null;

    days.push({
      dayNumber,
      dateIso,
      weekdayAr,
      dateLabelAr,
      isArabicOnly: Boolean(arabicLabel),
      arabicLabel,
    });
  }

  return days;
}

function makeTask(
  competitorKey: CompetitorKey,
  dayNumber: number,
  subject: SubjectKey,
  title: string,
  durationHours: number,
  sortOrder: number,
): SeedTask {
  return {
    competitorKey,
    dayNumber,
    subject,
    title,
    durationHours,
    points: calculateTaskPoints(durationHours),
    sortOrder,
  };
}

function sharedArabicTasks(competitorKey: CompetitorKey): SeedTask[] {
  return [
    // Day 1 - Tuesday Dec 22, 2026
    makeTask(competitorKey, 1, 'arabic', 'شرح عربي 1 — خطة مستر محمد صلاح (4×1)', 2.5, 1),
    makeTask(competitorKey, 1, 'arabic', 'حل وتدريبات عربي 1 — نظام 4×1', 1.5, 2),
    // Day 4 - Friday Dec 25, 2026
    makeTask(competitorKey, 4, 'arabic', 'شرح عربي 2 — خطة مستر محمد صلاح (4×1)', 2.5, 1),
    makeTask(competitorKey, 4, 'arabic', 'حل وتدريبات عربي 2 — نظام 4×1', 1.5, 2),
    // Day 8 - Tuesday Dec 29, 2026
    makeTask(competitorKey, 8, 'arabic', 'شرح عربي 3 — خطة مستر محمد صلاح (4×1)', 2.5, 1),
    makeTask(competitorKey, 8, 'arabic', 'حل وتدريبات عربي 3 — نظام 4×1', 1.5, 2),
    // Day 11 - Friday Jan 1, 2027
    makeTask(competitorKey, 11, 'arabic', 'شرح عربي 4 — خطة مستر محمد صلاح (4×1)', 2.5, 1),
    makeTask(competitorKey, 11, 'arabic', 'حل وتدريبات عربي 4 — نظام 4×1', 1.5, 2),
  ];
}

export function buildFarisTasks(): SeedTask[] {
  const tasks: SeedTask[] = [
    ...sharedArabicTasks('faris'),
    // Day 2 - Wed Dec 23 (Physics 1, 2 = 4h)
    makeTask('faris', 2, 'physics', 'درس فيزياء 1 (شرح وحل)', 2, 1),
    makeTask('faris', 2, 'physics', 'درس فيزياء 2 (شرح وحل)', 2, 2),
    // Day 3 - Thu Dec 24 (History 1 = 3h)
    makeTask('faris', 3, 'history', 'درس تاريخ 1 (شرح وحل)', 3, 1),
    // Day 5 - Sat Dec 26 (English Unit 1 + Physics 3 = 4.5h)
    makeTask('faris', 5, 'english', 'وحدة إنجليزي 1', 2.5, 1),
    makeTask('faris', 5, 'physics', 'درس فيزياء 3 (شرح وحل)', 2, 2),
    // Day 6 - Sun Dec 27 (History 2 = 3h)
    makeTask('faris', 6, 'history', 'درس تاريخ 2 (شرح وحل)', 3, 1),
    // Day 7 - Mon Dec 28 (Physics 4, 5 = 4h)
    makeTask('faris', 7, 'physics', 'درس فيزياء 4 (شرح وحل)', 2, 1),
    makeTask('faris', 7, 'physics', 'درس فيزياء 5 (شرح وحل)', 2, 2),
    // Day 9 - Wed Dec 30 (History 3 = 3h)
    makeTask('faris', 9, 'history', 'درس تاريخ 3 (شرح وحل)', 3, 1),
    // Day 10 - Thu Dec 31 (English Unit 2 + Physics 6 = 4.5h)
    makeTask('faris', 10, 'english', 'وحدة إنجليزي 2', 2.5, 1),
    makeTask('faris', 10, 'physics', 'درس فيزياء 6 (شرح وحل)', 2, 2),
    // Day 12 - Sat Jan 2 (History 4 = 3h)
    makeTask('faris', 12, 'history', 'درس تاريخ 4 (شرح وحل)', 3, 1),
    // Day 13 - Sun Jan 3 (MID-CAMP GENERAL REVIEW ONLY — Days 1–12!)
    makeTask('faris', 13, 'review', 'مراجعة عامة فيزياء (ما سبق: دروس 1–6)', 1.5, 1),
    makeTask('faris', 13, 'review', 'مراجعة عامة تاريخ (ما سبق: دروس 1–4)', 1.5, 2),
    makeTask('faris', 13, 'review', 'مراجعة عامة عربي وإنجليزي (4×1 + وحدات 1–2)', 1.5, 3),
    // Day 14 - Mon Jan 4 (Physics 7, 8 = 4h)
    makeTask('faris', 14, 'physics', 'درس فيزياء 7 (شرح وحل)', 2, 1),
    makeTask('faris', 14, 'physics', 'درس فيزياء 8 (شرح وحل)', 2, 2),
    // Day 15 - Tue Jan 5 (History 5 = 3h)
    makeTask('faris', 15, 'history', 'درس تاريخ 5 (شرح وحل)', 3, 1),
    // Day 16 - Wed Jan 6 (English Unit 3 = 2.5h)
    makeTask('faris', 16, 'english', 'وحدة إنجليزي 3', 2.5, 1),
    // Day 17 - Thu Jan 7 (Physics 9 = 2h)
    makeTask('faris', 17, 'physics', 'درس فيزياء 9 (شرح وحل)', 2, 1),
    // Day 18 - Fri Jan 8 (History 6 = 3h)
    makeTask('faris', 18, 'history', 'درس تاريخ 6 (شرح وحل)', 3, 1),
    // Day 19 - Sat Jan 9 (English Unit 4 = 2.5h)
    makeTask('faris', 19, 'english', 'وحدة إنجليزي 4', 2.5, 1),
    // Day 20 - Sun Jan 10 (Physics 10, 11 = 4h)
    makeTask('faris', 20, 'physics', 'درس فيزياء 10 (شرح وحل)', 2, 1),
    makeTask('faris', 20, 'physics', 'درس فيزياء 11 (شرح وحل)', 2, 2),
    // Day 21 - Mon Jan 11 (History 7 = 3h)
    makeTask('faris', 21, 'history', 'درس تاريخ 7 (شرح وحل)', 3, 1),
    // Day 22 - Tue Jan 12 (Physics 12 = 2h)
    makeTask('faris', 22, 'physics', 'درس فيزياء 12 (شرح وحل)', 2, 1),
    // Day 23 - Wed Jan 13 (History 8 = 3h)
    makeTask('faris', 23, 'history', 'درس تاريخ 8 (شرح وحل)', 3, 1),
    // Day 24 - Thu Jan 14 (English Unit 5 = 2.5h)
    makeTask('faris', 24, 'english', 'وحدة إنجليزي 5', 2.5, 1),
    // Day 25 - Fri Jan 15 (END-OF-CAMP FINAL GENERAL REVIEW ONLY — All Days 1–24!)
    makeTask('faris', 25, 'review', 'مراجعة عامة نهائية فيزياء (دروس 1–12)', 1.5, 1),
    makeTask('faris', 25, 'review', 'مراجعة عامة نهائية تاريخ (دروس 1–8)', 1.5, 2),
    makeTask('faris', 25, 'review', 'مراجعة عامة نهائية عربي وإنجليزي (4×1 + وحدات 1–5)', 1.5, 3),
  ];
  return tasks;
}

export function buildAliTasks(): SeedTask[] {
  const tasks: SeedTask[] = [
    ...sharedArabicTasks('ali'),
    // Day 2 - Wed Dec 23 (History 1 + Light English 1 = 6h)
    makeTask('ali', 2, 'history', 'درس تاريخ 1 (شرح وحل)', 3, 1),
    makeTask('ali', 2, 'english', 'محاضرة إنجليزي 1 (خفيفة)', 3, 2),
    // Day 3 - Thu Dec 24 (English 2 = 4h)
    makeTask('ali', 3, 'english', 'محاضرة إنجليزي 2', 4, 1),
    // Day 5 - Sat Dec 26 (Physics Review 1 = 4h)
    makeTask('ali', 5, 'physics', 'مراجعة فيزياء 1 — نظام 4×1 (شاملة الحل)', 4, 1),
    // Day 6 - Sun Dec 27 (History 2 + Light English 3 = 6h)
    makeTask('ali', 6, 'history', 'درس تاريخ 2 (شرح وحل)', 3, 1),
    makeTask('ali', 6, 'english', 'محاضرة إنجليزي 3 (خفيفة)', 3, 2),
    // Day 7 - Mon Dec 28 (English 4 = 4.5h)
    makeTask('ali', 7, 'english', 'محاضرة إنجليزي 4', 4.5, 1),
    // Day 9 - Wed Dec 30 (History 3 + Light English 5 = 6h)
    makeTask('ali', 9, 'history', 'درس تاريخ 3 (شرح وحل)', 3, 1),
    makeTask('ali', 9, 'english', 'محاضرة إنجليزي 5 (خفيفة)', 3, 2),
    // Day 10 - Thu Dec 31 (Physics Review 2 = 4h)
    makeTask('ali', 10, 'physics', 'مراجعة فيزياء 2 — نظام 4×1 (شاملة الحل)', 4, 1),
    // Day 12 - Sat Jan 2 (English 6 = 4h)
    makeTask('ali', 12, 'english', 'محاضرة إنجليزي 6', 4, 1),
    // Day 13 - Sun Jan 3 (MID-CAMP GENERAL REVIEW ONLY — Days 1–12!)
    makeTask('ali', 13, 'review', 'مراجعة عامة فيزياء (ما سبق: مراجعات 1–2)', 1.5, 1),
    makeTask('ali', 13, 'review', 'مراجعة عامة تاريخ (ما سبق: دروس 1–3)', 1.5, 2),
    makeTask('ali', 13, 'review', 'مراجعة عامة عربي وإنجليزي (4×1 + محاضرات 1–6)', 1.5, 3),
    // Day 14 - Mon Jan 4 (History 4 + Light English 7 = 6h)
    makeTask('ali', 14, 'history', 'درس تاريخ 4 (شرح وحل)', 3, 1),
    makeTask('ali', 14, 'english', 'محاضرة إنجليزي 7 (خفيفة)', 3, 2),
    // Day 15 - Tue Jan 5 (English 8 = 4.5h)
    makeTask('ali', 15, 'english', 'محاضرة إنجليزي 8', 4.5, 1),
    // Day 16 - Wed Jan 6 (Physics Review 3 = 4h)
    makeTask('ali', 16, 'physics', 'مراجعة فيزياء 3 — نظام 4×1 (شاملة الحل)', 4, 1),
    // Day 17 - Thu Jan 7 (History 5 + Light English 9 = 6h)
    makeTask('ali', 17, 'history', 'درس تاريخ 5 (شرح وحل)', 3, 1),
    makeTask('ali', 17, 'english', 'محاضرة إنجليزي 9 (خفيفة)', 3, 2),
    // Day 18 - Fri Jan 8 (English 10 = 5h)
    makeTask('ali', 18, 'english', 'محاضرة إنجليزي 10 (طويلة)', 5, 1),
    // Day 19 - Sat Jan 9 (History 6 + Light English 11 = 6h)
    makeTask('ali', 19, 'history', 'درس تاريخ 6 (شرح وحل)', 3, 1),
    makeTask('ali', 19, 'english', 'محاضرة إنجليزي 11 (خفيفة)', 3, 2),
    // Day 20 - Sun Jan 10 (Light English 12 + Light English 13 = 6h)
    makeTask('ali', 20, 'english', 'محاضرة إنجليزي 12 (خفيفة)', 3, 1),
    makeTask('ali', 20, 'english', 'محاضرة إنجليزي 13 (خفيفة)', 3, 2),
    // Day 21 - Mon Jan 11 (Physics Review 4 = 4h)
    makeTask('ali', 21, 'physics', 'مراجعة فيزياء 4 — نظام 4×1 (شاملة الحل)', 4, 1),
    // Day 22 - Tue Jan 12 (History 7 + Light English 14 = 6h)
    makeTask('ali', 22, 'history', 'درس تاريخ 7 (شرح وحل)', 3, 1),
    makeTask('ali', 22, 'english', 'محاضرة إنجليزي 14 (خفيفة)', 3, 2),
    // Day 23 - Wed Jan 13 (English 15 = 4h)
    makeTask('ali', 23, 'english', 'محاضرة إنجليزي 15', 4, 1),
    // Day 24 - Thu Jan 14 (History 8 + Light English 16 = 6h)
    makeTask('ali', 24, 'history', 'درس تاريخ 8 (شرح وحل)', 3, 1),
    makeTask('ali', 24, 'english', 'محاضرة إنجليزي 16 (خفيفة)', 3, 2),
    // Day 25 - Fri Jan 15 (END-OF-CAMP FINAL GENERAL REVIEW ONLY — All Days 1–24!)
    makeTask('ali', 25, 'review', 'مراجعة عامة نهائية فيزياء (مراجعات 1–4)', 1.5, 1),
    makeTask('ali', 25, 'review', 'مراجعة عامة نهائية تاريخ (دروس 1–8)', 1.5, 2),
    makeTask('ali', 25, 'review', 'مراجعة عامة نهائية عربي وإنجليزي (4×1 + محاضرات 1–16)', 1.5, 3),
  ];
  return tasks;
}
