import { QUESTION_SEC, THINK_KINDS, hintPrompt, questionIndex, thinkQuestions } from '../thinkFirst';

describe('Think first in three steps', () => {
  it('has three questions and a hint sentence for every kind but looking up', () => {
    for (const kind of THINK_KINDS) {
      if (kind === 'lookup') continue;
      expect(thinkQuestions(kind)).toHaveLength(3);
      expect(hintPrompt(kind).length).toBeGreaterThan(20);
    }
  });

  it('shows one question at a time, and stays on the last', () => {
    expect(questionIndex(0)).toBe(0);
    expect(questionIndex(QUESTION_SEC - 1)).toBe(0);
    expect(questionIndex(QUESTION_SEC)).toBe(1);
    expect(questionIndex(2 * QUESTION_SEC + 5)).toBe(2);
    expect(questionIndex(600)).toBe(2);
    expect(questionIndex(-3)).toBe(0);
  });

  it('asks for hints, not answers, when learning', () => {
    expect(hintPrompt('learn')).toMatch(/hints/);
  });
});
