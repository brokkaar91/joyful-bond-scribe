import { FEATURES } from '@/config/features';
import { isScreenLimit } from '@/config/trial';
import type { AppCategory } from '@/lib/pauseDecision';

/**
 * Known packages, so a fresh install can pre-select the usual suspects in O4
 * without ever needing QUERY_ALL_PACKAGES (CLAUDE.md rule 4). Anything not
 * listed here is category "other" until the user selects it.
 */
export const SCROLL_PACKAGES: Record<string, string> = {
  // Social media
  'com.instagram.android': 'Instagram',
  'com.instagram.lite': 'Instagram Lite',
  'com.instagram.barcelona': 'Threads',
  'com.zhiliaoapp.musically': 'TikTok',
  'com.ss.android.ugc.trill': 'TikTok',
  'com.zhiliaoapp.musically.go': 'TikTok Lite',
  'com.google.android.youtube': 'YouTube',
  'com.snapchat.android': 'Snapchat',
  'com.twitter.android': 'X',
  'com.facebook.katana': 'Facebook',
  'com.facebook.lite': 'Facebook Lite',
  'com.reddit.frontpage': 'Reddit',
  'com.pinterest': 'Pinterest',
  'tv.twitch.android.app': 'Twitch',
  'com.bereal.ft': 'BeReal',
  'com.discord': 'Discord',
  'com.tumblr': 'Tumblr',
  'xyz.blueskyweb.app': 'Bluesky',
  'org.joinmastodon.android': 'Mastodon',
  'com.ninegag.android.app': '9GAG',
  'com.bd.nproject': 'Lemon8',
  // Swiping
  'com.tinder': 'Tinder',
  'com.bumble.app': 'Bumble',
  'co.hinge.app': 'Hinge',
};

export const AI_PACKAGES: Record<string, string> = {
  'com.openai.chatgpt': 'ChatGPT',
  'com.google.android.apps.bard': 'Gemini',
  'com.anthropic.claude': 'Claude',
  'com.microsoft.copilot': 'Copilot',
  'ai.perplexity.app.android': 'Perplexity',
  'com.facebook.stella': 'Meta AI',
  'com.deepseek.chat': 'DeepSeek',
  'ai.x.grok': 'Grok',
};

/** Watching and listening: grouped as "Video & music" in every app list. */
export const VIDEO_PACKAGES: Record<string, string> = {
  'com.google.android.youtube': 'YouTube',
  'tv.twitch.android.app': 'Twitch',
  'com.netflix.mediaclient': 'Netflix',
  'com.disney.disneyplus': 'Disney+',
  'com.amazon.avod.thirdpartyclient': 'Prime Video',
  'com.hbo.hbonow': 'Max',
  'nl.npo.player': 'NPO Start',
  'com.videoland.app': 'Videoland',
  'com.spotify.music': 'Spotify',
  'com.google.android.apps.youtube.music': 'YouTube Music',
};

/** Chat, e-mail and call apps: grouped as "Messaging", never switched on for you; the phone's own SMS app is never paused. */
export const MESSAGING_PACKAGES: Record<string, string> = {
  'com.whatsapp': 'WhatsApp',
  'com.whatsapp.w4b': 'WhatsApp Business',
  'org.telegram.messenger': 'Telegram',
  'com.facebook.orca': 'Messenger',
  'org.thoughtcrime.securesms': 'Signal',
  // E-mail and calls: like chat, never switched on for you (Geoff, 2026-10-13:
  // Gmail and Meet showed up under "Social media", from Android's own category).
  'com.google.android.gm': 'Gmail',
  'com.microsoft.office.outlook': 'Outlook',
  'com.samsung.android.email.provider': 'Samsung Email',
  'ch.protonmail.android': 'Proton Mail',
  'com.google.android.apps.tachyon': 'Meet',
  'com.google.android.apps.meetings': 'Meet',
  'com.microsoft.teams': 'Teams',
  'us.zoom.videomeetings': 'Zoom',
  'com.skype.raider': 'Skype',
};

/**
 * Networks that are mostly for work: grouped as "Productivity", so they wait
 * under "apps you hardly use" (Geoff, 2026-10-13: LinkedIn belongs with the others).
 */
export const WORK_PACKAGES: Record<string, string> = {
  'com.linkedin.android': 'LinkedIn',
};

