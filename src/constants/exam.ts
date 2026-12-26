// TNPSC Group 4: 200 questions, 300 marks, 3 hours, no negative marking.
// Each paper here is one 100-question half, so it gets half the time.
export const MARKS_PER_QUESTION = 1.5;
export const SECONDS_PER_QUESTION = 54;

export const formatMarks = (marks: number) => (Number.isInteger(marks) ? String(marks) : marks.toFixed(1));

export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seconds = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${seconds}` : `${m}:${seconds}`;
}
