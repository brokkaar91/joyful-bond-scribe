/**
 * Every text on the site, in English and Dutch. English lives at /, Dutch at
 * /nl/. Words in [BRACKETS] are placeholders Geoff fills in before launch
 * (see website/README.md, "Before launch").
 */
export type Lang = 'en' | 'nl';

export const LANGS: Lang[] = ['en', 'nl'];

export const SITE_URL = 'https://getscreenlimit.com';

/** A path on the site in the given language: '/privacy' → '/nl/privacy'. */
export function localPath(lang: Lang, path: string): string {
  if (lang === 'en') return path;
  return path === '/' ? '/nl/' : `/nl${path}`;
}

/** The same page in the other language, for the language switch and hreflang. */
export function otherPath(pathname: string): { lang: Lang; path: string } {
  // The "not found" pages have no counterpart at a fixed address: go home.
  if (/\/404(\.html|\/)?$/.test(pathname)) return pathname.startsWith('/nl') ? { lang: 'en', path: '/' } : { lang: 'nl', path: '/nl/' };
  if (pathname === '/nl' || pathname === '/nl/') return { lang: 'en', path: '/' };
  if (pathname.startsWith('/nl/')) return { lang: 'en', path: pathname.slice(3) };
  return { lang: 'nl', path: pathname === '/' ? '/nl/' : `/nl${pathname}` };
}

export const PRICES = {
  en: { yearly: '€39.99', perMonth: '€3.33', monthly: '€6.99', student: '€19.99', lifetime: '€89.99' },
  nl: { yearly: '€39,99', perMonth: '€3,33', monthly: '€6,99', student: '€19,99', lifetime: '€89,99' },
} as const;

type Pair = readonly [string, string];

