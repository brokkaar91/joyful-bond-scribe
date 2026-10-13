import { joinAtMidnight } from '../dayRing';

describe('joinAtMidnight', () => {
  it('joins the two halves of a night block into one arc past midnight', () => {
    expect(
      joinAtMidnight([
        { from: 0, to: 7, color: 'v' },
        { from: 9, to: 12, color: 's' },
        { from: 23, to: 24, color: 'v' },
      ]),
    ).toEqual([
      { from: 9, to: 12, color: 's' },
      { from: 23, to: 31, color: 'v' },
    ]);
  });

  it('leaves blocks of another colour apart', () => {
    expect(joinAtMidnight([{ from: 0, to: 2, color: 'a' }, { from: 22, to: 24, color: 'b' }])).toHaveLength(2);
  });
});
