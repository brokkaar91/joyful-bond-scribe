import { create } from 'zustand';

/**
 * Android started Turtle Mode for an app that was opened, and its shield is on
 * the way. Until it is there nothing else is drawn: a glimpse of Today is only
 * confusing, and drawing it made the shield come later (2026-12-27).
 */
export const useStart = create<{ waiting: boolean }>(() => ({ waiting: false }));
