/**
 * What ScreenLimit says differently on an iPhone: the text on the left is
 * Android's, the one on the right takes its place. The screens stay the same
 * on both phones and `tr()` picks (src/i18n/index.ts). i18n.test.ts checks that
 * every text on the left is still in the app and every one on the right is
 * translated.
 */
export const PHONE_TEXTS: Record<string, string> = {
  'Accessibility, usage access, overlay':
    'Screen Time and notifications',
  'Allow usage access and your screen time shows up here.':
    'Say yes to Screen Time, and ScreenLimit can step in.',
  'Allow usage access':
    'Allow Screen Time',
  'ScreenLimit can’t see which app opens, so your apps open without a pause.':
    'iOS doesn’t let ScreenLimit step in yet, so your apps open without a pause.',
  'Measured on this phone from Android’s screen-time log and ScreenLimit’s own counts. “Before” is your daily average in the 7 days before you started. Nothing leaves your phone.':
    'Measured on this iPhone from Apple’s Screen Time and ScreenLimit’s own counts. “Before” is your daily average in the 7 days before you started. Nothing leaves your phone.',
  'Measured on this phone from Android’s screen-time log. The image you share shows totals only, never which apps.':
    'Measured on this iPhone from Apple’s Screen Time. The image you share shows totals only, never which apps.',
  'Every time you opened one of your apps this week.':
    'Every pause before one of your apps this week.',
  'When you set up ScreenLimit there was no screen-time history on this phone to measure, so there is no honest baseline. Grant usage access and your chosen apps will be compared from here on.':
    'When you set up ScreenLimit, your iPhone had no screen time to share, so there is no honest baseline. Once it shares your minutes, your chosen apps are compared from there on.',
  'From Android’s own screen-time log, on this phone.':
    'From Apple’s Screen Time, on this phone.',
  'Your week, hidden until you allow usage access':
    'Your week, hidden until you say yes to Screen Time',
  'Your minutes today fall like sand. Needs usage access.':
    'Your minutes today fall like sand, when your iPhone shares them.',
  'ScreenLimit notices which app you open and steps in right away.':
    'Your iPhone puts a pause in front of the apps you chose.',
  'ScreenLimit can’t see which app is open, so blocked apps open without a pause. It often switches off after an Android update.':
    'iOS doesn’t let ScreenLimit step in right now, so your apps open without a pause.',
  'Tap Turn back on, then ScreenLimit':
    'Tap Turn back on',
  'Switch it on; ScreenLimit comes back by itself':
    'Say yes when your iPhone asks about Screen Time',
  'It only sees which app is open. Never your messages, never what you type.':
    'ScreenLimit never sees your messages or what you type.',
  'Everything is set, but ScreenLimit cannot see which app opens yet. Turn detection on from Today whenever you are ready.':
    'Everything is set, but iOS doesn’t let ScreenLimit step in yet. Say yes to Screen Time from Today whenever you are ready.',
  '{feature} needs “Notice which app you open”':
    '{feature} needs access to Screen Time',
  'Without it, ScreenLimit cannot see which screen or address is open, so this does nothing yet.':
    'Without it, iOS doesn’t let ScreenLimit step in, so this does nothing yet.',
  'The scroll meter and dimming':
    'The Scroll limit',
  'In real life, Instagram now closes and you’re back on your home screen. No lecture, no streak lost.':
    'In real life, Instagram stays closed now. No lecture, no streak lost.',
  'After {minutes} minutes of scrolling without a break in one of your apps, a pause opens right there.':
    'After {minutes} minutes in one of your apps, a pause comes over it.',
  'Watching a video or listening to a podcast does not count. Only scrolling does.':
    'Your iPhone counts the time an app is open, so watching a video counts too.',
  'A reminder when you\'ve been scrolling a while. Never more than you set here.':
    'A heads-up when most of a limit is used. Never more than you set here.',
  'Calls, text messages, maps, banking and login apps are never paused. Chat apps only if you switch them on here.':
    'Leave out your bank, maps and anything you can’t do without. ScreenLimit skips the ones it recognizes.',
  'In Chrome, Samsung Internet, Firefox, Brave and Edge. Only the web address is read, never the page.':
    'Your iPhone does the blocking. ScreenLimit never sees which sites you visit.',
  'Always · every browser listed below':
    'Always',
  'To do this, ScreenLimit reads only the address in Chrome, Samsung Internet, Firefox, Brave and Edge — never the page — and only while something is on this list. It never leaves your phone.':
    'Your iPhone does this itself: instead of the site you see a page from Apple, without “Open anyway”. It takes up to 50 sites. ScreenLimit never sees which sites you visit.',
  'They’re blocked in Chrome, Samsung Internet, Firefox, Brave and Edge.':
    'Your iPhone blocks them for you.',
  'The accessibility service reports which app is in front. It only looks inside an app if you block a website, and then only at the address in your browser.':
    'Your iPhone itself puts the pause in front of your apps. ScreenLimit can’t look inside an app, and never sees which sites you visit.',
  'No Device Admin, nothing that blocks uninstalling. You can switch off our permissions any time.':
    'Nothing that blocks uninstalling. You can switch off our permissions any time.',
  'We remind you two days before. Don’t want to continue? Cancel in Google Play before then and you pay nothing.':
    'We remind you two days before. Don’t want to continue? Cancel in the App Store at least a day before and you pay nothing.',
  'Free until {date}, then {price} a year. We remind you two days before. Cancel in Google Play before then and you pay nothing.':
    'Free until {date}, then {price} a year. We remind you two days before. Cancel in the App Store at least a day before and you pay nothing.',
  'On {day} Premium continues at {price} a year. Don’t want that? Cancel in Google Play before then and you pay nothing.':
    'On {day} Premium continues at {price} a year. Don’t want that? Cancel in the App Store at least a day before and you pay nothing.',
  '{price} a year instead of paying every month. Your monthly plan is replaced, never doubled, and Google Play credits what’s left of this month.':
    '{price} a year instead of paying every month. Your monthly plan is replaced, never doubled, and Apple gives back what’s left of this month.',
  '{price} a month. Renews automatically; cancel anytime in Google Play.':
    '{price} a month. Renews automatically; cancel anytime in the App Store.',
  '{price} a year. Renews automatically; cancel anytime in Google Play.':
    '{price} a year. Renews automatically; cancel anytime in the App Store.',
  'Payments go through Google Play. Your usage data never leaves your phone.':
    'Payments go through the App Store. Your usage data never leaves your phone.',
  'Manage or cancel in Google Play':
    'Manage or cancel in the App Store',
  'No connection to Google Play. Check your internet and try again.':
    'No connection to the App Store. Check your internet and try again.',
  'Something went wrong with Google Play. Please try again.':
    'Something went wrong with the App Store. Please try again.',
  'Couldn’t reach Google Play. Check your connection and try again.':
    'Couldn’t reach the App Store. Check your connection and try again.',
  'Your payment is being processed. Premium will unlock automatically once Google Play confirms it.':
    'Your payment is being processed. Premium will unlock automatically once Apple confirms it.',
  'Purchases: Google Play and RevenueCat, our payment service, see an anonymous number and what you bought, never how you use your phone. Inviting friends uses that same anonymous number, to count who joined. And your email address, only if you type it in yourself for tips by email.':
    'Purchases: Apple and RevenueCat, our payment service, see an anonymous number and what you bought, never how you use your phone. Inviting friends uses that same anonymous number, to count who joined. And your email address, only if you type it in yourself for tips by email.',
  'Free until {date}. After that Premium continues and Google Play charges you.':
    'Free until {date}. After that Premium continues and Apple charges you.',
  'Your e-mail address and your e-mail choice are deleted at once. ScreenLimit keeps working on this phone, and your Premium stays with Google Play.':
    'Your e-mail address and your e-mail choice are deleted at once. ScreenLimit keeps working on this phone, and your Premium stays with your Apple account.',
};
