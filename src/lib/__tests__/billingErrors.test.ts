import { purchaseFailure, restoreMessage } from '../billingErrors';

describe('purchaseFailure', () => {
  it('stays quiet when the user cancels', () => {
    expect(purchaseFailure({ code: '1' })).toMatchObject({ cancelled: true, message: '' });
    expect(purchaseFailure({ userCancelled: true })).toMatchObject({ cancelled: true, message: '' });
  });
  it('explains a pending payment without saying nothing was charged', () => {
    const f = purchaseFailure({ code: '20' });
    expect(f.pending).toBe(true);
    expect(f.message).toBe('Your payment is being processed. Premium will unlock automatically once Google Play confirms it.');
    expect(f.message).not.toMatch(/charged/i);
  });
  it('offers restore when the item is already owned', () => {
    for (const code of ['6', '7']) {
      expect(purchaseFailure({ code })).toMatchObject({ restore: true, message: 'You already own this. Tap Restore purchases to unlock it.' });
    }
  });
  it('has its own network message', () => {
    expect(purchaseFailure({ code: '10' }).message).toBe('No connection to Google Play. Check your internet and try again.');
  });
  it('gives a plain message for anything else, never "Nothing was charged"', () => {
    const f = purchaseFailure({ code: '2' });
    expect(f.message).toBe('Something went wrong with Google Play. Please try again.');
    expect(purchaseFailure({}).message).not.toMatch(/Nothing was charged/);
  });
});

describe('restoreMessage', () => {
  it('keeps "nothing found" apart from "could not reach Google Play"', () => {
    expect(restoreMessage('none')).toBe('No earlier purchase was found on this Google account.');
    expect(restoreMessage('error')).toBe('Couldn’t reach Google Play. Check your connection and try again.');
    expect(restoreMessage('error')).not.toMatch(/found/);
    expect(restoreMessage('restored')).toBe('Premium is back.');
  });
});
