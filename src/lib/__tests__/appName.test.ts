import { appName, looksLikePackageName, readableAppName } from '../appName';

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
