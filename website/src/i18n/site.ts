import { de } from './site-de';
import { fr } from './site-fr';

/**
 * Every text on the site. English lives at /, Dutch at /nl/, German at /de/
 * and French at /fr/. English and Dutch have every page; German and French
 * (Geoff, 2026-12-13) have the pages in PARTIAL_PAGES, and link to the English
 * version of the rest. Words in [BRACKETS] are placeholders Geoff fills in
 * before launch (see website/README.md, "Before launch").
 */
export type Lang = 'en' | 'nl' | 'de' | 'fr';

/** The languages that have every page of the site. */
export type FullLang = 'en' | 'nl';

export const LANGS: Lang[] = ['en', 'nl', 'de', 'fr'];

/** Each language in its own name, for the language switch. */
export const LANG_NAMES: Record<Lang, string> = { en: 'English', nl: 'Nederlands', de: 'Deutsch', fr: 'Français' };

/** For og:locale and dates. */
export const LOCALES: Record<Lang, string> = { en: 'en_GB', nl: 'nl_NL', de: 'de_DE', fr: 'fr_FR' };

export const SITE_URL = 'https://getscreenlimit.com';

/** The pages German and French have: the homepage, the waitlist pages, the key page and the manual. */
const PARTIAL_PAGES = [/^\/$/, /^\/waitlist\/(check-email|confirmed)\/?$/, /^\/key\/?$/, /^\/help(\/[a-z-]+)?\/?$/];

/** Whether a page ('/privacy', '/help/blocks') exists in a language. */
export function hasPage(lang: Lang, path: string): boolean {
  if (lang === 'en' || lang === 'nl') return true;
  return PARTIAL_PAGES.some((re) => re.test(path));
}

/**
 * A path on the site in the given language: '/privacy' → '/nl/privacy'. A page
 * German or French doesn't have stays on its English address.
 */
export function localPath(lang: Lang, path: string): string {
  if (lang === 'en' || !hasPage(lang, path.split('#')[0]!.split('?')[0]!)) return path;
  return path === '/' ? `/${lang}/` : `/${lang}${path}`;
}

/** Splits '/de/help/' into its language and its page path ('/help/'). */
export function splitPath(pathname: string): { lang: Lang; path: string } {
  const m = /^\/(nl|de|fr)(\/.*)?$/.exec(pathname);
  if (!m) return { lang: 'en', path: pathname };
  return { lang: m[1] as Lang, path: m[2] && m[2] !== '' ? m[2] : '/' };
}

/** This page in every language that has it, for the language switch and hreflang. */
export function pageLangs(pathname: string): { lang: Lang; path: string }[] {
  // The "not found" pages have no counterpart at a fixed address: go home.
  const { path } = splitPath(pathname);
  const page = /\/404(\.html|\/)?$/.test(pathname) ? '/' : path;
  return LANGS.filter((l) => hasPage(l, page)).map((l) => ({ lang: l, path: l === 'en' ? page : page === '/' ? `/${l}/` : `/${l}${page}` }));
}

export const PRICES = {
  en: { yearly: '€39.99', perMonth: '€3.33', monthly: '€6.99', student: '€19.99', lifetime: '€59.99', lifetimeLater: '€119.99', discount: '50%' },
  nl: { yearly: '€39,99', perMonth: '€3,33', monthly: '€6,99', student: '€19,99', lifetime: '€59,99', lifetimeLater: '€119,99', discount: '50%' },
  de: { yearly: '39,99 €', perMonth: '3,33 €', monthly: '6,99 €', student: '19,99 €', lifetime: '59,99 €', lifetimeLater: '119,99 €', discount: '50 %' },
  fr: { yearly: '39,99 €', perMonth: '3,33 €', monthly: '6,99 €', student: '19,99 €', lifetime: '59,99 €', lifetimeLater: '119,99 €', discount: '50 %' },
} as const;

/**
 * The US prices set by hand in Play Console (docs/PREMIUM-SETUP.md), shown next to
 * the euro prices on the English site only. Google Play shows every buyer their own currency.
 */
export const USD_PRICES = { yearly: '$39.99', monthly: '$6.99', student: '$19.99', lifetime: '$59.99', lifetimeLater: '$119.99' } as const;

type Pair = readonly [string, string];

