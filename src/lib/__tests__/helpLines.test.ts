import { HELP_LINES, helpLinesFor } from '@/data/help';

const ids = (lines: { id: string }[]) => lines.map((l) => l.id);

describe('help lines', () => {
  it('every line has a unique id and an https address', () => {
    expect(new Set(ids(HELP_LINES)).size).toBe(HELP_LINES.length);
    for (const l of HELP_LINES) expect(l.url.startsWith('https://')).toBe(true);
  });

  it('Dutch shows the Netherlands and Flanders, gambling first on the gambling screen', () => {
    const lines = helpLinesFor('gambling', 'nl', null);
    expect(lines.every((l) => l.country === 'NL' || l.country === 'BE')).toBe(true);
    expect(ids(lines)).toContain('tele-onthaal');
    expect(ids(lines)).not.toContain('tele-accueil');
    expect(lines[0]?.about).toBe('gambling');
  });

  it('German shows Germany, Austria and Switzerland', () => {
    const countries = new Set(helpLinesFor('gambling', 'de', null).map((l) => l.country));
    expect([...countries].sort()).toEqual(['AT', 'CH', 'DE']);
  });

  it('French shows France and French-speaking Belgium', () => {
    const lines = ids(helpLinesFor('adult', 'fr', null));
    expect(lines).toEqual(expect.arrayContaining(['sos-amitie', 'tele-accueil', 'joueurs-info-service', 'anj', 'epis']));
    expect(lines).not.toContain('tele-onthaal');
  });

  it('the phone’s own country wins when we have lines for it', () => {
    const lines = helpLinesFor('gambling', 'en', 'AT');
    expect(ids(lines)).toEqual(['telefonseelsorge-at']);
    expect(ids(helpLinesFor('gambling', 'en', 'US'))).toEqual(ids(helpLinesFor('gambling', 'en', null)));
  });

  it('on the adult screen the listening lines come before the gambling ones', () => {
    const lines = helpLinesFor('adult', 'de', null);
    expect(lines[0]?.about).toBe('any');
  });
});
