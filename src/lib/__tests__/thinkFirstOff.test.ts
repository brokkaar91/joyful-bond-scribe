import { FEATURES } from '../../config/features';
import { categoryFor, withThinkFirst } from '../../data/apps';

describe('AI apps while Think first is off (switched off)', () => {
  it('pauses an AI app like any other chosen app', () => {
    expect(FEATURES.ai).toBe(false);
    expect(withThinkFirst('ai')).toBe('scroll');
    expect(categoryFor('com.openai.chatgpt')).toBe('scroll');
  });

  it('leaves every other kind of app as it is', () => {
    expect(withThinkFirst('scroll')).toBe('scroll');
    expect(withThinkFirst('other')).toBe('other');
    expect(categoryFor('com.instagram.android')).toBe('scroll');
  });
});
