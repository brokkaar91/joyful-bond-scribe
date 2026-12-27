import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories';
import { NO_ANSWERS, answered, type Answers, type WeekQuestion } from '@/lib/checkIn';

/** What was answered on Sundays (src/lib/checkIn.ts): shared, so the question is gone everywhere at once. */
type CheckInState = {
  loaded: boolean;
  answers: Answers;
  load: () => Promise<void>;
  answer: (question: WeekQuestion, sunday: string, yes: boolean) => Promise<void>;
  /** "Delete everything". */
  forget: () => void;
};

const KEY = 'weekQuestion';

export const useCheckIn = create<CheckInState>((set, get) => ({
  loaded: false,
  answers: NO_ANSWERS,
  async load() {
    if (!get().loaded) set({ loaded: true, answers: await getSetting<Answers>(KEY, NO_ANSWERS).catch(() => NO_ANSWERS) });
  },
  async answer(question, sunday, yes) {
    set({ loaded: true, answers: answered(get().answers, question, sunday, yes) });
    await setSetting(KEY, get().answers);
  },
  forget: () => set({ loaded: false, answers: NO_ANSWERS }),
}));
