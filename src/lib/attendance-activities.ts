import { sqlDate } from "./validation";

export const ACTIVITY_CODES = [
  "kehadiran",
  "dhuha",
  "dhuhur",
  "keputrian",
  "ashar",
  "maghrib",
  "isya",
  "shubuh",
] as const;

export type ActivityCode = typeof ACTIVITY_CODES[number];

export type AttendanceActivity = {
  code: ActivityCode;
  label: string;
  start: string; // HH:MM
  end: string;   // HH:MM
  fridayOnly?: boolean;
  hasLate?: boolean;
  lateAfter?: string; // HH:MM:SS
};

export const ATTENDANCE_ACTIVITIES: readonly AttendanceActivity[] = [
  { code: "shubuh", label: "Sholat Shubuh", start: "04:00", end: "05:29" },
  { code: "kehadiran", label: "Kehadiran", start: "05:30", end: "07:30", hasLate: true, lateAfter: "07:00:00" },
  { code: "dhuha", label: "Sholat Dhuha", start: "07:31", end: "10:30" },
  { code: "dhuhur", label: "Sholat Dhuhur", start: "11:30", end: "14:00" },
  { code: "keputrian", label: "Keputrian", start: "11:30", end: "14:00", fridayOnly: true },
  { code: "ashar", label: "Sholat Ashar", start: "14:30", end: "17:00" },
  { code: "maghrib", label: "Sholat Maghrib", start: "17:30", end: "18:45" },
  { code: "isya", label: "Sholat Isya", start: "18:46", end: "23:59" },
];

// Urutan tampil menu & ringkasan harian sesuai permintaan client
export const ACTIVITY_DISPLAY_ORDER: readonly ActivityCode[] = [
  "kehadiran",
  "dhuha",
  "dhuhur",
  "keputrian",
  "ashar",
  "maghrib",
  "isya",
  "shubuh",
];

const BY_CODE = new Map(ATTENDANCE_ACTIVITIES.map((item) => [item.code, item]));

export function getActivity(code: string): AttendanceActivity {
  return BY_CODE.get(code as ActivityCode) ?? {
    code: "kehadiran",
    label: code,
    start: "00:00",
    end: "23:59",
  };
}

export function isActivityCode(value: string | undefined | null): value is ActivityCode {
  return Boolean(value && BY_CODE.has(value as ActivityCode));
}

export function isFriday(dateStr: string): boolean {
  return sqlDate(dateStr).getUTCDay() === 5;
}

export function orderedActivities(dateStr?: string): AttendanceActivity[] {
  const friday = dateStr ? isFriday(dateStr) : true;
  return ACTIVITY_DISPLAY_ORDER
    .map((code) => BY_CODE.get(code)!)
    .filter((item) => !item.fridayOnly || friday);
}

export function detectActiveActivity(dateStr: string, timeStr: string) {
  const hhmm = timeStr.slice(0, 5);
  const friday = isFriday(dateStr);
  const slot = ATTENDANCE_ACTIVITIES.find(
    (item) => !item.fridayOnly && hhmm >= item.start && hhmm <= item.end,
  ) ?? null;

  const fridayDual = Boolean(slot && slot.code === "dhuhur" && friday);

  // Cari jadwal berikutnya pada hari yang sama (atau shubuh besok jika sudah lewat isya)
  const upcoming = ATTENDANCE_ACTIVITIES.find(
    (item) => !item.fridayOnly && item.start > hhmm,
  ) ?? ATTENDANCE_ACTIVITIES[0];

  return { active: slot, fridayDual, next: slot ? null : upcoming };
}

export function resolveStudentActivity(
  requested: string | null | undefined,
  dateStr: string,
  timeStr: string,
  gender: "laki_laki" | "perempuan" | null | undefined,
): ActivityCode | null {
  if (requested && requested !== "auto") {
    return isActivityCode(requested) ? requested : null;
  }
  const { active, fridayDual } = detectActiveActivity(dateStr, timeStr);
  if (!active) return null;
  if (fridayDual && gender === "perempuan") return "keputrian";
  return active.code;
}
