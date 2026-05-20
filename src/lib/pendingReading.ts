import { supabase } from "@/integrations/supabase/client";

const KEY = "pendingReading";

export interface PendingReading {
  content: string;
  answers?: unknown;
  questions?: unknown;
}

export function savePendingReading(p: PendingReading) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(p));
  } catch { /* ignore */ }
}

/**
 * If a pending reading exists in sessionStorage, insert it into `readings`
 * for the given user and return the new reading id. Clears the key after.
 */
export async function consumePendingReading(userId: string): Promise<string | null> {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(KEY);
  } catch { /* ignore */ }
  if (!raw) return null;

  let pending: PendingReading;
  try {
    pending = JSON.parse(raw);
  } catch {
    sessionStorage.removeItem(KEY);
    return null;
  }

  // Pull answers/questions from soulDirection if not embedded.
  let answers: unknown = pending.answers;
  let questions: unknown = pending.questions;
  if (!answers || !questions) {
    try {
      const sd = sessionStorage.getItem("soulDirection");
      if (sd) {
        const parsed = JSON.parse(sd);
        answers = answers ?? parsed.answers ?? {};
        questions = questions ?? parsed.questions ?? [];
      }
    } catch { /* ignore */ }
  }

  const title =
    (pending.content.split("\n").find((l) => l.startsWith("# "))?.slice(2) ??
      "Your Soul Direction").trim();

  const { data, error } = await supabase
    .from("readings")
    .insert({
      user_id: userId,
      title,
      content: pending.content,
      answers: (answers ?? {}) as never,
      questions: (questions ?? []) as never,
    })
    .select("id")
    .single();

  sessionStorage.removeItem(KEY);
  if (error || !data) return null;
  return data.id;
}
