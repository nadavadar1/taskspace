import type { Priority, Status, ViewType } from "./types";

export const PRIORITIES: { key: Priority; label: string; color: string; rank: number }[] = [
  { key: "urgent", label: "דחוף", color: "#dc2626", rank: 0 },
  { key: "high", label: "גבוהה", color: "#f97316", rank: 1 },
  { key: "medium", label: "בינונית", color: "#eab308", rank: 2 },
  { key: "low", label: "נמוכה", color: "#64748b", rank: 3 },
];

export const STATUSES: { key: Status; label: string; color: string }[] = [
  { key: "new", label: "חדשה", color: "#6366f1" },
  { key: "in_progress", label: "בעבודה", color: "#0ea5e9" },
  { key: "on_hold", label: "בהשהייה", color: "#a855f7" },
  { key: "done", label: "הושלמה", color: "#22c55e" },
  { key: "not_done", label: "לא בוצעה", color: "#78716c" },
];

/** A task is closed once it is done, or it was decided it won't be done (with a reason). Closed tasks are not "open", overdue or reminded. */
export function isClosed(status: Status): boolean {
  return status === "done" || status === "not_done";
}

/**
 * A standing routine (morning / night): lives only in the routine card, never as a dated to-do.
 * shortcut: recognised by "רוטינ" in the title; add a real flag if routines grow beyond morning/night.
 */
export function isRoutine(t: { title: string }): boolean {
  return /רוטינ/.test(t.title);
}

/** Places with their own travel time, in minutes. Matched against the title; checked before the 30-minute default. */
// shortcut: rough door-to-door minutes from home, not live traffic; change a number when Nadav says so.
const PLACE_LEAVE: [RegExp, number][] = [
  [/סביון/, 40],
  [/בני ציון/, 40],
  [/דקל/, 30],
  [/גבעת שמואל|ההורים|אצל אמא/, 35],
  [/קריה|בסיס/, 45],
  [/אקדמית|שיעור|ביפו/, 10],
];

/** Things done away from home: a timed task like this gets "לצאת עכשיו" 30 minutes before, unless a place says otherwise. */
const AWAY =
  /פאדל|טניס|כדורגל|כדורסל|אימון|ריצה|שחי[יו]ה|חדר כושר|יוגה|פילאטיס|מבחן|בחינה|בוחן|שיעור|פגישה|ראיון|כנס|סדנה|רופא|מרפאה|קופת חולים|מספרה|שיניים|(^|\s)תור(\s|$)|יום הולדת|חתונה|מסיבה|הופעה|דייט/;
const ONLINE = /זום|טלפונ|אונליין|וידאו|שיחת/;

/** Minutes to leave before a timed task, from its title; null when it is not somewhere to go. */
export function defaultLeave(title: string): number | null {
  const place = PLACE_LEAVE.find(([re]) => re.test(title));
  if (place) return place[1];
  // "לשלוח ל...", "להכין ל..." is a to-do about the meeting, not the meeting itself
  return AWAY.test(title) && !ONLINE.test(title) && !/^ל/.test(title.trim()) && !isRoutine({ title }) ? 30 : null;
}

/**
 * A class in "לימודים": timed, and not a to-do ("ללמוד ל..."). It is kept as an event, so the app, the week strip and
 * the assistant see it and it never goes overdue, but it is left out of the iPhone feed: the college's own calendar
 * already has it. Exams stay in the feed.
 * shortcut: recognised by space name and wording; add a real flag if another calendar gets synced the same way.
 */
export function isLesson(t: { title: string; due_time: string | null }, spaceName: string): boolean {
  return spaceName === "לימודים" && !!t.due_time && !/^ל/.test(t.title.trim()) && !/בחינה|מבחן|בוחן/.test(t.title);
}

/** Something still to do: not closed, not a calendar event (shown in the calendar and "upcoming"), not a routine. */
export function isOpenTask(t: { status: Status; is_event?: boolean; title: string }): boolean {
  return !isClosed(t.status) && !t.is_event && !isRoutine(t);
}

export const VIEWS: { key: ViewType; label: string; description: string }[] = [
  { key: "kanban", label: "קנבן", description: "עמודות לפי סטטוס, גוררים משימות ביניהן" },
  { key: "todo", label: "רשימת TODO", description: "רשימה עם וי, ממוינת לפי עדיפות" },
  { key: "calendar", label: "לוח שנה", description: "חודש שלם, כל משימה על תאריך היעד שלה" },
];

export const SPACE_COLORS = [
  "#3b82f6",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#06b6d4",
  "#ef4444",
  "#84cc16",
  "#6366f1",
  "#14b8a6",
];

export const PRIORITY_MAP = Object.fromEntries(PRIORITIES.map((p) => [p.key, p])) as Record<
  Priority,
  (typeof PRIORITIES)[number]
>;
export const STATUS_MAP = Object.fromEntries(STATUSES.map((s) => [s.key, s])) as Record<
  Status,
  (typeof STATUSES)[number]
>;

export const PRIORITY_KEYS = PRIORITIES.map((p) => p.key);
export const STATUS_KEYS = STATUSES.map((s) => s.key);
export const VIEW_KEYS = VIEWS.map((v) => v.key);
