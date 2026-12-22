/**
 * The iPhone's names for apps we know. Everywhere in ScreenLimit an app goes by
 * one id, the one from src/data/apps.ts (Android's package name), so the lists,
 * the history and the rules are the same on both phones. An iPhone calls the
 * same app something else ("com.burbn.instagram"); this table translates.
 * Checked against the App Store on 2026-12-22.
 *
 * The link opens the app from ScreenLimit after a pause. Without one, or when it
 * does not work, the user goes back themselves (src/app/pause/go-back.tsx).
 */
const APPS: Record<string, [id: string, link?: string]> = {
  'com.burbn.instagram': ['com.instagram.android', 'instagram://'],
  'com.burbn.barcelona': ['com.instagram.barcelona', 'barcelona://'],
  'com.zhiliaoapp.musically': ['com.zhiliaoapp.musically', 'snssdk1233://'],
  'com.google.ios.youtube': ['com.google.android.youtube', 'youtube://'],
  'com.toyopagroup.picaboo': ['com.snapchat.android', 'snapchat://'],
  'com.atebits.Tweetie2': ['com.twitter.android', 'twitter://'],
  'com.facebook.Facebook': ['com.facebook.katana', 'fb://'],
  'com.reddit.Reddit': ['com.reddit.frontpage', 'reddit://'],
  pinterest: ['com.pinterest', 'pinterest://'],
  'tv.twitch': ['tv.twitch.android.app', 'twitch://'],
  'AlexisBarreyat.BeReal': ['com.bereal.ft'],
  'com.hammerandchisel.discord': ['com.discord', 'discord://'],
  'com.tumblr.tumblr': ['com.tumblr', 'tumblr://'],
  'xyz.blueskyweb.app': ['xyz.blueskyweb.app', 'bluesky://'],
  'org.joinmastodon.app': ['org.joinmastodon.android', 'mastodon://'],
  'com.9gag.ios.mobile': ['com.ninegag.android.app'],
  'com.cardify.tinder': ['com.tinder', 'tinder://'],
  'com.moxco.bumble': ['com.bumble.app', 'bumble://'],
  'co.hinge.mobile.ios': ['co.hinge.app'],
  // AI
  'com.openai.chat': ['com.openai.chatgpt', 'chatgpt://'],
  'com.google.gemini': ['com.google.android.apps.bard'],
  'com.anthropic.claude': ['com.anthropic.claude', 'claude://'],
  'com.microsoft.officemobile': ['com.microsoft.copilot'],
  'ai.perplexity.app': ['ai.perplexity.app.android'],
  'com.facebook.stellaapp': ['com.facebook.stella'],
  'com.deepseek.chat': ['com.deepseek.chat'],
  'ai.x.GrokApp': ['ai.x.grok'],
  // Video and music
  'com.netflix.Netflix': ['com.netflix.mediaclient', 'nflx://'],
  'com.disney.disneyplus': ['com.disney.disneyplus', 'disneyplus://'],
  'com.amazon.aiv.AIVApp': ['com.amazon.avod.thirdpartyclient', 'aiv://'],
  'com.wbd.hbomax': ['com.hbo.hbonow'],
  'nl.omroep.uitzendinggemist': ['nl.npo.player'],
  'nl.rtl.videoland.v2': ['com.videoland.app'],
  'com.spotify.client': ['com.spotify.music', 'spotify://'],
  'com.google.ios.youtubemusic': ['com.google.android.apps.youtube.music', 'youtubemusic://'],
  // Messages, mail and work
  'net.whatsapp.WhatsApp': ['com.whatsapp', 'whatsapp://'],
  'net.whatsapp.WhatsAppSMB': ['com.whatsapp.w4b'],
  'ph.telegra.Telegraph': ['org.telegram.messenger', 'tg://'],
  'com.facebook.Messenger': ['com.facebook.orca', 'fb-messenger://'],
  'org.whispersystems.signal': ['org.thoughtcrime.securesms', 'sgnl://'],
  'com.google.Gmail': ['com.google.android.gm', 'googlegmail://'],
  'com.microsoft.Office.Outlook': ['com.microsoft.office.outlook', 'ms-outlook://'],
  'ch.protonmail.protonmail': ['ch.protonmail.android'],
  'com.google.Tachyon': ['com.google.android.apps.tachyon'],
  'com.microsoft.skype.teams': ['com.microsoft.teams', 'msteams://'],
  'us.zoom.videomeetings': ['us.zoom.videomeetings', 'zoomus://'],
  'com.linkedin.LinkedIn': ['com.linkedin.android', 'linkedin://'],
  'com.google.chrome.ios': ['com.android.chrome'],
  // Shops
  'com.amazon.Amazon': ['com.amazon.mShop.android.shopping'],
  'com.amazon.AmazonUK': ['com.amazon.mShop.android.shopping'],
  'com.bol.bol-com': ['com.bol.shop'],
  'de.zalando.iphone': ['de.zalando.mobile', 'zalando://'],
  'com.einnovation.temu': ['com.einnovation.temu'],
  'zzkko.com.ZZKKO': ['com.zzkko'],
  'com.alibaba.iAliexpress': ['com.alibaba.aliexpresshd', 'aliexpress://'],
  'lt.manodrabuziai.fr': ['fr.vinted'],
  'com.marktplaats.iphone': ['nl.marktplaats.android'],
  // Never paused: the phone itself, banks and signing in (isNeverPaused).
  'com.apple.mobilephone': ['com.android.dialer'],
  'com.apple.facetime': ['com.android.dialer'],
  'com.apple.MobileSMS': ['com.android.mms'],
  'com.apple.Maps': ['com.google.android.apps.maps'],
  'com.google.Maps': ['com.google.android.apps.maps'],
  'com.apple.Preferences': ['com.android.settings'],
  'com.apple.Passbook': ['com.google.android.apps.walletnfcrel'],
  'nl.ing.iphone.app.Bankieren': ['com.ing.mobile'],
  'be.ING.OneApp': ['com.ing.banking'],
  'com.abnamro.nl.bankieren': ['com.abnamro.nl.mobile.payments'],
  'com.abnamro.tikkie': ['com.abnamro.nl.tikkie'],
  'nl.Rabobank.Bankieren': ['nl.rabomobiel'],
  'com.bunq.ios': ['com.bunq.android'],
  'nl.devolksbank.asn.banking': ['nl.devolksbank.asn.bankieren'],
  'nl.devolksbank.sns.banking': ['nl.devolksbank.asn.bankieren'],
  'nl.devolksbank.regiobank.banking': ['nl.devolksbank.asn.bankieren'],
  'com.triodos.bankingnl': ['com.triodos.bankingnl'],
  'com.triodos.bankingbe': ['com.triodos.bankingnl'],
  'eu.bc-mc.bcmc': ['bvm.bvmapp'],
  'be.kbc.kbcbankingiphone': ['com.kbc.mobile.android.phone.kbc'],
  'be.belfius.BelfiusDirectMobile': ['be.belfius.directmobile.android'],
  'be.bnpparibasfortis.iphoneeasybankingRelease': ['com.bnpp.easybanking'],
  'be.argenta.bankieren': ['be.argenta.bankieren'],
  'nl.rijksoverheid.digid.pub': ['nl.rijksoverheid.digid.pub'],
  'be.bmid.itsme': ['be.bmid.itsme'],
  'de.starfinanz.Finanzstatus': ['com.starfinanz.smob.android.sfinanzstatus'],
  'de.starfinanz.pushTanApp': ['com.starfinanz.smob.android.sfinanzstatus'],
  'de.softgames.commerzbank': ['de.commerzbanking.mobil'],
  'com.commerzbank.photoTAN': ['de.commerzbanking.mobil'],
  'com.db.pbc.ng.mobile': ['com.db.pwcc.dbmobile'],
  'com.db.pbc.phototan.db': ['com.db.pwcc.dbmobile'],
  'de.ingdiba.bankingapp': ['de.ingdiba.bankingapp'],
  'de.dkb.banking': ['com.dkbcodefactory.banking'],
  'de.no26.Number26': ['de.number26.android'],
  'fr.creditagricole.monbudget': ['fr.creditagricole.androidapp'],
  'net.bnpparibas.mescomptesiphone': ['net.bnpparibas.mescomptes'],
  'fr.caisse-epargne.dem': ['com.caisseepargne.android.mobilebanking'],
  'mobi.societegenerale.mobile.lappli': ['mobi.societegenerale.mobile.lappli'],
  'com.boursorama.boursoclient': ['com.boursorama.android.clients'],
  'com.fortuneo.fortuneo': ['com.fortuneo.android'],
  'com.chase': ['com.chase.sig.android'],
  'com.bankofamerica.BofA': ['com.infonow.bofa'],
  'com.wf.mobilebanking': ['com.wf.wellsfargomobile'],
  'com.citigroup.citimobile': ['com.citi.citimobile'],
  'com.capitalone.enterprisemobilebanking': ['com.konylabs.capitalone'],
  'com.usbank.icmobilebanking': ['com.usbank.mobilebanking'],
  'net.kortina.labs.Venmo': ['com.venmo'],
  'com.squareup.cash': ['com.squareup.cash'],
  'com.revolut.revolut': ['com.revolut.revolut'],
  'com.transferwise.Transferwise': ['com.transferwise.android'],
  'com.yourcompany.PPClient': ['com.paypal.android.p2pmobile'],
  'com.google.Authenticator': ['com.google.android.apps.authenticator2'],
  'com.microsoft.azureauthenticator': ['com.azure.authenticator'],
};

export const IPHONE_APPS: readonly { bundleId: string; id: string; link?: string }[] = Object.entries(APPS).map(
  ([bundleId, [id, link]]) => ({ bundleId, id, ...(link ? { link } : {}) }),
);

/** Our id for an app on this iPhone; its own when we do not know it. */
export function idForIphone(bundleId: string): string {
  return APPS[bundleId]?.[0] ?? bundleId;
}

/** The link that opens this app, when we know one. */
export function appLink(id: string): string | null {
  return IPHONE_APPS.find((a) => a.id === id && a.link)?.link ?? null;
}