/** Web shops and delivery apps: grouped as "Shopping". */
export const SHOPPING_PACKAGES: Record<string, string> = {
  'com.amazon.mShop.android.shopping': 'Amazon',
  'com.bol.shop': 'bol',
  'de.zalando.mobile': 'Zalando',
  'com.einnovation.temu': 'Temu',
  'com.zzkko': 'SHEIN',
  'com.alibaba.aliexpresshd': 'AliExpress',
  'fr.vinted': 'Vinted',
  'nl.marktplaats.android': 'Marktplaats',
};

/** Browsers whose URL bar the Browser AI module may read (SPEC.md §3). */
export const BROWSER_PACKAGES = [
  'com.android.chrome',
  'com.sec.android.app.sbrowser',
  'org.mozilla.firefox',
  'com.brave.browser',
  'com.microsoft.emmx',
] as const;

/** AI sites the Browser AI module looks for, in the URL bar only. */
export const AI_HOSTS = [
  'chatgpt.com',
  'chat.openai.com',
  'gemini.google.com',
  'claude.ai',
  'copilot.microsoft.com',
  'perplexity.ai',
] as const;

/**
 * Banks, payment apps and the apps you sign in with: never paused either, a
 * payment at the till cannot wait for a breath. Android has no category for
 * them, so this is a list of names, checked against Google Play on 2026-12-21.
 */
export const MONEY_AND_LOGIN_PACKAGES = [
  // Netherlands and Belgium
  'com.ing.mobile',
  'com.ing.banking',
  'com.abnamro.nl.mobile.payments',
  'com.abnamro.nl.tikkie',
  'nl.rabomobiel',
  'com.bunq.android',
  'nl.devolksbank.asn.bankieren',
  'com.triodos.bankingnl',
  'bvm.bvmapp',
  'com.kbc.mobile.android.phone.kbc',
  'be.belfius.directmobile.android',
  'com.bnpp.easybanking',
  'be.argenta.bankieren',
  'nl.rijksoverheid.digid.pub',
  'be.bmid.itsme',
  // Germany and France
  'com.starfinanz.smob.android.sfinanzstatus',
  'de.commerzbanking.mobil',
  'com.db.pwcc.dbmobile',
  'de.ingdiba.bankingapp',
  'com.dkbcodefactory.banking',
  'de.number26.android',
  'fr.creditagricole.androidapp',
  'net.bnpparibas.mescomptes',
  'com.caisseepargne.android.mobilebanking',
  'mobi.societegenerale.mobile.lappli',
  'com.boursorama.android.clients',
  'com.fortuneo.android',
  // United States
  'com.chase.sig.android',
  'com.infonow.bofa',
  'com.wf.wellsfargomobile',
  'com.citi.citimobile',
  'com.konylabs.capitalone',
  'com.usbank.mobilebanking',
  'com.venmo',
  'com.squareup.cash',
  // Everywhere
  'com.revolut.revolut',
  'com.transferwise.android',
  'com.paypal.android.p2pmobile',
  'com.google.android.apps.walletnfcrel',
  'com.google.android.apps.authenticator2',
  'com.azure.authenticator',
] as const;

/**
 * Never paused and never blocked, whatever the user selects: the phone has to
 * stay a phone (SPEC.md §7, design copy on H1).
 */
export const NEVER_PAUSED_PACKAGES = [
  'com.android.dialer',
  'com.google.android.dialer',
  'com.samsung.android.dialer',
  'com.android.mms',
  'com.google.android.apps.messaging',
  'com.samsung.android.messaging',
  'com.google.android.apps.maps',
  'com.android.settings',
] as const;

/**
 * The kind of pause an app gets. Without Think first (FEATURES.ai off), an AI
 * app is paused like any other chosen app, so choosing ChatGPT still does
 * something.
 */
export function withThinkFirst(category: AppCategory): AppCategory {
  return category === 'ai' && !FEATURES.ai ? 'scroll' : category;
}

export function categoryFor(packageName: string): AppCategory {
  if (packageName in AI_PACKAGES) return withThinkFirst('ai');
  if (packageName in SCROLL_PACKAGES) return 'scroll';
  return 'other';
}

export function knownLabel(packageName: string): string | undefined {
  return SCROLL_PACKAGES[packageName] ?? AI_PACKAGES[packageName];
}

export function isNeverPaused(packageName: string): boolean {
  return (
    isScreenLimit(packageName) ||
    (NEVER_PAUSED_PACKAGES as readonly string[]).includes(packageName) ||
    (MONEY_AND_LOGIN_PACKAGES as readonly string[]).includes(packageName)
  );
}
