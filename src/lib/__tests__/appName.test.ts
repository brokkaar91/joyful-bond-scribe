import { setLanguage, tr, type Language } from '../../i18n';
import { appName, isUnnamed, looksLikePackageName, nameList, readableAppName, spokenName } from '../appName';

describe('appName', () => {
  it('uses the first real name it is given', () => {
    expect(appName('com.whatsapp', undefined, 'WhatsApp')).toBe('WhatsApp');
    expect(appName('com.instagram.android', 'Instagram', 'Insta')).toBe('Instagram');
  });

  it('never shows a system name, even one saved as the label', () => {
    expect(appName('com.whatsapp', 'com.whatsapp')).toBe('Whatsapp');
    expect(appName('com.instagram.android', 'com.instagram.android', '')).toBe('Instagram');
  });

  it('falls back to known apps, then a readable guess', () => {
    expect(appName('com.zhiliaoapp.musically')).toBe('TikTok');
    expect(appName('org.telegram.messenger')).toBe('Telegram');
    expect(appName('com.android.chrome')).toBe('Chrome');
    expect(appName('nl.nos.app')).toBe('Nos');
  });
});

describe('looksLikePackageName and readableAppName', () => {
  it('tells a package name from a real one', () => {
    expect(looksLikePackageName('com.whatsapp')).toBe(true);
    expect(looksLikePackageName('WhatsApp')).toBe(false);
    expect(looksLikePackageName('Google Maps')).toBe(false);
    expect(looksLikePackageName('Dr. Oetker')).toBe(false);
  });

  it('turns the meaningful part into a name', () => {
    expect(readableAppName('com.spotify.music')).toBe('Spotify');
    expect(readableAppName('com.google.android.youtube')).toBe('Youtube');
    expect(readableAppName('com.snapchat.android')).toBe('Snapchat');
  });
});

describe('an app whose name an iPhone keeps to itself', () => {
  const HIDDEN = 'ios.0123456789ab';
  afterEach(() => setLanguage('en'));

  it('is “this app”, never its id, also when that was stored in another language', () => {
    expect(isUnnamed(HIDDEN)).toBe(true);
    expect(isUnnamed('com.instagram.android')).toBe(false);
    setLanguage('nl');
    expect(appName(HIDDEN, '')).toBe('deze app');
    expect(appName(HIDDEN, 'this app')).toBe('deze app');
    expect(appName(HIDDEN, 'Instagram')).toBe('Instagram');
  });

  it('is read out by what its id gives away, when it has one', () => {
    expect(spokenName('ios.com.king.candycrushsaga', '')).toBe('Candycrushsaga');
    expect(spokenName(HIDDEN, '')).toBe('this app');
    expect(spokenName('com.netflix.mediaclient', 'Netflix')).toBe('Netflix');
  });

  it('still reads as a sentence, in every language', () => {
    const said = (l: Language, key: string) => {
      setLanguage(l);
      return tr(key, { app: appName(HIDDEN) });
    };
    expect(said('en', 'A pause before {app}')).toBe('A pause before this app');
    expect(said('nl', 'A pause before {app}')).toBe('Even pauze vóór deze app');
    expect(said('de', 'A pause before {app}')).toBe('Eine Pause vor dieser App');
    expect(said('fr', 'A pause before {app}')).toBe('Une pause avant cette app');
    expect(said('en', '{app} is paused')).toBe('This app is paused');
    expect(said('nl', '{app} is paused')).toMatch(/^Deze app /);
    expect(said('de', '{app} is paused')).toMatch(/^Diese App /);
    expect(said('fr', '{app} is paused')).toMatch(/^Cette app /);
  });

  it('is counted where names would stand in a row', () => {
    const named = [{ package: 'com.instagram.android', label: 'Instagram' }, { package: 'com.zhiliaoapp.musically', label: 'TikTok' }];
    expect(nameList(named)).toBe('Instagram, TikTok');
    expect(nameList([])).toBe('');
    expect(nameList([...named, { package: HIDDEN, label: '' }])).toBe('3 apps');
    expect(nameList([{ package: HIDDEN, label: '' }])).toBe('1 app');
  });
});
