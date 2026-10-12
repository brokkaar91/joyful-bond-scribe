import { tr } from '@/i18n';

/**
 * Think first in three steps (Geoff, 2026-09-28: design B3). 1 — what is the
 * AI for? 2 — think yourself first, with a question at a time and a sourced
 * fact. 3 — take a sentence along that asks the AI for hints, not answers:
 * with hints people still learn (PNAS, 2025). Looking something up skips all
 * of it: AI is fine for that.
 */
export type ThinkKind = 'learn' | 'write' | 'code' | 'lookup';

export const THINK_KINDS: ThinkKind[] = ['learn', 'write', 'code', 'lookup'];

/** Seconds each think question stays before the next one. */
export const QUESTION_SEC = 40;

export function kindLabel(kind: ThinkKind): string {
  switch (kind) {
    case 'learn':
      return tr('Learning');
    case 'write':
      return tr('Writing');
    case 'code':
      return tr('Code');
    case 'lookup':
      return tr('Looking up');
  }
}

/** Three questions to think with, one at a time. */
export function thinkQuestions(kind: Exclude<ThinkKind, 'lookup'>): string[] {
  switch (kind) {
    case 'learn':
      return [
        tr('What do you already know about this?'),
        tr('What would your first step be if there were no AI?'),
        tr('Where exactly do you get stuck?'),
      ];
    case 'write':
      return [
        tr('What is the one thing you want to say?'),
        tr('Who are you writing this for?'),
        tr('What would your first sentence be?'),
      ];
    case 'code':
      return [
        tr('What should the code do, in one sentence?'),
        tr('Which part do you already know how to write?'),
        tr('Where exactly does it go wrong?'),
      ];
  }
}

/** Which question shows after `elapsedSec`, 0-based, staying on the last. */
export function questionIndex(elapsedSec: number, count = 3): number {
  return Math.min(count - 1, Math.max(0, Math.floor(elapsedSec / QUESTION_SEC)));
}

/** The opening sentence to paste into the AI chat. */
export function hintPrompt(kind: Exclude<ThinkKind, 'lookup'>): string {
  switch (kind) {
    case 'learn':
      return tr('Don’t give me the answer. Ask me questions and give hints, so I find it myself.');
    case 'write':
      return tr('Give me feedback on my text, but don’t write it for me.');
    case 'code':
      return tr('Explain how to approach this step by step, but don’t write the full code for me.');
  }
}