const en = {
  meta: {
    title: 'ScreenLimit: Screen Time Guard · Block apps, Scroll limit & Focus',
    description:
      'ScreenLimit puts a short pause before the apps you choose and steps in when you get stuck doomscrolling. Block apps and websites. Android, coming soon.',
    ogAlt: 'ScreenLimit: Screen Time Guard. Block apps, Scroll limit & Focus.',
  },
  skip: 'Skip to content',
  nav: {
    how: 'How it works',
    doom: 'Scroll limit',
    features: 'Features',
    think: 'Think first',
    science: 'Science',
    help: 'Help',
    blog: 'Blog',
    pricing: 'Pricing',
    faq: 'FAQ',
    menu: 'Menu',
    home: 'ScreenLimit home',
    language: 'Language',
    languageLabel: 'Choose a language',
  },
  cta: 'Join the waitlist',
  form: {
    email: 'Email address',
    placeholder: 'you@email.com',
    phone: 'My phone:',
    android: 'Android',
    iphone: 'iPhone',
    beta: 'I’d like to test the beta before launch (Android)',
    consent:
      'We email you when ScreenLimit launches: one confirmation email first, no spam, unsubscribe anytime. For ages 16 and over.',
    privacy: 'Privacy',
    sending: 'One moment…',
    invalid: 'That doesn’t look like an email address.',
    error: 'Something went wrong on our side. Please try again in a minute.',
    offline: 'No connection. Check your internet and try again.',
    successTitle: 'Almost there — check your inbox.',
    successBody: 'Tap the link in the email we just sent to confirm your place on the waitlist.',
    testMode: 'Test mode: the waitlist is not connected yet, so nothing was saved.',
  },
  hero: {
    chips: ['Android · coming soon', 'Launch offer: lifetime 50% off'] as Pair,
    title: 'Use your phone. Don’t let it use you.',
    lead: 'ScreenLimit is your Screen Time Guard: block apps, set a Scroll limit and focus. It stops you before the apps that pull you in, so you choose what happens next. Gentle when you want it, firm when you need it.',
    small: 'Free to start · No account needed · Your data stays on your phone',
    shotPause: 'The ScreenLimit pause: the shield closes over the app and breathes with you, with your minutes and opens today.',
    shotThink: 'Think first: two minutes of your own thinking before the AI.',
  },
  recognition: {
    title: 'You open it before you’ve decided to.',
    lead: 'Not because you lack willpower. Most phone use is habit: the hand is faster than the thought. ScreenLimit gives the thought a moment to catch up.',
    moments: [
      ['23:47, in bed', 'One more video turns into forty minutes.'],
      ['Studying', 'You meant to check one message.'],
      ['On the couch', 'You pick it up without noticing, again and again.'],
    ] as Pair[],
  },
  how: {
    eyebrow: 'How it works',
    title: 'A moment between impulse and action.',
    steps: [
      ['Choose your apps', 'Instagram, TikTok, YouTube, whatever pulls you in.'],
      ['Open them as usual', 'ScreenLimit steps in with a short breathing pause, and shows your minutes there today and how often you opened it.'],
      ['You choose', 'Do something else, or open it anyway. Keep scrolling, and the Scroll limit takes over. Each open that day makes the next pause a little longer. No lectures.'],
    ] as Pair[],
  },
  timers: {
    eyebrow: 'App limit',
    title: 'An App limit per app. See what you win.',
    lead: 'Give each app its own minutes a day, a bit under what you use now. ScreenLimit adds up what that wins you back: per week, per year, and by the time you are 80.',
    points: [
      ['Set in one step', 'Right after choosing your apps, with − and +. Your time back changes as you go.'],
      ['A heads-up at 80%', 'Open an app with most of its time used, and you hear it once that day.'],
      ['Then a longer pause, never a lock', '“Instagram’s 30 minutes are up for today.” You can still carry on.'],
      ['Your goal on Today', 'Time back this week, next to the goal your timers set.'],
    ] as Pair[],
    shot: 'App limit in ScreenLimit: a limit per app, and the time back a week they add up to.',
  },
  doom: {
    chip: 'New: Scroll limit',
    eyebrow: 'New · Scroll limit · Free',
    title: 'Stuck in the scroll? It steps in.',
    lead: 'After 15 minutes of scrolling without a break, a pause opens right inside the app. Keep going and the next one lasts a little longer. It never blocks: carrying on is always possible.',
    points: [
      ['A little longer each time', '8, then 16, then 24 seconds to breathe before “5 more minutes”.'],
      ['One honest question', 'Do you feel better than when you started? Your answers stay on your phone.'],
      ['Your night in view', 'After 23:00 the pause turns dark and shows how much sleep is left before your alarm. With Premium it can come sooner, too.'],
      ['A scroll meter', 'See how far your thumb went, in meters. It also tells scrolling from watching: a long video or podcast never gets a pause.'],
      ['A screen that dims', 'Keep going and the screen slowly gets darker and warmer. Premium.'],
    ] as Pair[],
    shotPause: 'The Scroll limit by day: how far your thumb scrolled, with a sourced fact.',
    shotToday: 'Today in ScreenLimit: time back this week, and how often you let go.',
  },
  ladder: {
    eyebrow: 'Block your way',
    title: 'As gentle, or as firm, as you need.',
    lead: 'Start with a pause. Add blocks for the hours that matter. When you really mean it, switch on Strict mode. You decide how far it goes.',
    firmness: 'Firmness {n} of 4',
    rungs: [
      ['Pause', 'Breathe with the shield before the app opens, a little longer each time that day. Then do something else, or open it, and the Scroll limit takes over.', 'Free', 1],
      ['Focus now', 'Slide how long your apps rest, from 5 minutes up to 4 hours. You can stop early.', 'Free up to 30 min', 2],
      ['Scheduled blocks', 'Bedtime, study, deep work: start from a ready-made template, pick the apps that pull you most and turn the hour wheels. They start on their own.', '1 free', 3],
      ['Strict mode', 'A block you can’t stop halfway. Still need an app? Wait 15 minutes first: the urge usually passes on its own. A real emergency? Hold for 3 seconds and it opens right away, 3 times a week.', 'Premium', 4],
      ['Site block', 'The same blocks for sites in your browser.', 'Premium', 4],
      ['Gambling and adult sites', 'Two switches, and they stay closed in your browser. Lock them for weeks; a friend can hold the key.', 'Free', 4],
    ] as (readonly [string, string, string, number])[],
    shotBlocks: 'Your blocks in ScreenLimit: today at a glance, bedtime and deep work, and ready-made templates.',
    shotStrict: 'Strict mode: a 15-minute wait before an app opens early.',
  },
  think: {
    eyebrow: 'Only in ScreenLimit · Think first',
    title: 'Think first, then ask for hints.',
    lead: 'When you open ChatGPT, Gemini or Claude, ScreenLimit asks what it is for. Looking something up? It opens right away. Learning, writing or code? Think for two minutes yourself, with one question at a time, then take a sentence along that asks the AI for hints instead of answers. With hints you still learn.',
    factId: 'pnas-2025-maths-drop',
    link: 'How Think first works',
    shot: 'Think first in ScreenLimit: two minutes of your own thinking before ChatGPT opens, with a fact about AI.',
  },
  feed: {
    eyebrow: 'Feed block',
    title: 'Keep the app. Lose the feed.',
    lead: 'Hide Reels, Explore, Shorts and For You. Messages, search and profiles stay, so you can still reply to your friends. Every time, you see how often you skipped the feed today.',
    shot: 'The Feed block: Reels skipped 7 times today, with the week and a sourced fact.',
  },
  numbers: {
    eyebrow: 'Honest numbers',
    title: 'See the time you really win back.',
    lead: 'Measured by Android itself, never guessed. Per app, for today, the week or the month, compared with your usual before ScreenLimit. Start with a 7-day challenge and see where you land.',
    shot: 'Today in ScreenLimit: time back this week, and where your time went per app.',
  },
  week: {
    eyebrow: 'Your week · Premium',
    title: 'Your whole week, on one screen.',
    lead: 'Every week, one report about your own seven days: what you won back, your trend over the weeks, where the time went, when you reach for your phone and how often you let it go. Only what your phone measured: a tile without enough data is left out, never guessed.',
    points: [
      ['Everything at a glance', 'Small charts per tile, no scrolling through screens.'],
      ['Share your week in one tap', 'One image in story size, for your Instagram story or a group chat.'],
      ['Totals only', 'A shared image never names your apps. What you did with your time stays yours.'],
    ] as Pair[],
    shot: 'Your week in ScreenLimit: your hardest hour, in a heatmap of the week.',
    shotCard: 'A shared week from ScreenLimit: 8h 17m won back, day by day, with six numbers.',
  },
  challenge: {
    eyebrow: '7-day challenge',
    title: 'Seven days. Something new every day.',
    lead: 'Premium starts with 7 days free, and the challenge starts with it. Everything is on from day one; each day puts one part forward, with three short steps on how it works. On day 7 you see what you won back.',
    day: 'Day {n}',
    days: [
      ['Strict mode', 'Blocks that hold'],
      ['Scroll limit', 'A pause mid-scroll'],
      ['Site block', 'Blocked too'],
      ['Every app', 'No limit of 3'],
      ['Blocks on a schedule', 'Bedtime, work, study'],
      ['Longer focus', 'Up to 4 hours'],
      ['Your report', 'What you won back'],
    ] as Pair[],
    shot: 'The 7-day challenge in ScreenLimit: day 4 of 7, a feature for every day, and the time won back so far.',
  },
  friends: {
    eyebrow: 'Invite friends',
    title: 'Bring friends. Earn Premium.',
    lead: 'Share your own link from the app. A friend counts once they installed ScreenLimit, set it up and used it on 3 days. Your friends never pay anything.',
    tiers: [
      ['3 friends', 'A month of Premium'],
      ['5 friends', 'A year of Premium'],
      ['10 friends', 'Premium for life'],
    ] as Pair[],
    privacy: 'We never know who your friends are, only that someone joined through your link. No names, no screen time.',
    shot: 'Invite friends in ScreenLimit: three rewards to unlock, and how a friend counts.',
  },
  trust: [
    ['No account needed', 'Install, choose your apps, done.'],
    ['Stays on your phone', 'Your usage is never uploaded.'],
    ['No ads, no trackers', 'Not in the app. Not on this site.'],
    ['Uninstall anytime', 'Your phone stays yours.'],
  ] as Pair[],
  compare: {
    title: 'How ScreenLimit compares',
    columns: ['ScreenLimit', 'Digital Wellbeing', 'Typical blockers'] as readonly string[],
    feature: 'Feature',
    yes: 'Yes',
    no: 'No',
    varies: 'Varies',
    rows: [
      ['A pause before an app opens', 'y', 'y*', 'some'],
      ['A pause that grows each time you open the app', 'y', 'no', 'some'],
      ['Choose gentle or strict', 'y', 'no', 'some'],
      ['Block websites', 'y', 'no', 'y'],
      ['Time back against your own week before', 'y', 'no', 'some'],
      ['A pause in the middle of a long scroll', 'y', 'no', 'some'],
      ['An App limit per app, with the time it wins you back', 'y', 'some', 'some'],
      ['No account needed', 'y', 'y', 'some'],
    ] as (readonly [string, string, string, string])[],
    note: '* Android’s built-in pause arrived in 2026. Features of other apps differ; checked on [CHECK DATE]. We only name apps where we can show the source.',
  },
  pricing: {
    eyebrow: 'Pricing',
    title: 'Free to start. Premium when you want more.',
    free: 'Free',
    freeSub: 'For good. No card needed.',
    freeItems: [
      'Pauses before 3 apps',
      'Scroll limit at 15 minutes',
      'An App limit per app',
      '1 scheduled block',
      'Focus up to 30 minutes',
    ],
    premium: 'Premium',
    trial: '7 days free',
    perYear: 'a year · {perMonth} a month',
    other: 'Or {monthly} a month · Students {student} a year',
    premiumItems: [
      'Your own Scroll limit, and dimming',
      'Every app, every block',
      'Strict mode',
      'Site block',
      'Your full week report to share, and all your time back',
    ],
    earlyTitle: 'Launch offer: Premium for life, 50% off',
    earlyBody:
      'For a limited time, ScreenLimit Premium for life costs {lifetime} once instead of {later}: {discount} off. No subscription, nothing renews. Join the waitlist and you will hear first when it starts.',
  },
  science: {
    eyebrow: 'Science',
    title: 'Built on research, not on guilt.',
    factIds: ['pnas-nexus-2025-attention', 'aer-2022-habit', 'aer-2022-own-limits'],
    link: 'Every fact with its source',
  },
  faq: {
    eyebrow: 'FAQ',
    title: 'Questions, honestly answered.',
    items: [
      [
        'Can I still open my apps?',
        'Always. A pause asks, it doesn’t forbid. Only Strict mode is firm, and only when you switch it on. Even then you can open an app early: wait 15 minutes first (30, then 60 if you do it again that day), and it opens for 10 minutes. For a real emergency it opens right away for 10 minutes, 3 times a week.',
      ],
      [
        'Why a wait, and not an unlock button?',
        'An urge to open an app comes like a wave: it rises fast, and usually fades on its own if you don’t follow it straight away. A button is pressed in a second; a wait gives the wave time to pass. If you still need the app after that, it opens.',
      ],
      [
        'What does the Scroll limit do?',
        'Scroll for 15 minutes without a break in one of your apps, and a pause opens inside that app. Stop, or carry on for 5 minutes; each next pause is a little longer. It is free; with Premium you choose your own limit. It measures how far you scroll, never what you see.',
      ],
      [
        'Why does it need Accessibility access? Does it read my messages?',
        'It only needs to know which app is opening, so it can step in. It never reads your messages or what you type. Site block looks only at the address in your browser.',
      ],
      [
        'Does my data leave my phone?',
        'No. Your usage stays on your phone. Payments go through Google Play. An account is optional: only if you make one, or type in your email address yourself, do we receive your email address — never your screen time.',
      ],
      [
        'What’s free, and what does Premium cost?',
        'Pauses, App limits, 3 apps and 1 block are free for good. Premium is {yearly} a year with 7 days free, or {monthly} a month.',
      ],
      [
        'Is there an iPhone version?',
        'Android comes first. Choose iPhone on the waitlist and we’ll tell you when it’s ready.',
      ],
      [
        'How do App limits work?',
        'Each chosen app gets its own minutes a day, suggested a bit under what you use now; change them any time in Settings. At 80% you get one heads-up, and once the time is up that app gets a longer pause. It never locks you out. Together, your timers set your goal: the time you win back each week.',
      ],
      [
        'Do my friends have to pay?',
        'No. A friend counts once they installed ScreenLimit from your link, set it up and used it on 3 days. 3 friends give you a month of Premium, 5 a year, 10 for life.',
      ],
      ['Who is it for?', 'Everyone aged 13 and over who wants a calmer relationship with their phone. It is not a medical app.'],
    ] as Pair[],
  },
  final: {
    title: 'Use your phone. Don’t let it use you.',
    lead: 'Join the waitlist. At launch, Premium for life is 50% off for a limited time.',
  },
  sticky: 'Free to start · Android',
  footer: {
    links: {
      privacy: 'Privacy',
      terms: 'Terms',
      contact: 'Contact',
      deleteAccount: 'Delete your data',
      plan: 'Free 7-day reset',
      blocker: 'App blocker for Android',
      calculator: 'Screen time calculator',
      compare: 'Compare apps',
    },
    legal: '© 2026 ScreenLimit · getscreenlimit.com · 13+ · Not a medical device · No trackers, no ads',
  },
  waitlist: {
    checkTitle: 'Check your inbox',
    checkBody:
      'We sent you an email. Tap the link in it to confirm your place on the waitlist. Nothing arrived? Look in your spam folder, or try again.',
    confirmedTitle: 'You’re on the list.',
    confirmedBody:
      'Thank you. We’ll email you when ScreenLimit is ready for your phone, and early birds hear first.',
    back: 'Back to the homepage',
    invite: {
      title: 'Invite 3 friends, get a month of Premium',
      body: 'Share your own link. When {goal} friends join and confirm, you get a month of Premium free at launch.',
      progress: '{count} of {goal} friends joined',
      done: 'You did it: a month of Premium is yours at launch. We’ll email you how to claim it.',
      label: 'Your invite link',
      copy: 'Copy link',
      copied: 'Copied',
      share: 'Share',
      whatsapp: 'Send on WhatsApp',
      message: 'I’m trying ScreenLimit: a short pause before the apps that eat my time. Join the waitlist with my link:',
    },
  },
  key: {
    metaTitle: 'Hold the key for a friend',
    title: 'Hold the key for a friend',
    lead: 'A friend locked gambling or adult sites with ScreenLimit, and asks you to hold the key. Only you see it.',
    yourKey: 'Your key',
    keep: 'Keep it: write it down or take a screenshot. Open this link again on this phone and you see the same key.',
    sendBack: 'Send this lock code back to your friend',
    sendBackSub: 'They type it into ScreenLimit. Then you hold their key.',
    copy: 'Copy',
    copied: 'Copied',
    share: 'Send the lock code',
    message: 'Here is your ScreenLimit lock code. I hold your key now. {code}',
    whenTitle: 'When they ask for the key',
    when: 'Ask why first: talking about it often helps more than the key does. If they really need it, give it. With the key, their lock ends.',
    notYou: 'Did you lock the sites yourself? Then this page is not for you: send the link to the friend who holds your key.',
    privacy: 'Nothing is sent to us or any server: this page makes the key on your phone.',
    broken: 'This link is incomplete. Ask your friend to send it again.',
  },
  detox: {
    metaTitle: 'Join a detox group',
    eyebrow: 'Detox Together',
    titleBy: '{by} invites you to “{group}”',
    titleLeague: 'You’re invited to “{group}”',
    title: 'You’re invited to a detox group',
    lead: 'Seven days less phone, with friends. Each of you on your own goal: cut down, don’t stop.',
    howTitle: 'How it works',
    how: [
      'Your goal is your usual day minus an hour (half an hour if you’re under two hours).',
      'Every day under your goal is a kept day and a point. When everyone keeps it, you all get a bonus point.',
      'On Monday the week’s winner gets the crown, and everything starts at zero.',
    ],
    sharedTitle: 'Your group sees',
    shared: 'The name you choose, your day dots (kept or bent), points, streaks and badges.',
    neverTitle: 'Never shared',
    never: 'Your minutes, your apps, your times or your messages. They stay on your phone.',
    free: 'Free for everyone, 16 and over. No account, no email: just a name. Leave whenever you like, quietly.',
    play: 'Get it on Google Play',
    playSub: 'Install it from this button and ScreenLimit opens straight in this group.',
    open: 'Already have ScreenLimit? Open the group in the app',
    iphoneTitle: 'No iPhone version yet',
    iphone: 'ScreenLimit is Android-only for now, so you can’t join from an iPhone yet. Leave your email and we’ll tell you when it’s ready.',
    full: 'This group is full: six is the most. Install ScreenLimit and start your own.',
    gone: 'This invite has expired, or the group no longer exists. You can still install ScreenLimit and start your own group.',
    off: 'Detox Together isn’t open yet. Leave your email and we’ll tell you when it is.',
  },
  notFound: {
    title: 'This page took a pause.',
    body: 'It doesn’t exist, or it moved.',
    back: 'Back to the homepage',
  },
  badge: { strong: 'Strong · randomized trial', study: 'Study · association', early: 'Early · small study' },
};

