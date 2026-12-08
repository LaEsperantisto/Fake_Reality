// Jobs — employment and shift pay. Wages go through the bias model in
// society.js: the same hour is worth less for some Characters, which is the
// simulated society's prejudice, not an endorsement of it.
import { addMoney } from "./character.js";
import { wageMultiplier } from "./society.js";

export const JOBS = [
  { id: "bagger", name: "Bagger", minAge: 16, wageCentsPerHour: 900, shiftHours: 6 },
  { id: "cashier", name: "Cashier", minAge: 16, wageCentsPerHour: 1100, shiftHours: 6 },
  { id: "janitor", name: "Janitor", minAge: 18, wageCentsPerHour: 1300, shiftHours: 8 },
  { id: "clerk", name: "Office clerk", minAge: 18, minGpa: 0.7, wageCentsPerHour: 1800, shiftHours: 8 },
];

export const jobById = (id) => JOBS.find((job) => job.id === id);

// Eligibility: age minimum everywhere, grade point average for the clerk job.
export function canApply(character, job, age) {
  if (age < job.minAge) return false;
  if (job.minGpa && (character.school?.gpa ?? 0) < job.minGpa) return false;
  return true;
}

export function applyJob(character, id, day) {
  const job = jobById(id);
  if (!job) return false;
  character.job = { id, hiredDay: day, shiftsWorked: 0, lastWorkedDay: -1 };
  return true;
}

// Pay one shift. quality (0..1) scales the wage; the shift is recorded on
// the job so a day only pays once. Returns the cents paid.
export function shiftPay(character, quality, day) {
  const job = jobById(character.job.id);
  if (!job.wageCentsPerHour || !job.shiftHours) return 0; // e.g. barber pays per customer via the salon
  character.job.lastWorkedDay = day;
  character.job.shiftsWorked += 1;
  const cents = Math.round(
    job.wageCentsPerHour * job.shiftHours * quality * wageMultiplier(character)
  );
  addMoney(character, cents);
  return cents;
}