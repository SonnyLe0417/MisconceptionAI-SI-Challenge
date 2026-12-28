import { z } from "zod";
import { skills } from "./taxonomy";

// Only this tab's synthetic walkthrough reads this record. Keep work, answers,
// identifiers and live classroom data out of the record.
const key = "walkthrough.event";
export const sampleEvent = z.object({
  skill: z.int().min(0).max(skills.length - 1),
  resolved: z.boolean(),
  transfer: z.enum(["first", "retry", "recovered"]).optional(),
});
export type SampleEvent = z.infer<typeof sampleEvent>;

export function tourEvent(skill?: number, resolved = false, transfer?: SampleEvent["transfer"]) {
  try {
    if (skill !== undefined) {
      if (skill < 0) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({ skill, resolved, transfer }));
    }
    const value = sampleEvent.safeParse(JSON.parse(sessionStorage.getItem(key) || "null"));
    return value.success ? value.data : null;
  } catch {
    return null;
  }
}