export type SiteText = typeof en;

const nl: SiteText = {
  meta: {
    title: 'ScreenLimit: Screen Time Guard · Blokkeer apps, Scroll limit & Focus',
    description:
      'ScreenLimit laat je even ademhalen voordat een app opengaat en grijpt in als je blijft hangen in eindeloos scrollen. Blokkeer apps en sites. Binnenkort op Android.',
    ogAlt: 'ScreenLimit: Screen Time Guard. Blokkeer apps, Scroll limit & Focus.',
  },
  skip: 'Naar de inhoud',
  nav: {
    how: 'Zo werkt het',
    doom: 'Scroll limit',
    features: 'Functies',
    think: 'Think first',
    science: 'Wetenschap',
    help: 'Handleiding',
    blog: 'Blog',
    pricing: 'Prijzen',
    faq: 'Vragen',
    menu: 'Menu',
    home: 'ScreenLimit, naar de homepage',
    language: 'Taal',
    languageLabel: 'Kies een taal',
  },
  cta: 'Zet me op de wachtlijst',
  form: {
    email: 'E-mailadres',
    placeholder: 'jij@email.nl',
    phone: 'Mijn telefoon:',
    android: 'Android',
    iphone: 'iPhone',
    beta: 'Ik wil de bèta testen vóór de lancering (Android)',
    consent:
      'We mailen je als ScreenLimit uitkomt. Eerst één bevestigingsmail, verder geen spam, en je meldt je altijd af. Vanaf 16 jaar.',
    privacy: 'Privacy',
    sending: 'Even geduld…',
    invalid: 'Dat lijkt geen e-mailadres.',
    error: 'Er ging bij ons iets mis. Probeer het over een minuutje nog eens.',
    offline: 'Geen verbinding. Check je internet en probeer het nog eens.',
    successTitle: 'Bijna klaar: kijk in je mail.',
    successBody: 'Tik op de link in de mail die we net stuurden. Dan staat je plek op de wachtlijst vast.',
    testMode: 'Testmodus: de wachtlijst is nog niet gekoppeld, er is niets opgeslagen.',
  },
  hero: {
    chips: ['Android · binnenkort', 'Lanceringsaanbod: voor altijd 50% korting'],
    title: 'Minder scherm. Meer leven.',
    lead: 'ScreenLimit is je Screen Time Guard: blokkeer apps, zet een Scroll limit en focus. Het houdt je tegen vóór de apps die je meetrekken, en daarna kies jij. Zacht als het kan, streng als het moet.',
    small: 'Gratis te gebruiken · Geen account nodig · Je gegevens blijven op je telefoon',
    shotPause: 'De pauze van ScreenLimit: het schild ademt met je mee, met je minuten en hoe vaak je de app vandaag opende.',
    shotThink: 'Think first: 2 minuten zelf denken vóór de AI.',
  },
  recognition: {
    title: 'Je hebt de app al open voordat je erover nadenkt.',
    lead: 'Dat ligt niet aan je wilskracht. Het meeste telefoongebruik is gewoonte: je hand is sneller dan je hoofd. ScreenLimit geeft je hoofd even een voorsprong.',
    moments: [
      ['23:47, in bed', 'Eén filmpje nog wordt veertig minuten.'],
      ['Tijdens het studeren', 'Je wilde alleen even dat ene bericht lezen.'],
      ['Op de bank', 'Je pakt hem zonder het te merken. Keer op keer.'],
    ],
  },
  how: {
    eyebrow: 'Zo werkt het',
    title: 'Eerst even ademen, dan gaat de app open.',
    steps: [
      ['Kies je apps', 'Instagram, TikTok, YouTube: alles waar je in blijft hangen.'],
      ['Open ze zoals altijd', 'Eerst komt een korte ademhalingspauze, met hoeveel minuten je er vandaag al zat en hoe vaak je de app opende.'],
      ['Jij kiest', 'Doe iets anders, of open hem toch. Blijf je scrollen, dan neemt de Scroll limit het over. Elke keer dat je hem die dag opent, duurt de pauze iets langer. Zonder preek.'],
    ],
  },
  timers: {
    eyebrow: 'App limit',
    title: 'Een limiet per app. En je ziet wat het oplevert.',
    lead: 'Geef elke app zijn eigen minuten per dag, iets minder dan je nu gebruikt. ScreenLimit rekent uit wat je daarmee terugkrijgt: per week, per jaar, en tot je 80e.',
    points: [
      ['In één keer ingesteld', 'Direct nadat je je apps kiest, met − en +. Je teruggewonnen tijd rekent meteen mee.'],
      ['Een seintje bij 80%', 'Is de tijd van een app bijna op, dan hoor je dat één keer per dag.'],
      ['Daarna een langere pauze, nooit op slot', '‘De 30 minuten van Instagram zitten erop voor vandaag.’ Toch doorgaan kan altijd.'],
      ['Je doel op Vandaag', 'Je teruggewonnen tijd deze week, naast het doel dat je timers samen vormen.'],
    ] as Pair[],
    shot: 'App limit in ScreenLimit: een limiet per app, en hoeveel tijd je daarmee per week terugkrijgt.',
  },
  doom: {
    chip: 'Nieuw: Scroll limit',
    eyebrow: 'Nieuw · Scroll limit · Gratis',
    title: 'Kom je niet meer los van je feed? ScreenLimit trekt aan de rem.',
    lead: 'Scrol je 15 minuten zonder pauze, dan verschijnt er midden in de app een pauze. Ga je door, dan duurt de volgende iets langer. Hij zet nooit iets op slot: doorgaan kan altijd.',
    points: [
      ['Elke keer iets langer', 'Eerst 8, dan 16, dan 24 seconden ademen voordat ‘Nog 5 minuten’ kan.'],
      ['Eén eerlijke vraag', 'Voel je je beter dan toen je begon? Je antwoorden blijven op je telefoon.'],
      ['Je nacht in beeld', 'Na 23:00 wordt de pauze donker en zie je hoeveel slaap je nog hebt tot je wekker gaat. Met Premium kun je hem ook eerder laten komen.'],
      ['Een scrollmeter', 'Zie hoe ver je duim ging, in meters. Zo weet ScreenLimit ook of je scrolt of kijkt: een lange video of podcast krijgt nooit een pauze.'],
      ['Een scherm dat dimt', 'Ga je toch door, dan wordt het scherm langzaam donkerder en warmer. Premium.'],
    ] as Pair[],
    shotPause: 'De Scroll limit overdag: hoe ver je duim scrolde, met een feitje mét bron.',
    shotToday: 'Vandaag in ScreenLimit: je teruggewonnen tijd deze week, en hoe vaak je losliet.',
  },
  ladder: {
    eyebrow: 'Blokkeer op jouw manier',
    title: 'Zo zacht of zo streng als jij wilt.',
    lead: 'Begin met een pauze. Zet blokken op de uren die ertoe doen. Meen je het echt, zet dan de Strict mode aan. Jij bepaalt hoe ver je gaat.',
    firmness: 'Strengheid {n} van 4',
    rungs: [
      ['Pauze', 'Adem mee met het schild voordat de app opengaat, en elke keer die dag iets langer. Daarna doe je iets anders, of open je hem, en neemt de Scroll limit het over.', 'Gratis', 1],
      ['Focus', 'Kies hoe lang je apps rusten, van 5 minuten tot 4 uur. Eerder stoppen kan altijd.', 'Gratis tot 30 min', 2],
      ["Schema's", 'Bedtijd, Studeren, Diep werk: kies een kant-en-klaar sjabloon, vink de apps aan die je het meest afleiden en draai aan de uurwielen. Ze gaan vanzelf aan.', '1 gratis', 3],
      ['Strict mode', 'Een blok dat je niet halverwege stopt. Toch een app nodig? Eerst 15 minuten wachten: meestal is de zin dan al over. Echt een noodgeval? Houd 3 tellen ingedrukt en hij gaat meteen open, 3 keer per week.', 'Premium', 4],
      ['Site block', 'Dezelfde blokken voor sites in je browser.', 'Premium', 4],
      ['Gok- en pornosites', 'Twee schakelaars, en ze blijven dicht in je browser. Zet ze wekenlang vast, en laat een vriend de sleutel bewaren.', 'Gratis', 4],
    ],
    shotBlocks: "Je schema's in ScreenLimit: vandaag in één oogopslag, Bedtijd en Diep werk, en kant-en-klare sjablonen.",
    shotStrict: 'Strict mode: eerst 15 minuten wachten voordat een app eerder opengaat.',
  },
  think: {
    eyebrow: 'Alleen in ScreenLimit · Think first',
    title: 'Eerst zelf denken, dan om hints vragen.',
    lead: 'Open je ChatGPT, Gemini of Claude, dan vraagt ScreenLimit waarvoor. Iets opzoeken? Dan gaat hij meteen open. Leren, schrijven of code? Denk eerst 2 minuten zelf, met één vraag tegelijk, en neem dan een zin mee die de AI om hints vraagt in plaats van om het antwoord. Met hints leer je wél.',
    factId: 'pnas-2025-maths-drop',
    link: 'Zo werkt Think first',
    shot: 'Think first in ScreenLimit: 2 minuten zelf denken voordat ChatGPT opent, met een feitje over AI.',
  },
  feed: {
    eyebrow: 'Feed block',
    title: 'Houd de app, verlies de feed.',
    lead: 'Verberg Reels, Verkennen, Shorts en Voor jou. Berichten, zoeken en profielen blijven gewoon werken, dus je kunt je vrienden nog steeds antwoorden. Elke keer zie je hoe vaak je de feed vandaag oversloeg.',
    shot: 'Het Feed block: Reels vandaag 7 keer overgeslagen, met je week en een onderbouwd feitje.',
  },
  numbers: {
    eyebrow: 'Eerlijke cijfers',
    title: 'Zie hoeveel tijd je echt terugkrijgt.',
    lead: 'Gemeten door Android zelf, nooit geschat. Per app, per dag, week of maand, vergeleken met je gewone gebruik van vóór ScreenLimit. Begin met de 7-dagenchallenge en kijk waar je uitkomt.',
    shot: 'Vandaag in ScreenLimit: je teruggewonnen tijd deze week, en waar je tijd per app heen ging.',
  },
  week: {
    eyebrow: 'Jouw week · Premium',
    title: 'Je hele week, op één scherm.',
    lead: 'Elke week één overzicht van je eigen zeven dagen: wat je terugkreeg, hoe je weken verlopen, waar je tijd heen ging, wanneer je naar je telefoon grijpt en hoe vaak je losliet. Alleen wat je telefoon echt mat: zonder genoeg gegevens valt een tegel weg, er wordt nooit gegokt.',
    points: [
      ['Alles in één oogopslag', 'Kleine grafiekjes per tegel, zonder door schermen te tikken.'],
      ['Deel je week met één tik', 'Eén plaatje in story-formaat, voor je Instagram-story of de groepsapp.'],
      ['Alleen totalen', 'Op een gedeeld plaatje staan nooit je apps. Wat je met je tijd deed, blijft van jou.'],
    ] as Pair[],
    shot: 'Jouw week in ScreenLimit: je lastigste uur, in een heatmap van de week.',
    shotCard: 'Een gedeelde week uit ScreenLimit: 8u 17m teruggewonnen, dag voor dag, met zes cijfers.',
  },
  challenge: {
    eyebrow: '7-dagenchallenge',
    title: 'Zeven dagen. Elke dag iets nieuws.',
    lead: 'Premium begint met 7 dagen gratis, en de challenge start meteen. Alles staat vanaf dag één aan; elke dag zet één functie in de schijnwerpers, met drie korte stappen hoe hij werkt. Op dag 7 zie je wat je terugkreeg.',
    day: 'Dag {n}',
    days: [
      ['Strict mode', 'Houdt stand'],
      ['Scroll limit', 'Een pauze midden in het scrollen'],
      ['Site block', 'Ook dicht'],
      ['Elke app', 'Geen limiet van 3'],
      ['Vaste blokken', 'Bed, werk, studie'],
      ['Langer focussen', 'Tot 4 uur'],
      ['Je rapport', 'Wat je deze week terugwon'],
    ] as Pair[],
    shot: 'De 7-dagenchallenge in ScreenLimit: dag 4 van 7, voor elke dag een functie, en de tijd die je tot nu toe terugwon.',
  },
  friends: {
    eyebrow: 'Vrienden uitnodigen',
    title: 'Nodig vrienden uit en krijg Premium cadeau.',
    lead: 'Deel je eigen link vanuit de app. Een vriend telt mee zodra die ScreenLimit heeft geïnstalleerd, ingesteld en op 3 dagen heeft gebruikt. Je vrienden betalen nooit iets.',
    tiers: [
      ['3 vrienden', 'Een maand Premium'],
      ['5 vrienden', 'Een jaar Premium'],
      ['10 vrienden', 'Levenslang Premium'],
    ] as Pair[],
    privacy: 'We weten nooit wie je vrienden zijn, alleen dat er iemand via jouw link bij kwam. Geen namen, geen schermtijd.',
    shot: 'Vrienden uitnodigen in ScreenLimit: drie beloningen om vrij te spelen, en wanneer een vriend meetelt.',
  },
  trust: [
    ['Geen account nodig', 'Installeren, apps kiezen, klaar.'],
    ['Blijft op je telefoon', 'Je gebruik wordt nooit geüpload.'],
    ['Geen advertenties, geen trackers', 'Niet in de app. Niet op deze site.'],
    ['Altijd te verwijderen', 'Je telefoon blijft van jou.'],
  ],
  compare: {
    title: 'ScreenLimit naast de rest',
    columns: ['ScreenLimit', 'Digitaal welzijn', 'Andere blokkeer-apps'],
    feature: 'Functie',
    yes: 'Ja',
    no: 'Nee',
    varies: 'Wisselend',
    rows: [
      ['Een pauze voordat een app opent', 'y', 'y*', 'some'],
      ['Een pauze die langer wordt elke keer dat je de app opent', 'y', 'no', 'some'],
      ['Zelf kiezen: zacht of streng', 'y', 'no', 'some'],
      ['Site block', 'y', 'no', 'y'],
      ['Tijd terug, gemeten tegen je eigen week ervoor', 'y', 'no', 'some'],
      ['Een pauze midden in lang scrollen', 'y', 'no', 'some'],
      ['Een App limit per app, met de tijd die je terugwint', 'y', 'some', 'some'],
      ['Geen account nodig', 'y', 'y', 'some'],
    ],
    note: '* De ingebouwde pauze van Android kwam in 2026. Functies van andere apps verschillen; gecontroleerd op [CHECK DATE]. We noemen alleen apps waarvan we de bron kunnen laten zien.',
  },
  pricing: {
    eyebrow: 'Prijzen',
    title: 'Gratis te gebruiken. Premium als je meer wilt.',
    free: 'Gratis',
    freeSub: 'Voor altijd. Geen betaalkaart nodig.',
    freeItems: [
      'Pauze vóór 3 apps',
      'Scroll limit op 15 minuten',
      'Een App limit per app',
      "1 schema",
      'Focus tot 30 minuten',
    ],
    premium: 'Premium',
    trial: '7 dagen gratis',
    perYear: 'per jaar · {perMonth} per maand',
    other: 'Of {monthly} per maand · Studenten {student} per jaar',
    premiumItems: [
      'Je eigen Scroll limit, en een scherm dat dimt',
      'Elke app, en zoveel blokken als je nodig hebt',
      'Strict mode',
      'Site block',
      'Je hele weekrapport om te delen, en al je teruggewonnen tijd',
    ],
    earlyTitle: 'Lanceringsaanbod: Premium voor altijd, 50% korting',
    earlyBody:
      'Even tijdelijk: ScreenLimit Premium voor altijd voor {lifetime} in plaats van {later}. Dat is {discount} korting, één keer betalen, geen abonnement. Zet je op de wachtlijst, dan hoor je het als eerste.',
  },
  science: {
    eyebrow: 'Wetenschap',
    title: 'Gebouwd op onderzoek, niet op schuldgevoel.',
    factIds: ['pnas-nexus-2025-attention', 'aer-2022-habit', 'aer-2022-own-limits'],
    link: 'Elk feit met de bron erbij',
  },
  faq: {
    eyebrow: 'Vragen',
    title: 'Eerlijke antwoorden.',
    items: [
      [
        'Kan ik mijn apps nog openen?',
        'Altijd. Een pauze stelt een vraag, maar verbiedt niets: ‘Toch openen’ staat er altijd. Alleen de Strict mode is streng, en alleen als jij hem aanzet. Ook dan kan een app eerder open: eerst 15 minuten wachten (30, en daarna 60 als je het die dag vaker doet), en dan gaat hij 10 minuten open. Bij een echt noodgeval gaat hij meteen 10 minuten open, 3 keer per week.',
      ],
      [
        'Waarom wachten, en geen ontgrendelknop?',
        'De zin om een app te openen komt als een golf: hij komt snel op, en zakt meestal vanzelf weer weg als je er niet meteen aan toegeeft. Een knop druk je in één tel in; wachten geeft de golf de tijd om weg te ebben. Heb je de app daarna nog nodig, dan gaat hij gewoon open.',
      ],
      [
        'Wat doet de Scroll limit?',
        'Scrol je 15 minuten zonder pauze in een van je apps, dan verschijnt er in die app een pauze. Stop, of ga nog 5 minuten door; elke volgende pauze duurt iets langer. Hij is gratis; met Premium kies je je eigen limiet. Hij meet hoe ver je scrolt, nooit wat je ziet.',
      ],
      [
        'Waarom wil ScreenLimit weten welke app je opent? Leest het mijn berichten mee?',
        'ScreenLimit gebruikt de toegankelijkheidsservice van Android alleen om te zien welke app opengaat, zodat de pauze op tijd verschijnt. Het leest nooit je berichten of wat je typt. Bij het blokkeren van websites kijkt het alleen naar het adres in je browser.',
      ],
      [
        'Gaan mijn gegevens van mijn telefoon af?',
        'Nee. Je gebruik blijft op je telefoon. Betalen gaat via Google Play. Een account is niet nodig: alleen als je er zelf een maakt, of zelf je e-mailadres invult, krijgen wij je e-mailadres. Nooit je schermtijd.',
      ],
      [
        'Wat is gratis, en wat kost Premium?',
        'Pauzes, App limits, 3 apps en 1 schema zijn voor altijd gratis. Premium kost {yearly} per jaar, met de eerste 7 dagen gratis, of {monthly} per maand.',
      ],
      [
        'Komt er een iPhone-versie?',
        'Android komt eerst. Kies iPhone op de wachtlijst en we laten je weten wanneer hij er is.',
      ],
      [
        'Hoe werken App limits?',
        'Elke app die je kiest, krijgt zijn eigen minuten per dag. We stellen iets minder voor dan je nu gebruikt, en je past het altijd aan in Instellingen. Bij 80% krijg je één seintje. Is de tijd op, dan krijgt die app een langere pauze, maar hij gaat nooit op slot. Samen vormen je timers je doel: de tijd die je elke week terugkrijgt.',
      ],
      [
        'Moeten mijn vrienden betalen?',
        'Nee. Een vriend telt mee zodra die ScreenLimit via jouw link heeft geïnstalleerd, ingesteld en op 3 dagen heeft gebruikt. Bij 3 vrienden krijg je een maand Premium, bij 5 een jaar, bij 10 voor altijd.',
      ],
      ['Voor wie is het?', 'Voor iedereen vanaf 13 jaar die bewuster met zijn telefoon om wil gaan. Het is geen medische app.'],
    ],
  },
  final: {
    title: 'Minder scherm. Meer leven.',
    lead: 'Zet je op de wachtlijst. Bij de lancering is Premium voor altijd even 50% goedkoper.',
  },
  sticky: 'Gratis te gebruiken · Android',
  footer: {
    links: {
      privacy: 'Privacy',
      terms: 'Voorwaarden',
      contact: 'Contact',
      deleteAccount: 'Je gegevens verwijderen',
      plan: 'Gratis 7-dagen reset',
      blocker: 'App blocker voor Android',
      calculator: 'Schermtijd berekenen',
      compare: 'Apps vergelijken',
    },
    legal: '© 2026 ScreenLimit · getscreenlimit.com · 13+ · Geen medisch hulpmiddel · Geen trackers, geen advertenties',
  },
  waitlist: {
    checkTitle: 'Kijk in je inbox',
    checkBody:
      'We hebben je een mail gestuurd. Tik op de link erin om je plek op de wachtlijst te bevestigen. Niets ontvangen? Kijk in je spammap, of probeer het opnieuw.',
    confirmedTitle: 'Je staat op de lijst.',
    confirmedBody:
      'Dankjewel! We mailen je zodra ScreenLimit klaar is voor jouw telefoon. Vroege vogels horen het als eerste.',
    back: 'Terug naar de homepage',
    invite: {
      title: 'Nodig 3 vrienden uit, krijg een maand Premium',
      body: 'Deel je eigen link. Melden {goal} vrienden zich aan en bevestigen ze, dan krijg je bij de lancering een maand Premium cadeau.',
      progress: '{count} van {goal} vrienden aangemeld',
      done: 'Gelukt: een maand Premium is van jou bij de lancering. We mailen je hoe je hem krijgt.',
      label: 'Jouw uitnodigingslink',
      copy: 'Link kopiëren',
      copied: 'Gekopieerd',
      share: 'Delen',
      whatsapp: 'Stuur via WhatsApp',
      message: 'Ik probeer ScreenLimit: een korte pauze vóór de apps die mijn tijd opslokken. Zet je ook op de wachtlijst met mijn link:',
    },
  },
  key: {
    metaTitle: 'Bewaar de sleutel voor een vriend',
    title: 'Bewaar de sleutel voor een vriend',
    lead: 'Een vriend heeft gok- of pornosites op slot gezet met ScreenLimit, en vraagt jou de sleutel te bewaren. Alleen jij ziet hem.',
    yourKey: 'Jouw sleutel',
    keep: 'Bewaar hem: schrijf hem op of maak een screenshot. Open je deze link nog eens op deze telefoon, dan zie je dezelfde sleutel.',
    sendBack: 'Stuur deze slotcode terug naar je vriend',
    sendBackSub: 'Die typt hem in ScreenLimit in. Dan bewaar jij de sleutel.',
    copy: 'Kopiëren',
    copied: 'Gekopieerd',
    share: 'Stuur de slotcode',
    message: 'Hier is je ScreenLimit-slotcode. Ik bewaar nu je sleutel. {code}',
    whenTitle: 'Als ze om de sleutel vragen',
    when: 'Vraag eerst waarom: erover praten helpt vaak meer dan de sleutel. Hebben ze hem echt nodig, geef hem dan. Met de sleutel gaat hun slot eraf.',
    notYou: 'Heb je de sites zelf op slot gezet? Dan is deze pagina niet voor jou: stuur de link naar de vriend die je sleutel bewaart.',
    privacy: 'Er gaat niets naar ons of naar een server: deze pagina maakt de sleutel op jouw telefoon.',
    broken: 'Deze link is niet compleet. Vraag je vriend hem opnieuw te sturen.',
  },
  detox: {
    metaTitle: 'Doe mee met een detoxgroep',
    eyebrow: 'Detox Together',
    titleBy: '{by} nodigt je uit voor “{group}”',
    titleLeague: 'Je bent uitgenodigd voor “{group}”',
    title: 'Je bent uitgenodigd voor een detoxgroep',
    lead: 'Zeven dagen minder telefoon, met vrienden. Ieder op een eigen doel: minderen, niet stoppen.',
    howTitle: 'Zo werkt het',
    how: [
      'Je doel is je gewone dag min een uur (een half uur als je onder de twee uur zit).',
      'Elke dag onder je doel is een volgehouden dag en een punt. Houdt iedereen het vol, dan krijgen jullie allemaal een bonuspunt.',
      'Op maandag krijgt de winnaar van de week de kroon, en begint alles weer bij nul.',
    ],
    sharedTitle: 'Je groep ziet',
    shared: 'De naam die je kiest, je dagstippen (volgehouden of gebogen), punten, reeksen en badges.',
    neverTitle: 'Nooit gedeeld',
    never: 'Je minuten, je apps, je tijden of je berichten. Die blijven op je telefoon.',
    free: 'Gratis voor iedereen vanaf 16 jaar. Geen account, geen e-mail: alleen een naam. Stop wanneer je wilt, zonder dat iemand een bericht krijgt.',
    play: 'Download via Google Play',
    playSub: 'Installeer via deze knop en ScreenLimit opent meteen in deze groep.',
    open: 'Heb je ScreenLimit al? Open de groep in de app',
    iphoneTitle: 'Nog geen iPhone-versie',
    iphone: 'ScreenLimit is voorlopig alleen voor Android, dus vanaf een iPhone kun je nog niet meedoen. Laat je e-mail achter en we laten het weten als hij er is.',
    full: 'Deze groep is vol: zes is het maximum. Installeer ScreenLimit en start je eigen groep.',
    gone: 'Deze uitnodiging is verlopen, of de groep bestaat niet meer. Je kunt ScreenLimit nog steeds installeren en je eigen groep starten.',
    off: 'Detox Together is nog niet open. Laat je e-mail achter en we laten het weten zodra het zover is.',
  },
  notFound: {
    title: 'Deze pagina neemt even pauze.',
    body: 'Deze pagina bestaat niet, of is verhuisd.',
    back: 'Terug naar de homepage',
  },
  badge: { strong: 'Sterk · gerandomiseerd onderzoek', study: 'Onderzoek · verband', early: 'Vroeg · klein onderzoek' },
};

export const TEXT: Record<Lang, SiteText> = { en, nl, de, fr };

/** Fills {name} placeholders. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}