const en = {
  meta: {
    title: 'ScreenLimit — Take back your attention',
    description:
      'ScreenLimit puts a short pause between the impulse and the app, and steps in when you get stuck doomscrolling. Block apps and websites, hide Reels and Shorts, and think before you ask AI. Android, coming soon.',
    ogAlt: 'ScreenLimit: take back your attention.',
  },
  skip: 'Skip to content',
  nav: {
    how: 'How it works',
    doom: 'Doomscroll limit',
    features: 'Features',
    think: 'Think first',
    science: 'Science',
    help: 'Help',
    pricing: 'Pricing',
    faq: 'FAQ',
    menu: 'Menu',
    home: 'ScreenLimit home',
    language: 'Nederlands',
    languageLabel: 'Deze website in het Nederlands',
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
    chips: ['Android · coming soon', 'Early birds: lifetime at launch price'] as Pair,
    title: 'Take back your attention.',
    lead: 'ScreenLimit puts a short pause between the impulse and the app, so you choose what happens next. Gentle when you want it, firm when you need it.',
    small: 'Free to start · No account needed · Your data stays on your phone',
    shotPause: 'The ScreenLimit pause: breathe with the shield while your time today is shown in everyday things.',
    shotThink: 'Think first: two minutes of your own thinking before the AI.',
  },
  recognition: {
    title: 'You open it before you’ve decided to.',
    lead: 'Not because you lack willpower. Most phone use is habit: the hand is faster than the thought. ScreenLimit gives the thought a moment to catch up.',
    moments: [
      ['23:47, in bed', 'One more video turns into forty minutes.'],
      ['Studying', 'You meant to check one message.'],
      ['The AI reflex', 'You ask before you’ve even thought.'],
    ] as Pair[],
  },
  how: {
    eyebrow: 'How it works',
    title: 'A moment between impulse and action.',
    steps: [
      ['Choose your apps', 'Instagram, TikTok, YouTube, whatever pulls you in.'],
      ['Open them as usual', 'ScreenLimit steps in with a short breathing pause, and shows your time there today in everyday things: a film, a walk, a power nap.'],
      ['You choose', 'Let it go, or open it for 5, 10 or 15 minutes. Each open that day makes the next pause a little longer. No lectures.'],
    ] as Pair[],
  },
  timers: {
    eyebrow: 'App timers',
    title: 'A timer per app. See what you win.',
    lead: 'Give each app its own minutes a day, a bit under what you use now. ScreenLimit adds up what that wins you back: per week, per year, and by the time you are 80.',
    points: [
      ['Set in one step', 'Right after choosing your apps, with − and +. Your time back changes as you go.'],
      ['A heads-up at 80%', 'Open an app with most of its time used, and you hear it once that day.'],
      ['Then a longer pause, never a lock', '“Instagram’s 30 minutes are up for today.” You can still carry on.'],
      ['Your goal on Today', 'Time back this week, next to the goal your timers set.'],
    ] as Pair[],
    shot: 'App timers in ScreenLimit: a timer per app, and the time back a week they add up to.',
  },
  doom: {
    chip: 'New: Doomscroll limit',
    eyebrow: 'New · Doomscroll limit',
    title: 'Stuck in the scroll? It steps in.',
    lead: 'After 15 minutes of scrolling without a break, a pause opens right inside the app. Keep going and the next one lasts a little longer. It never blocks: carrying on is always possible.',
    points: [
      ['A little longer each time', '8, then 16, then 24 seconds to breathe before “5 more minutes”.'],
      ['One honest question', 'Do you feel better than when you started? Your answers stay on your phone.'],
      ['Sooner at night', 'After 22:00 the pause comes after 8 minutes, on a dark screen, and shows how much sleep is left before your alarm.'],
      ['A scroll meter', 'See how far your thumb went, in meters, next to a football pitch or the Euromast. It also tells scrolling from watching: a long video or podcast never gets a pause.'],
      ['A screen that dims', 'Keep going and the screen slowly gets darker and warmer. Premium.'],
      ['Your pattern', 'When you get stuck, for how long, and how it felt, in Insights.'],
    ] as Pair[],
    shotPause: 'The Doomscroll limit by day: how far your thumb scrolled next to a football pitch, with a sourced fact.',
    shotInsights: 'Insights in ScreenLimit: this week’s long scrolls, the longest, and how they felt.',
  },
  ladder: {
    eyebrow: 'Block your way',
    title: 'As gentle, or as firm, as you need.',
    lead: 'Start with a pause. Add blocks for the hours that matter. When you really mean it, switch on Strict mode. You decide how far it goes.',
    firmness: 'Firmness {n} of 4',
    rungs: [
      ['Pause', 'Breathe with the shield before the app opens, a little longer each time that day. Then let it go, or continue for 5, 10 or 15 minutes.', 'Free', 1],
      ['Focus now', 'Slide how long your apps rest, from 5 minutes up to 4 hours. You can stop early.', 'Free up to 30 min', 2],
      ['Scheduled blocks', 'Bedtime, study, deep work: start from a ready-made template, pick apps by category and slide the hours. They start on their own.', '1 free', 3],
      ['Strict mode', 'A block you can’t stop halfway. Still need an app? Wait 15 minutes first: the urge usually passes on its own. A real emergency? Hold for 3 seconds and it opens right away, 3 times a week.', 'Premium', 4],
      ['Websites', 'The same blocks for sites in your browser.', 'Premium', 4],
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
    eyebrow: 'Feed filter',
    title: 'Keep the app. Lose the feed.',
    lead: 'Hide Reels, Explore, Shorts and For You. Messages, search and profiles stay, so you can still reply to your friends. Every time, you see how often you skipped the feed today.',
    shot: 'The Feed filter: Reels skipped 7 times today, with the week and a sourced fact.',
  },
  numbers: {
    eyebrow: 'Honest numbers',
    title: 'See the time you really win back.',
    lead: 'Measured by Android itself, never guessed, and told in everyday things you can feel: a whole film, a 6 km walk. Per app, for today, the week or the month, compared with your usual before ScreenLimit. Start with a 7-day challenge and see where you land.',
    shot: 'Today in ScreenLimit: time back this week, and where your time went per app.',
  },
  week: {
    eyebrow: 'Your week · Premium',
    title: 'Your week, as a story.',
    lead: 'Every week, ten screens about your own seven days: what you won back, your hardest hour, how often you reached for your phone, and which pause works best for you. Only what your phone measured: a screen without enough data is left out, never guessed.',
    points: [
      ['Tap through it like a story', 'Ten screens, a few seconds each. Hold to pause.'],
      ['Share one screen, or the whole week', 'As an image for your story or a group chat.'],
      ['Totals only', 'A shared image never names the app you spent longest in. What you did with your time stays yours.'],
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
      ['Feed filter', 'Reels gone'],
      ['Websites', 'Blocked too'],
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
      ['Think first for AI apps', 'y', 'no', 'no'],
      ['Hide Reels and Shorts, keep the app', 'y', 'no', 'some'],
      ['Block websites', 'y', 'no', 'y'],
      ['Time back against your own week before', 'y', 'no', 'some'],
      ['A pause in the middle of a long scroll', 'y', 'no', 'some'],
      ['A timer per app, with the time it wins you back', 'y', 'some', 'some'],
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
      'Doomscroll limit',
      'Pauses before 3 apps',
      'Think first for every AI app',
      'A timer per app',
      '1 scheduled block',
      'Focus up to 30 minutes',
    ],
    premium: 'Premium',
    trial: '7 days free',
    perYear: 'a year · {perMonth} a month',
    other: 'Or {monthly} a month · Students {student} a year',
    premiumItems: [
      'Your own doomscroll limit, with dimming',
      'Every app, every block',
      'Strict mode',
      'Feed filter',
      'Websites and AI sites',
      'Your week as a shareable story, and all your time back',
    ],
    earlyTitle: 'Early bird: lifetime at the launch price',
    earlyBody:
      'Join the waitlist and get ScreenLimit Premium for life for {lifetime}, once. Offer ends [LIFETIME OFFER ENDS].',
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
        'What does the Doomscroll limit do?',
        'Scroll for 15 minutes without a break in one of your apps, and a pause opens inside that app. Stop, or carry on for 5 minutes; each next pause is a little longer. After 22:00 it comes after 8 minutes. It measures how far you scroll, never what you see.',
      ],
      [
        'Why does it need Accessibility access? Does it read my messages?',
        'It only needs to know which app is opening, so it can step in. It never reads your messages or what you type. Feed filter and website blocking look only at which screen or address is open.',
      ],
      [
        'Does my data leave my phone?',
        'No. There is no account and your usage stays on your phone. Payments go through Google Play. Only if you type in your email address yourself do we receive it.',
      ],
      [
        'What’s free, and what does Premium cost?',
        'Pauses, Think first, app timers, 3 apps and 1 block are free for good. Premium is {yearly} a year with 7 days free, or {monthly} a month.',
      ],
      [
        'Is there an iPhone version?',
        'Android comes first. Choose iPhone on the waitlist and we’ll tell you when it’s ready.',
      ],
      [
        'How do app timers work?',
        'Each chosen app gets its own minutes a day, suggested a bit under what you use now; change them any time in Settings. At 80% you get one heads-up, and once the time is up that app gets a longer pause. It never locks you out. Together, your timers set your goal: the time you win back each week.',
      ],
      [
        'Can I switch Think first off?',
        'Yes. Settings → Your apps → Think first. Switched off, AI apps open without a question.',
      ],
      [
        'Do my friends have to pay?',
        'No. A friend counts once they installed ScreenLimit from your link, set it up and used it on 3 days. 3 friends give you a month of Premium, 5 a year, 10 for life.',
      ],
      ['Who is it for?', 'Everyone aged 13 and over who wants a calmer relationship with their phone. It is not a medical app.'],
    ] as Pair[],
  },
  final: {
    title: 'Take back your attention.',
    lead: 'Join the waitlist. Early birds get lifetime at the launch price.',
  },
  sticky: 'Free to start · Android',
  footer: {
    links: {
      privacy: 'Privacy',
      terms: 'Terms',
      contact: 'Contact',
      deleteAccount: 'Delete your data',
      plan: 'Free 7-day reset',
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
    metaTitle: 'Join a detox league',
    eyebrow: 'Detox Together',
    titleBy: '{by} invites you to “{league}”',
    titleLeague: 'You’re invited to “{league}”',
    title: 'You’re invited to a detox league',
    lead: 'Seven days less phone, with friends. Each of you on your own goal: cut down, don’t stop.',
    howTitle: 'How it works',
    how: [
      'Your goal is your usual day minus an hour (half an hour if you’re under two hours).',
      'Every day under your goal is a kept day and a point. When everyone keeps it, you all get a bonus point.',
      'On Monday the week’s winner gets the crown, and everything starts at zero.',
    ],
    sharedTitle: 'Your league sees',
    shared: 'The name you choose, your day dots (kept or bent), points, streaks and badges.',
    neverTitle: 'Never shared',
    never: 'Your minutes, your apps, your times or your messages. They stay on your phone.',
    free: 'Free for everyone, 16 and over. No account, no email: just a name. Leave whenever you like, quietly.',
    play: 'Get it on Google Play',
    playSub: 'Install it from this button and ScreenLimit opens straight in this league.',
    open: 'Already have ScreenLimit? Open the league in the app',
    iphoneTitle: 'No iPhone version yet',
    iphone: 'ScreenLimit is Android-only for now, so you can’t join from an iPhone yet. Leave your email and we’ll tell you when it’s ready.',
    full: 'This league is full: six is the most. Install ScreenLimit and start your own.',
    gone: 'This invite has expired, or the league no longer exists. You can still install ScreenLimit and start your own league.',
    off: 'Detox Together isn’t open yet. Leave your email and we’ll tell you when it is.',
  },
  notFound: {
    title: 'This page took a pause.',
    body: 'It doesn’t exist, or it moved.',
    back: 'Back to the homepage',
  },
  badge: { strong: 'Strong · randomised trial', study: 'Study · association', early: 'Early · small study' },
};

export type SiteText = typeof en;

const nl: SiteText = {
  meta: {
    title: 'ScreenLimit — Gebruik je telefoon. Niet andersom.',
    description:
      'ScreenLimit zet even een moment tussen de impuls en de app, en grijpt in als je blijft hangen in doomscrollen. Blokkeer apps en websites, verberg Reels en Shorts, en denk eerst zelf na voordat je AI iets vraagt. Binnenkort voor Android.',
    ogAlt: 'ScreenLimit: gebruik je telefoon. Niet andersom.',
  },
  skip: 'Naar de inhoud',
  nav: {
    how: 'Zo werkt het',
    doom: 'Doomscroll limit',
    features: 'Functies',
    think: 'Think first',
    science: 'Wetenschap',
    help: 'Handleiding',
    pricing: 'Prijzen',
    faq: 'Vragen',
    menu: 'Menu',
    home: 'ScreenLimit, naar de homepage',
    language: 'English',
    languageLabel: 'This website in English',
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
      'We mailen je als ScreenLimit uitkomt: eerst één bevestigingsmail, geen spam, altijd af te melden. Vanaf 16 jaar.',
    privacy: 'Privacy',
    sending: 'Even geduld…',
    invalid: 'Dat lijkt geen e-mailadres.',
    error: 'Er ging aan onze kant iets mis. Probeer het over een minuutje opnieuw.',
    offline: 'Geen verbinding. Check je internet en probeer het opnieuw.',
    successTitle: 'Bijna klaar: kijk in je inbox.',
    successBody: 'Tik op de link in de mail die we net stuurden om je plek op de wachtlijst te bevestigen.',
    testMode: 'Testmodus: de wachtlijst is nog niet gekoppeld, er is niets opgeslagen.',
  },
  hero: {
    chips: ['Android · binnenkort', 'Vroege vogels: Premium voor altijd'],
    title: 'Gebruik je telefoon. Niet andersom.',
    lead: 'ScreenLimit zet even een moment tussen de impuls en de app. Dan kies jij wat er gebeurt. Zacht als je dat wilt, streng als het moet.',
    small: 'Gratis beginnen · Geen account nodig · Je gegevens blijven op je telefoon',
    shotPause: 'De pauze van ScreenLimit: adem mee met het schild, terwijl je tijd van vandaag in gewone dingen staat.',
    shotThink: 'Think first: 2 minuten zelf denken vóór de AI.',
  },
  recognition: {
    title: 'Je hebt hem al open voordat je het besluit.',
    lead: 'Dat ligt niet aan je wilskracht. Het meeste telefoongebruik is gewoonte: je hand is sneller dan je hoofd. ScreenLimit geeft je hoofd even de tijd.',
    moments: [
      ['23:47, in bed', 'Nog één video wordt veertig minuten.'],
      ['Tijdens het studeren', 'Je wilde alleen even één bericht lezen.'],
      ['De AI-reflex', 'Je vraagt het al voordat je zelf hebt nagedacht.'],
    ],
  },
  how: {
    eyebrow: 'Zo werkt het',
    title: 'Even een moment voordat de app opent.',
    steps: [
      ['Kies je apps', 'Instagram, TikTok, YouTube, alles wat je erin trekt.'],
      ['Open ze zoals altijd', 'ScreenLimit laat eerst een korte ademhalingspauze zien, met je tijd daar vandaag in gewone dingen: een film, een wandeling, een powernap.'],
      ['Jij kiest', 'Laat hem gaan, of open hem voor 5, 10 of 15 minuten. Elke keer dat je hem die dag opent, duurt de volgende pauze iets langer. Zonder preek.'],
    ],
  },
  timers: {
    eyebrow: 'App-timers',
    title: 'Zet per app een timer. Zie wat je wint.',
    lead: 'Geef elke app zijn eigen minuten per dag, iets onder wat je nu gebruikt. ScreenLimit telt op wat je daarmee terugwint: per week, per jaar, en tot je 80e.',
    points: [
      ['In één stap ingesteld', 'Meteen nadat je je apps kiest, met − en +. Je tijd terug verandert direct mee.'],
      ['Een seintje bij 80%', 'Open je een app waarvan de tijd bijna op is, dan hoor je dat één keer die dag.'],
      ['Daarna een langere pauze, nooit een slot', '‘De 30 minuten van Instagram zijn op voor vandaag.’ Doorgaan kan nog steeds.'],
      ['Je doel op Vandaag', 'Tijd terug deze week, naast het doel dat je timers samen zetten.'],
    ] as Pair[],
    shot: 'App-timers in ScreenLimit: een timer per app, en de tijd per week die je daarmee terugwint.',
  },
  doom: {
    chip: 'Nieuw: Doomscroll limit',
    eyebrow: 'Nieuw · Doomscroll limit',
    title: 'Blijf je hangen in de feed? Hij grijpt in.',
    lead: 'Na 15 minuten scrollen zonder pauze opent er midden in de app een pauze. Ga je door, dan duurt de volgende iets langer. Hij blokkeert nooit: doorgaan kan altijd.',
    points: [
      ['Elke keer iets langer', '8, dan 16, dan 24 seconden ademhalen voor ‘Nog 5 minuten’.'],
      ['Eén eerlijke vraag', 'Voel je je beter dan toen je begon? Je antwoorden blijven op je telefoon.'],
      ['’s Avonds eerder', 'Na 22:00 komt de pauze al na 8 minuten, op een donker scherm, en zie je hoeveel slaap er nog over is tot je wekker.'],
      ['Een scrollmeter', 'Zie hoe ver je duim ging, in meters, naast een voetbalveld of de Euromast. Zo weet hij ook of je scrolt of kijkt: een lange video of podcast krijgt nooit een pauze.'],
      ['Een scherm dat dimt', 'Ga je door, dan wordt het scherm langzaam donkerder en warmer. Premium.'],
      ['Jouw patroon', 'Wanneer je blijft hangen, hoe lang, en hoe het voelde, in Inzichten.'],
    ] as Pair[],
    shotPause: 'De Doomscroll limit overdag: hoe ver je duim scrolde naast een voetbalveld, met een onderbouwd feitje.',
    shotInsights: 'Inzichten in ScreenLimit: de lange scrollsessies van deze week, de langste, en hoe ze voelden.',
  },
  ladder: {
    eyebrow: 'Blokkeer op jouw manier',
    title: 'Zo zacht of zo streng als jij wilt.',
    lead: 'Begin met een pauze. Zet blokken op de uren die ertoe doen. Meen je het echt, zet dan de strikte modus aan. Jij bepaalt hoe ver het gaat.',
    firmness: 'Strengheid {n} van 4',
    rungs: [
      ['Pauze', 'Adem mee met het schild voordat de app opent, elke keer die dag iets langer. Laat hem dan gaan, of ga door voor 5, 10 of 15 minuten.', 'Gratis', 1],
      ['Focus', 'Schuif hoe lang je apps rusten, van 5 minuten tot 4 uur. Je kunt eerder stoppen.', 'Gratis tot 30 min', 2],
      ["Schema's", 'Bedtijd, Studeren, Diep werk: begin met een kant-en-klaar sjabloon, kies apps per categorie en schuif de uren. Ze beginnen vanzelf.', '1 gratis', 3],
      ['Strikte modus', 'Een blok dat je niet halverwege stopt. Toch een app nodig? Eerst 15 minuten wachten: de zin gaat meestal vanzelf weg. Een echt noodgeval? Houd 3 tellen vast en hij gaat meteen open, 3 keer per week.', 'Premium', 4],
      ['Websites', 'Dezelfde blokken voor sites in je browser.', 'Premium', 4],
      ['Gok- en pornosites', 'Twee schakelaars, en ze blijven dicht in je browser. Zet ze weken vast; een vriend kan de sleutel bewaren.', 'Gratis', 4],
    ],
    shotBlocks: "Je schema's in ScreenLimit: vandaag in één oogopslag, Bedtijd en Diep werk, en kant-en-klare sjablonen.",
    shotStrict: 'Strikte modus: eerst 15 minuten wachten voordat een app eerder opengaat.',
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
    eyebrow: 'Feed filter',
    title: 'Houd de app, verlies de feed.',
    lead: 'Verberg Reels, Verkennen, Shorts en Voor jou. Berichten, zoeken en profielen blijven gewoon werken, dus je kunt je vrienden nog steeds antwoorden. Elke keer zie je hoe vaak je de feed vandaag oversloeg.',
    shot: 'Het Feed filter: Reels vandaag 7 keer overgeslagen, met je week en een onderbouwd feitje.',
  },
  numbers: {
    eyebrow: 'Eerlijke cijfers',
    title: 'Kijk hoeveel tijd je echt terugwint.',
    lead: 'Gemeten door Android zelf, nooit geschat, en vertaald naar gewone dingen die je voelt: een hele film, een wandeling van 6 km. Per app, voor vandaag, de week of de maand, vergeleken met je gewone gebruik vóór ScreenLimit. Begin met de 7-dagenchallenge en kijk waar je uitkomt.',
    shot: 'Vandaag in ScreenLimit: tijd terug deze week, en waar je tijd heen ging per app.',
  },
  week: {
    eyebrow: 'Jouw week · Premium',
    title: 'Je week, als een story.',
    lead: 'Elke week tien schermen over je eigen zeven dagen: wat je terugwon, je lastigste uur, hoe vaak je je telefoon pakte, en welke pauze bij jou het best werkt. Alleen wat je telefoon mat: een scherm zonder genoeg gegevens valt weg, er wordt nooit gegokt.',
    points: [
      ['Tik erdoorheen, als een story', 'Tien schermen, een paar tellen per scherm. Houd vast om te pauzeren.'],
      ['Deel één scherm, of de hele week', 'Als plaatje voor je story of een groepsapp.'],
      ['Alleen totalen', 'Een gedeeld plaatje noemt nooit de app waar je het langst in zat. Wat je met je tijd deed, blijft van jou.'],
    ] as Pair[],
    shot: 'Jouw week in ScreenLimit: je lastigste uur, in een heatmap van de week.',
    shotCard: 'Een gedeelde week uit ScreenLimit: 8u 17m teruggewonnen, dag voor dag, met zes cijfers.',
  },
  challenge: {
    eyebrow: '7-dagenchallenge',
    title: 'Zeven dagen. Elke dag iets nieuws.',
    lead: 'Premium begint met 7 dagen gratis, en de challenge begint meteen mee. Alles staat vanaf dag één aan; elke dag zet één onderdeel in de schijnwerpers, met drie korte stappen hoe het werkt. Op dag 7 zie je wat je terugwon.',
    day: 'Dag {n}',
    days: [
      ['Strikte modus', 'Houdt stand'],
      ['Feed filter', 'Reels weg'],
      ['Websites', 'Ook geblokkeerd'],
      ['Elke app', 'Geen limiet van 3'],
      ['Vaste blokken', 'Bed, werk, studie'],
      ['Langer focussen', 'Tot 4 uur'],
      ['Je rapport', 'Wat je deze week terugwon'],
    ] as Pair[],
    shot: 'De 7-dagenchallenge in ScreenLimit: dag 4 van 7, voor elke dag een functie, en de tijd die je tot nu toe terugwon.',
  },
  friends: {
    eyebrow: 'Vrienden uitnodigen',
    title: 'Neem vrienden mee. Verdien Premium.',
    lead: 'Deel je eigen link vanuit de app. Een vriend telt mee zodra die ScreenLimit installeerde, instelde en op 3 dagen gebruikte. Je vrienden betalen nooit iets.',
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
      ['Think first bij AI-apps', 'y', 'no', 'no'],
      ['Reels en Shorts weg, de app blijft', 'y', 'no', 'some'],
      ['Websites blokkeren', 'y', 'no', 'y'],
      ['Tijd terug, gemeten tegen je eigen week ervoor', 'y', 'no', 'some'],
      ['Een pauze midden in lang scrollen', 'y', 'no', 'some'],
      ['Een timer per app, met de tijd die je terugwint', 'y', 'some', 'some'],
      ['Geen account nodig', 'y', 'y', 'some'],
    ],
    note: '* De ingebouwde pauze van Android kwam in 2026. Functies van andere apps verschillen; gecontroleerd op [CHECK DATE]. We noemen alleen apps waarvan we de bron kunnen laten zien.',
  },
  pricing: {
    eyebrow: 'Prijzen',
    title: 'Gratis beginnen. Premium als je meer wilt.',
    free: 'Gratis',
    freeSub: 'Voor altijd. Geen betaalkaart nodig.',
    freeItems: [
      'Doomscroll limit',
      'Pauze vóór 3 apps',
      'Think first bij elke AI-app',
      'Een timer per app',
      "1 schema",
      'Focus tot 30 minuten',
    ],
    premium: 'Premium',
    trial: '7 dagen gratis',
    perYear: 'per jaar · {perMonth} per maand',
    other: 'Of {monthly} per maand · Studenten {student} per jaar',
    premiumItems: [
      'Je eigen doomscroll limit, met dimmen',
      'Elke app, en zoveel blokken als je nodig hebt',
      'Strikte modus',
      'Feed filter',
      'Websites en AI-sites',
      'Je week als deelbare story, en al je teruggewonnen tijd',
    ],
    earlyTitle: 'Vroege vogels: Premium voor altijd',
    earlyBody:
      'Zet je op de wachtlijst en krijg ScreenLimit Premium voor altijd voor {lifetime}, één keer betalen. Het aanbod loopt tot [LIFETIME OFFER ENDS].',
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
        'Altijd. Een pauze stelt een vraag, hij verbiedt niets: ‘Toch openen’ is er altijd. Alleen de strikte modus is streng, en alleen als jij hem aanzet. Ook dan kun je een app eerder openen: eerst 15 minuten wachten (30, daarna 60 als je het die dag vaker doet), en dan gaat hij 10 minuten open. Bij een echt noodgeval gaat hij meteen 10 minuten open, 3 keer per week.',
      ],
      [
        'Waarom wachten, en geen ontgrendelknop?',
        'De zin om een app te openen komt als een golf: hij komt snel op, en zakt meestal vanzelf weg als je er niet meteen aan toegeeft. Een knop druk je in één tel in; wachten geeft de golf de tijd om weg te zakken. Heb je de app daarna nog nodig, dan gaat hij open.',
      ],
      [
        'Wat doet de Doomscroll limit?',
        'Scrol je 15 minuten zonder pauze in een van je apps, dan opent er in die app een pauze. Stop, of ga nog 5 minuten door; elke volgende pauze duurt iets langer. Na 22:00 komt hij al na 8 minuten. Hij meet hoe ver je scrolt, nooit wat je ziet.',
      ],
      [
        'Waarom wil ScreenLimit zien welke app je opent? Leest het mijn berichten?',
        'ScreenLimit gebruikt de toegankelijkheidsservice van Android alleen om te zien welke app opent, zodat het op tijd een pauze kan laten zien. Het leest nooit je berichten of wat je typt. Feed filter en websites blokkeren kijken alleen welk scherm of welk adres open is.',
      ],
      [
        'Verlaten mijn gegevens mijn telefoon?',
        'Nee. Er is geen account en je gebruik blijft op je telefoon. Betalen gaat via Google Play. Alleen als je zelf je e-mailadres invult, krijgen wij dat.',
      ],
      [
        'Wat is gratis, en wat kost Premium?',
        'Pauzes, Think first, app-timers, 3 apps en 1 schema zijn voor altijd gratis. Premium kost {yearly} per jaar, de eerste 7 dagen gratis, of {monthly} per maand.',
      ],
      [
        'Komt er een iPhone-versie?',
        'Android komt eerst. Kies iPhone op de wachtlijst en we laten je weten wanneer hij er is.',
      ],
      [
        'Hoe werken app-timers?',
        'Elke gekozen app krijgt zijn eigen minuten per dag, voorgesteld iets onder wat je nu gebruikt; je past ze altijd aan in Instellingen. Bij 80% krijg je één seintje, en is de tijd op, dan krijgt die app een langere pauze. Hij sluit je nooit buiten. Samen zetten je timers je doel: de tijd die je elke week terugwint.',
      ],
      [
        'Kan ik Think first uitzetten?',
        'Ja. Instellingen → Je apps → Think first. Staat hij uit, dan openen AI-apps zonder vraag.',
      ],
      [
        'Moeten mijn vrienden betalen?',
        'Nee. Een vriend telt mee zodra die ScreenLimit via jouw link installeerde, instelde en op 3 dagen gebruikte. 3 vrienden geven je een maand Premium, 5 een jaar, 10 levenslang.',
      ],
      ['Voor wie is het?', 'Voor iedereen vanaf 13 jaar die bewuster met zijn telefoon wil omgaan. Het is geen medische app.'],
    ],
  },
  final: {
    title: 'Gebruik je telefoon. Niet andersom.',
    lead: 'Zet je op de wachtlijst. Vroege vogels krijgen Premium voor altijd, voor één prijs.',
  },
  sticky: 'Gratis beginnen · Android',
  footer: {
    links: {
      privacy: 'Privacy',
      terms: 'Voorwaarden',
      contact: 'Contact',
      deleteAccount: 'Je gegevens verwijderen',
      plan: 'Gratis 7-dagen reset',
    },
    legal: '© 2026 ScreenLimit · getscreenlimit.com · 13+ · Geen medisch hulpmiddel · Geen trackers, geen advertenties',
  },
  waitlist: {
    checkTitle: 'Kijk in je inbox',
    checkBody:
      'We hebben je een mail gestuurd. Tik op de link erin om je plek op de wachtlijst te bevestigen. Niets ontvangen? Kijk in je spammap, of probeer het opnieuw.',
    confirmedTitle: 'Je staat op de lijst.',
    confirmedBody:
      'Dankjewel. We mailen je zodra ScreenLimit klaar is voor jouw telefoon, en vroege vogels horen het als eerste.',
    back: 'Terug naar de homepage',
    invite: {
      title: 'Nodig 3 vrienden uit, krijg een maand Premium',
      body: 'Deel je eigen link. Als {goal} vrienden zich aanmelden en bevestigen, krijg je bij de lancering een maand Premium cadeau.',
      progress: '{count} van {goal} vrienden aangemeld',
      done: 'Gelukt: een maand Premium is van jou bij de lancering. We mailen je hoe je hem krijgt.',
      label: 'Jouw uitnodigingslink',
      copy: 'Link kopiëren',
      copied: 'Gekopieerd',
      share: 'Delen',
      whatsapp: 'Stuur via WhatsApp',
      message: 'Ik probeer ScreenLimit: een korte pauze voor de apps die mijn tijd opeten. Meld je aan voor de wachtlijst met mijn link:',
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
    metaTitle: 'Doe mee met een detox-liga',
    eyebrow: 'Detox Together',
    titleBy: '{by} nodigt je uit voor “{league}”',
    titleLeague: 'Je bent uitgenodigd voor “{league}”',
    title: 'Je bent uitgenodigd voor een detox-liga',
    lead: 'Zeven dagen minder telefoon, met vrienden. Ieder op een eigen doel: minderen, niet stoppen.',
    howTitle: 'Zo werkt het',
    how: [
      'Je doel is je gewone dag min een uur (een half uur als je onder de twee uur zit).',
      'Elke dag onder je doel is een volgehouden dag en een punt. Houdt iedereen het vol, dan krijgen jullie allemaal een bonuspunt.',
      'Op maandag krijgt de winnaar van de week de kroon, en begint alles weer bij nul.',
    ],
    sharedTitle: 'Je liga ziet',
    shared: 'De naam die je kiest, je dagstippen (volgehouden of gebogen), punten, reeksen en badges.',
    neverTitle: 'Nooit gedeeld',
    never: 'Je minuten, je apps, je tijden of je berichten. Die blijven op je telefoon.',
    free: 'Gratis voor iedereen vanaf 16 jaar. Geen account, geen e-mail: alleen een naam. Stop wanneer je wilt, zonder dat iemand een bericht krijgt.',
    play: 'Download via Google Play',
    playSub: 'Installeer via deze knop en ScreenLimit opent meteen in deze liga.',
    open: 'Heb je ScreenLimit al? Open de liga in de app',
    iphoneTitle: 'Nog geen iPhone-versie',
    iphone: 'ScreenLimit is voorlopig alleen voor Android, dus vanaf een iPhone kun je nog niet meedoen. Laat je e-mail achter en we laten het weten als hij er is.',
    full: 'Deze liga is vol: zes is het maximum. Installeer ScreenLimit en start je eigen liga.',
    gone: 'Deze uitnodiging is verlopen, of de liga bestaat niet meer. Je kunt ScreenLimit nog steeds installeren en je eigen liga starten.',
    off: 'Detox Together is nog niet open. Laat je e-mail achter en we laten het weten zodra het zover is.',
  },
  notFound: {
    title: 'Deze pagina neemt even pauze.',
    body: 'Deze pagina bestaat niet, of is verhuisd.',
    back: 'Terug naar de homepage',
  },
  badge: { strong: 'Sterk · gerandomiseerd onderzoek', study: 'Onderzoek · verband', early: 'Vroeg · klein onderzoek' },
};

export const TEXT: Record<Lang, SiteText> = { en, nl };

/** Fills {name} placeholders. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}
