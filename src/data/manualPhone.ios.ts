import type { PhoneManual } from './manual';

/**
 * The manual on an iPhone. manual.json is Android's, and the website's too, so
 * it stays as it is: the English line on the left is the one in manual.json,
 * what stands on the right takes its place in all four languages. A line that
 * is `null` is left out. manualPhone.test.ts checks that every line on the left
 * still exists and that nothing about Android is left.
 */
export const PHONE_MANUAL: PhoneManual = {
  hide: [
    'blocks/widget',
    'help/battery',
    'help/accessibility',
    // Premium as a reward has to fit Apple's rules first (docs/IPHONE.md).
    'premium/invite',
  ],
  texts: {
    // Without inviting (see above) the chapter is about Premium alone.
    'Premium and friends': { en: 'Free and Premium', nl: 'Gratis en Premium', de: 'Gratis und Premium', fr: 'Gratuit et Premium' },
    'Free, Premium, invites': { en: 'What you get with each', nl: 'Wat je bij elk krijgt', de: 'Was jeweils dabei ist', fr: 'Ce que comprend chaque formule' },
    /* ------------------------------------------------ start/setup */
    'Allow usage access and ScreenLimit reads Android’s own log, on your phone: your daily average, the apps that pull hardest, how often you opened them, and how late you were on last night. Not now? It goes on without numbers and measures from today.': {
      en: 'Say yes to Screen Time. In the EU your iPhone then shares your own numbers with ScreenLimit, on your phone: your daily average and the apps that pull hardest. No numbers? It simply goes on without them.',
      nl: 'Geef toegang tot Schermtijd. In de EU deelt je iPhone dan je eigen cijfers met ScreenLimit, op je telefoon: je gemiddelde per dag en de apps die het hardst trekken. Geen cijfers? Dan gaat het gewoon zonder verder.',
      de: 'Erlaube den Zugriff auf die Bildschirmzeit. In der EU teilt dein iPhone dann deine eigenen Zahlen mit ScreenLimit, auf deinem Handy: deinen Tagesdurchschnitt und die Apps, die am stärksten ziehen. Keine Zahlen? Dann geht es einfach ohne sie weiter.',
      fr: 'Autorise l’accès à Temps d’écran. Dans l’UE, ton iPhone partage alors tes propres chiffres avec ScreenLimit, sur ton téléphone : ta moyenne par jour et les apps qui t’aspirent le plus. Pas de chiffres ? Ça continue sans eux, tout simplement.',
    },
    'Your apps stand in one list, most used first, and the three biggest are already switched on. Each gets a limit a little under what you use now; as you set them, you see the years they win back.': {
      en: 'With your numbers, your apps stand in one list, most used first, and the three biggest are already switched on. Without them, you tick your apps in Apple’s own list. Then each app gets a limit.',
      nl: 'Met je cijfers staan je apps in één lijst, meest gebruikt bovenaan, en de drie grootste staan al aan. Zonder cijfers vink je je apps aan in de lijst van Apple zelf. Daarna krijgt elke app een limiet.',
      de: 'Mit deinen Zahlen stehen deine Apps in einer Liste, die meistgenutzten zuerst, und die drei größten sind schon eingeschaltet. Ohne Zahlen hakst du deine Apps in der Liste von Apple an. Danach bekommt jede App ein Limit.',
      fr: 'Avec tes chiffres, tes apps sont dans une seule liste, les plus utilisées en premier, et les trois plus grosses sont déjà activées. Sans eux, tu coches tes apps dans la liste d’Apple. Ensuite, chaque app reçoit une limite.',
    },
    'If last night ran late, you see last night against tonight. “Close my apps at 23:00” sets up an evening block until 07:00; “Not now” skips it.': {
      en: '“Close my apps at 23:00” sets up an evening block until 07:00; “Not now” skips it.',
      nl: '“Sluit mijn apps om 23:00” zet een avondblok tot 07:00 klaar; “Niet nu” slaat het over.',
      de: '„Meine Apps um 23:00 schließen“ legt eine Abend-Sperre bis 07:00 an; „Jetzt nicht“ überspringt sie.',
      fr: '« Fermer mes apps à 23:00 » crée un blocage du soir jusqu’à 07:00 ; « Pas maintenant » le passe.',
    },
    'Three switches in one list: see which app opens (with the full explanation first), show the pause over it, and notifications. Each opens Android’s own page. Then you’re protected, and you choose how you’d like to go on: free with one app, or with all of them, the first month free.': {
      en: 'Two switches in one list: Screen Time, so your iPhone can put the pause in front of your apps, and notifications. Then you’re protected, and you choose how you’d like to go on: free with one app, or with all of them, the first month free.',
      nl: 'Twee schakelaars in één lijst: Schermtijd, zodat je iPhone de pauze vóór je apps kan zetten, en meldingen. Dan ben je beschermd, en kies je hoe je verder wilt: gratis met één app, of met al je apps en de eerste maand gratis.',
      de: 'Zwei Schalter in einer Liste: die Bildschirmzeit, damit dein iPhone die Pause vor deine Apps setzen kann, und Benachrichtigungen. Dann bist du geschützt und wählst, wie es weitergeht: gratis mit einer App, oder mit allen Apps und dem ersten Monat gratis.',
      fr: 'Deux boutons dans une liste : Temps d’écran, pour que ton iPhone puisse mettre la pause devant tes apps, et les notifications. Ensuite, tu es protégé·e, et tu choisis la suite : gratuit avec une app, ou toutes tes apps avec le premier mois gratuit.',
    },

    /* ------------------------------------------------ start/permissions */
    'ScreenLimit asks for four things. Each one has one job, and you can switch any of them off in Android’s settings.': {
      en: 'ScreenLimit asks for two things. Each one has one job, and you can switch both off in your iPhone’s settings.',
      nl: 'ScreenLimit vraagt om twee dingen. Elk heeft één taak, en je kunt ze allebei uitzetten in de instellingen van je iPhone.',
      de: 'ScreenLimit fragt nach zwei Dingen. Jedes hat eine Aufgabe, und du kannst beide in den Einstellungen deines iPhones ausschalten.',
      fr: 'ScreenLimit demande deux choses. Chacune a un rôle, et tu peux couper les deux dans les réglages de ton iPhone.',
    },
    'Notice which app you open': { en: 'Screen Time', nl: 'Schermtijd', de: 'Bildschirmzeit', fr: 'Temps d’écran' },
    'Android’s accessibility service tells ScreenLimit which app comes to the front, so a pause or block appears right away. This is the important one.': {
      en: 'Your iPhone itself puts the pause, your limits and your blocks in front of your apps. It does that for ScreenLimit only after your yes. This is the important one.',
      nl: 'Je iPhone zet zelf de pauze, je limieten en je blokken vóór je apps. Voor ScreenLimit doet hij dat pas na jouw ja. Dit is de belangrijkste.',
      de: 'Dein iPhone setzt die Pause, deine Limits und deine Sperren selbst vor deine Apps. Für ScreenLimit macht es das erst nach deinem Ja. Das ist die wichtigste.',
      fr: 'Ton iPhone met lui-même la pause, tes limites et tes blocages devant tes apps. Pour ScreenLimit, il ne le fait qu’après ton oui. C’est la plus importante.',
    },
    'For your nudges and your weekly report, and to tell you if Android switches ScreenLimit off.': {
      en: 'For your nudges and your weekly report.',
      nl: 'Voor je seintjes en je weekrapport.',
      de: 'Für deine Stupser und deinen Wochenbericht.',
      fr: 'Pour tes petits rappels et ton bilan hebdo.',
    },
    'Usage access': { en: 'Your minutes', nl: 'Je minuten', de: 'Deine Minuten', fr: 'Tes minutes' },
    'Shows your real screen time, and is the backup: if the first one is ever switched off, blocks keep working, only a little slower.': {
      en: 'Part of the same question: your real screen time. Apple only shares it with apps in the EU, when you say yes to that too, and with one app at a time. Everything else works without it.',
      nl: 'Hoort bij dezelfde vraag: je echte schermtijd. Apple deelt die alleen met apps in de EU, als je daar ook ja op zegt, en met één app tegelijk. De rest werkt ook zonder.',
      de: 'Gehört zur selben Frage: deine echte Bildschirmzeit. Apple teilt sie nur in der EU mit Apps, wenn du auch dazu Ja sagst, und immer nur mit einer App. Alles andere funktioniert auch ohne sie.',
      fr: 'Fait partie de la même question : ton vrai temps d’écran. Apple ne le partage avec des apps que dans l’UE, si tu dis oui à ça aussi, et avec une seule app à la fois. Tout le reste marche sans.',
    },
    'Puts the pause screen on top at once, instead of a moment later.': null,
    'Go to Settings → Permissions. Each row says On or Off, with a button that opens the right Android page.': {
      en: 'Go to Settings → Permissions. Each row says On or Off, with a button to allow it after all.',
      nl: 'Ga naar Instellingen → Toestemmingen. Bij elke regel staat Aan of Uit, met een knop om het alsnog toe te staan.',
      de: 'Geh zu Einstellungen → Berechtigungen. Jede Zeile zeigt An oder Aus, mit einem Knopf, um es doch noch zu erlauben.',
      fr: 'Va dans Réglages → Autorisations. Chaque ligne indique Activé ou Désactivé, avec un bouton pour l’autoriser après coup.',
    },
    'ScreenLimit never asks for Device Admin and never blocks uninstalling. Your phone stays yours.': {
      en: 'ScreenLimit never blocks uninstalling. Your phone stays yours.',
      nl: 'ScreenLimit houdt je nooit tegen als je de app wilt verwijderen. Je telefoon blijft van jou.',
      de: 'ScreenLimit blockiert nie das Deinstallieren. Dein Handy bleibt deins.',
      fr: 'ScreenLimit ne bloque jamais la désinstallation. Ton téléphone reste à toi.',
    },

    /* ------------------------------------------------ start/apps */
    'The apps you use most come first, and the bars show how much. Search finds any app, and the rest wait under “apps you hardly use”.': {
      en: 'With your minutes, the apps you use most come first, and the bars show how much. Without them, “Choose apps” opens Apple’s own list.',
      nl: 'Met je minuten staan de apps die je het meest gebruikt bovenaan, met een balkje voor hoeveel. Zonder minuten opent “Kies apps” de lijst van Apple zelf.',
      de: 'Mit deinen Minuten stehen die Apps, die du am meisten nutzt, oben, und die Balken zeigen, wie viel. Ohne sie öffnet „Apps wählen“ die Liste von Apple.',
      fr: 'Avec tes minutes, les apps que tu utilises le plus arrivent en premier, et les barres montrent combien. Sans elles, « Choisir des apps » ouvre la liste d’Apple.',
    },
    'Calls, text messages, maps, banking and login apps are never paused. Chat apps only if you switch them on.': {
      en: 'Calls, text messages, maps, banking and login apps are never paused when ScreenLimit recognizes them. In Apple’s own list you leave them out yourself.',
      nl: 'Bellen, sms, kaarten, bank- en inlogapps worden nooit gepauzeerd als ScreenLimit ze herkent. In de lijst van Apple laat je ze zelf uit.',
      de: 'Anrufe, SMS, Karten, Banking- und Login-Apps werden nie pausiert, wenn ScreenLimit sie erkennt. In der Liste von Apple lässt du sie selbst weg.',
      fr: 'Les appels, les SMS, les cartes, les apps bancaires et de connexion ne sont jamais mis en pause quand ScreenLimit les reconnaît. Dans la liste d’Apple, c’est toi qui les laisses de côté.',
    },

    /* ------------------------------------------------ pause */
    'When you open one of your apps, ScreenLimit shows a short pause first. It never says no: you always choose.': {
      en: 'When you open one of your apps, your iPhone shows a still screen first. Tap “Take the pause”, and ScreenLimit breathes with you. It never says no: you always choose.',
      nl: 'Als je een van je apps opent, laat je iPhone eerst een stilstaand scherm zien. Tik op “Naar de pauze”, en ScreenLimit ademt met je mee. Het zegt nooit nee: jij kiest altijd.',
      de: 'Wenn du eine deiner Apps öffnest, zeigt dein iPhone zuerst einen stillen Bildschirm. Tipp auf „Zur Pause“, und ScreenLimit atmet mit dir. Es sagt nie Nein: Du entscheidest immer selbst.',
      fr: 'Quand tu ouvres une de tes apps, ton iPhone affiche d’abord un écran fixe. Touche « Faire la pause », et ScreenLimit respire avec toi. Il ne dit jamais non : c’est toujours toi qui choisis.',
    },
    '“Do something else” closes the app and takes you back to your home screen. No lecture, no streak lost.': {
      en: 'With “Do something else” the app stays closed. No lecture, no streak lost.',
      nl: 'Met “Iets anders doen” blijft de app dicht. Geen preek, geen reeks kwijt.',
      de: 'Mit „Was anderes machen“ bleibt die App zu. Keine Predigt, keine verlorene Serie.',
      fr: 'Avec « Faire autre chose », l’app reste fermée. Pas de sermon, pas de série perdue.',
    },
    'Tap “Open anyway” and the app opens. While you stay in it, there is no new pause: the Scroll limit takes over.': {
      en: 'Tap “Open anyway” and the app opens. While you stay in it, there is no new pause: the Scroll limit takes over. A few minutes after you leave, the pause is back.',
      nl: 'Tik op “Toch openen” en de app gaat open. Zolang je erin blijft, komt er geen nieuwe pauze: de Scroll limit neemt het over. Een paar minuten nadat je weg bent, staat de pauze er weer.',
      de: 'Tipp auf „Trotzdem öffnen“, und die App geht auf. Solange du drin bleibst, kommt keine neue Pause: Das Scroll limit übernimmt. Ein paar Minuten nachdem du raus bist, ist die Pause wieder da.',
      fr: 'Touche « Ouvrir quand même » et l’app s’ouvre. Tant que tu y restes, pas de nouvelle pause : la Scroll limit prend le relais. Quelques minutes après ta sortie, la pause est de retour.',
    },
    'After 15 minutes of scrolling without a break, a pause opens right in the app. A limit that runs out brings the longer pause.': {
      en: 'After 10 minutes in the app without a break, a screen comes over it. A limit that runs out brings the longer pause.',
      nl: 'Na 10 minuten in de app zonder pauze komt er een scherm overheen. Raakt een limiet op, dan komt de langere pauze.',
      de: 'Nach 10 Minuten in der App ohne Pause legt sich ein Bildschirm darüber. Ist ein Limit aufgebraucht, kommt die längere Pause.',
      fr: 'Après 10 minutes dans l’app sans pause, un écran vient se mettre devant. Si une limite est épuisée, la pause plus longue arrive.',
    },
    'The shield closes over the app like doors, then breathes with you. Under it: your minutes in the app today and how often you opened it.': {
      en: 'The shield closes like doors, then breathes with you. When your iPhone shares your minutes, you see under it how long you were in the app today.',
      nl: 'Het schild sluit als deuren en ademt dan met je mee. Deelt je iPhone je minuten, dan zie je eronder hoelang je vandaag in de app was.',
      de: 'Das Schild schließt sich wie Türen und atmet dann mit dir. Teilt dein iPhone deine Minuten, siehst du darunter, wie lange du heute in der App warst.',
      fr: 'Le bouclier se referme comme des portes, puis respire avec toi. Si ton iPhone partage tes minutes, tu vois en dessous combien de temps tu as passé dans l’app aujourd’hui.',
    },
    'The pause comes once, when you open an app. Stay in it, and your limits take over. Back within a minute counts as the same visit; after that the pause comes again.': {
      en: 'The pause comes once, when you open an app. Stay in it, and your limits take over. Back within a few minutes counts as the same visit; after that the pause comes again.',
      nl: 'De pauze komt één keer, als je een app opent. Blijf je erin, dan nemen je limieten het over. Ben je binnen een paar minuten terug, dan telt dat als hetzelfde bezoek; daarna komt de pauze opnieuw.',
      de: 'Die Pause kommt einmal, wenn du eine App öffnest. Bleibst du drin, übernehmen deine Limits. Bist du nach wenigen Minuten zurück, zählt das als derselbe Besuch; danach kommt die Pause wieder.',
      fr: 'La pause vient une fois, quand tu ouvres une app. Si tu y restes, tes limites prennent le relais. De retour au bout de quelques minutes, c’est la même visite ; après, la pause revient.',
    },

    /* ------------------------------------------------ blocks/early */
    'You see the block screen. Tap “Still need it? Wait 15 minutes”.': {
      en: 'You see the block screen. Tap “Still need it?”, and then in ScreenLimit “Still need it? Wait 15 minutes”.',
      nl: 'Je ziet het blokkadescherm. Tik op “Toch nodig?”, en daarna in ScreenLimit op “Toch nodig? Wacht 15 minuten”.',
      de: 'Du siehst den Sperrbildschirm. Tipp auf „Trotzdem nötig?“ und dann in ScreenLimit auf „Noch nötig? Warte 15 Minuten“.',
      fr: 'Tu vois l’écran de blocage. Touche « Tu en as quand même besoin ? », puis dans ScreenLimit « Encore besoin ? Attends 15 min ».',
    },

    /* ------------------------------------------------ doomscroll */
    'Against doomscrolling: a pause in the middle of a long scroll. It never blocks: “5 more minutes” is always there.': {
      en: 'Against doomscrolling: a pause when you’ve been in an app for a while. It never blocks: “5 more minutes” is always there.',
      nl: 'Tegen doomscrollen: een pauze als je al een tijdje in een app zit. Het blokkeert nooit: “Nog 5 minuten” kan altijd.',
      de: 'Gegen Doomscrolling: eine Pause, wenn du schon eine Weile in einer App bist. Es sperrt nie: „5 Minuten mehr“ geht immer.',
      fr: 'Contre le doomscroll : une pause quand tu es dans une app depuis un moment. Elle ne bloque jamais : « 5 minutes de plus » est toujours là.',
    },
    'Scroll without a break': { en: 'In an app without a break', nl: 'In een app zonder pauze', de: 'In einer App ohne Pause', fr: 'Dans une app sans pause' },
    'During the day, after 15 minutes of scrolling in one of your apps, a pause opens right there.': {
      en: 'During the day, after 10 minutes in one of your apps, your iPhone puts a screen over it: “Stop scrolling” or “5 more minutes”.',
      nl: 'Overdag legt je iPhone na 10 minuten in een van je apps een scherm over de app: “Stop met scrollen” of “Nog 5 minuten”.',
      de: 'Tagsüber legt dein iPhone nach 10 Minuten in einer deiner Apps einen Bildschirm darüber: „Aufhören zu scrollen“ oder „5 Minuten mehr“.',
      fr: 'En journée, après 10 minutes dans une de tes apps, ton iPhone met un écran devant : « Arrêter de scroller » ou « 5 minutes de plus ».',
    },
    'From 23:00, after 15 minutes too, on a darker screen that shows when your alarm goes off. You can make it 5 or 10.': {
      en: 'From 23:00, after 10 minutes too. You can make it 5 or 15.',
      nl: 'Vanaf 23:00 ook na 10 minuten. Je kunt er 5 of 15 van maken.',
      de: 'Ab 23:00 ebenfalls nach 10 Minuten. Du kannst 5 oder 15 daraus machen.',
      fr: 'À partir de 23:00, aussi après 10 minutes. Tu peux passer à 5 ou 15.',
    },
    'Do you feel better than when you started? Better, the same, or worse.': {
      en: 'Tap “5 more minutes” and ScreenLimit asks first: do you feel better than when you started? Better, the same, or worse.',
      nl: 'Tik je op “Nog 5 minuten”, dan vraagt ScreenLimit eerst: voel je je beter dan toen je begon? Beter, hetzelfde of slechter.',
      de: 'Tippst du auf „5 Minuten mehr“, fragt ScreenLimit zuerst: Fühlst du dich besser als am Anfang? Besser, gleich oder schlechter.',
      fr: 'Touche « 5 minutes de plus », et ScreenLimit te demande d’abord : tu te sens mieux qu’au début ? Mieux, pareil ou moins bien.',
    },
    'Watching a video or listening to a podcast does not count. Only scrolling does.': {
      en: 'Your iPhone counts the time an app is open, so watching a video counts too.',
      nl: 'Je iPhone telt hoelang een app open is. Een video kijken telt dus ook mee.',
      de: 'Dein iPhone zählt, wie lange eine App offen ist. Ein Video schauen zählt also auch.',
      fr: 'Ton iPhone compte le temps où l’app est ouverte. Regarder une vidéo compte donc aussi.',
    },
    'Your limit, the scroll meter and dimming': { en: 'Your limit and your pattern', nl: 'Je limiet en je patroon', de: 'Dein Limit und dein Muster', fr: 'Ta limite et ton schéma' },
    'After “5 more minutes” the screen slowly gets darker and warmer. It lifts the moment you leave the app.': null,
    'It starts at 15 minutes, and choosing your own time is free. On the free version it watches your free app; with Premium, all your apps.': {
      en: 'It starts at 10 minutes, and choosing your own time is free. On the free version it watches your free app; with Premium, all your apps.',
      nl: 'Hij begint op 10 minuten, en je eigen tijd kiezen is gratis. In de gratis versie let hij op je gratis app, met Premium op al je apps.',
      de: 'Es beginnt bei 10 Minuten, und deine eigene Zeit zu wählen ist gratis. In der Gratis-Version gilt es für deine Gratis-App, mit Premium für alle deine Apps.',
      fr: 'Elle commence à 10 minutes, et choisir ta propre durée est gratuit. Dans la version gratuite, elle surveille ton app gratuite ; avec Premium, toutes tes apps.',
    },

    /* ------------------------------------------------ websites */
    'It works in your browser': { en: 'Your iPhone does the rest', nl: 'Je iPhone doet de rest', de: 'Den Rest macht dein iPhone', fr: 'Ton iPhone fait le reste' },
    'In Chrome, Samsung Internet, Firefox, Brave and Edge. The site gets a block screen.': {
      en: 'Instead of the site you see a page from Apple, without “Open anyway”. It takes up to 50 sites.',
      nl: 'In plaats van de site zie je een pagina van Apple, zonder “Toch openen”. Er passen maximaal 50 sites in.',
      de: 'Statt der Website siehst du eine Seite von Apple, ohne „Trotzdem öffnen“. Es gehen bis zu 50 Websites.',
      fr: 'À la place du site, tu vois une page d’Apple, sans « Ouvrir quand même ». Jusqu’à 50 sites.',
    },
    'ScreenLimit reads only the address, never the page, and only while something is on your list.': {
      en: 'ScreenLimit never looks at which sites you visit: your iPhone does the blocking.',
      nl: 'ScreenLimit kijkt nooit welke sites je bezoekt: het blokkeren doet je iPhone zelf.',
      de: 'ScreenLimit fragt nie ab, welche Websites du besuchst: Das Sperren übernimmt dein iPhone.',
      fr: 'ScreenLimit ne regarde jamais quels sites tu visites : c’est ton iPhone qui bloque.',
    },
    'This needs “Notice which app you open”. Without it, Site block does nothing yet.': {
      en: 'This needs access to Screen Time. Without it, Site block does nothing yet.',
      nl: 'Hiervoor is toegang tot Schermtijd nodig. Zonder dat doet Site block nog niets.',
      de: 'Das braucht den Zugriff auf die Bildschirmzeit. Ohne ihn bewirkt Site block noch nichts.',
      fr: 'Ça demande l’accès à Temps d’écran. Sans ça, le Site block ne fait encore rien.',
    },
    'You see “Not this site.” Tap “Leave this site” to go back.': {
      en: 'You see a page from Apple, and the site stays closed. Go back or close the tab.',
      nl: 'Je ziet een pagina van Apple en de site blijft dicht. Ga terug of sluit het tabblad.',
      de: 'Du siehst eine Seite von Apple, und die Website bleibt zu. Geh zurück oder schließ den Tab.',
      fr: 'Tu vois une page d’Apple, et le site reste fermé. Reviens en arrière ou ferme l’onglet.',
    },
    'Always on the block screen: free and anonymous help lines for your country, by chat or phone: in the Netherlands, Belgium, Germany, Austria, Switzerland, France, the US, Canada, the UK, Ireland and Australia.': {
      en: 'Always in Blocks → Site block: free and anonymous help lines for your country, by chat or phone: in the Netherlands, Belgium, Germany, Austria, Switzerland, France, the US, Canada, the UK, Ireland and Australia.',
      nl: 'Altijd bij Blocks → Site block: gratis en anonieme hulplijnen in je eigen land, via chat of telefoon: in Nederland, België, Duitsland, Oostenrijk, Zwitserland, Frankrijk, de VS, Canada, het VK, Ierland en Australië.',
      de: 'Immer unter Blocks → Site block: kostenlose und anonyme Hilfsangebote für dein Land, in Deutschland, Österreich und der Schweiz, per Chat oder Telefon.',
      fr: 'Toujours dans Blocks → Site block : des lignes d’écoute gratuites et anonymes pour ton pays, en France et en Belgique, par chat ou téléphone.',
    },
    'On the block screen, tap “Ask … for the key”, with your friend’s name. Message them, type the 6 digits, and the lock ends.': {
      en: 'In Blocks → Site block, tap “Key with …” and then “Ask … for the key”, with your friend’s name. Message them, type the 6 digits, and the lock ends.',
      nl: 'Tik bij Blocks → Site block op “Sleutel bij …” en dan op “Vraag … om de sleutel”, met de naam van je vriend. Stuur een bericht, typ de 6 cijfers, en het slot is eraf.',
      de: 'Tipp unter Blocks → Site block auf „Schlüssel bei …“ und dann auf „Bitte … um den Schlüssel“, mit dem Namen deines Freundes. Schreib ihm, gib die 6 Ziffern ein, und die Sperre endet.',
      fr: 'Dans Blocks → Site block, touche « Clé chez … », puis « Demander la clé à … », avec le prénom de ton ami·e. Écris-lui, tape les 6 chiffres, et le verrouillage s’arrête.',
    },

    /* ------------------------------------------------ insights, premium */
    'A greeting and how you’re doing against your goal. No usage access yet? A link lets you allow it.': {
      en: 'A greeting and, when your iPhone shares your minutes, how you’re doing against your goal. Screen Time not allowed yet? A link lets you do it.',
      nl: 'Een begroeting en, als je iPhone je minuten deelt, hoe je ervoor staat ten opzichte van je doel. Schermtijd nog niet toegestaan? Met een link doe je dat alsnog.',
      de: 'Eine Begrüßung und, wenn dein iPhone deine Minuten teilt, wie du im Vergleich zu deinem Ziel stehst. Bildschirmzeit noch nicht erlaubt? Über einen Link geht das.',
      fr: 'Un bonjour et, si ton iPhone partage tes minutes, où tu en es par rapport à ton objectif. Temps d’écran pas encore autorisé ? Un lien te permet de le faire.',
    },
    'Tap “Restore purchases” with the same Google account.': {
      en: 'Tap “Restore purchases” with the same Apple account.',
      nl: 'Tik op “Aankopen herstellen” met hetzelfde Apple-account.',
      de: 'Tipp mit demselben Apple Account auf „Käufe wiederherstellen“.',
      fr: 'Touche « Restaurer les achats » avec le même compte Apple.',
    },
    'During the free month everything is on. Two days before it ends we remind you. Cancel in Google Play before then and you pay nothing.': {
      en: 'During the free month everything is on. Two days before it ends we remind you. Cancel in the App Store at least a day before it ends and you pay nothing.',
      nl: 'Tijdens de gratis maand staat alles aan. Twee dagen voor het einde krijg je een seintje. Zeg minstens een dag voor het einde op in de App Store en je betaalt niets.',
      de: 'Im Gratismonat ist alles an. Zwei Tage vor dem Ende erinnern wir dich. Kündige spätestens einen Tag vor dem Ende im App Store, und du zahlst nichts.',
      fr: 'Pendant le mois gratuit, tout est activé. Deux jours avant la fin, on te le rappelle. Résilie dans l’App Store au moins un jour avant la fin et tu ne paies rien.',
    },
    'Payments go through Google Play. Cancel any time in Google Play.': {
      en: 'Payments go through the App Store. Cancel any time in the App Store.',
      nl: 'Betalen gaat via de App Store. Opzeggen kan altijd in de App Store.',
      de: 'Bezahlt wird über den App Store. Kündigen kannst du jederzeit im App Store.',
      fr: 'Le paiement passe par l’App Store. Résilie à tout moment dans l’App Store.',
    },

    /* ------------------------------------------------ privacy, help */
    'Purchases through Google Play, counting invites with an anonymous number, and your school email address only if you ask for the student price.': {
      en: 'Purchases through the App Store, with an anonymous number, and your school email address only if you ask for the student price.',
      nl: 'Aankopen via de App Store, met een anoniem nummer, en het mailadres van je school alleen als je om de studentenprijs vraagt.',
      de: 'Käufe über den App Store, mit einer anonymen Nummer, und die Mailadresse deiner Uni oder Schule, nur wenn du den Studi-Preis möchtest.',
      fr: 'Les achats via l’App Store, avec un numéro anonyme, et l’adresse e-mail de ton école seulement si tu demandes le prix étudiant.',
    },
    'Signing in with Google or an e-mail code is optional. It keeps your e-mail address, and whether you want our e-mails, with Supabase in the EU. Never your screen time or your apps. Delete it any time in Settings → Account.': {
      en: 'Signing in with an e-mail code is optional. It keeps your e-mail address, and whether you want our e-mails, with Supabase in the EU. Never your screen time or your apps. Delete it any time in Settings → Account.',
      nl: 'Inloggen met een code per e-mail is niet verplicht. Het bewaart je e-mailadres, en of je onze e-mails wilt, bij Supabase in de EU. Nooit je schermtijd of je apps. Verwijder het wanneer je wilt via Instellingen → Account.',
      de: 'Anmelden mit einem E-Mail-Code ist optional. Dabei werden deine E-Mail-Adresse und ob du unsere E-Mails willst bei Supabase in der EU gespeichert. Nie deine Bildschirmzeit oder deine Apps. Löschen kannst du es jederzeit unter Einstellungen → Konto.',
      fr: 'Se connecter avec un code par e-mail est facultatif. Ça garde ton adresse e-mail, et si tu veux nos e-mails, chez Supabase dans l’UE. Jamais ton temps d’écran ni tes apps. Supprime-le à tout moment dans Réglages → Compte.',
    },
    'Which app is in front': { en: 'The apps you chose', nl: 'De apps die jij koos', de: 'Die Apps, die du gewählt hast', fr: 'Les apps que tu as choisies' },
    'That is all “Notice which app you open” reports, most of the time.': {
      en: 'Your iPhone puts the pause in front of them. ScreenLimit only hears about it when you tap a button there or your time is up. In the EU, with your yes, it also gets your minutes per app.',
      nl: 'Je iPhone zet de pauze ervoor. ScreenLimit hoort het pas als je daar op een knop tikt of als je tijd op is. In de EU krijgt het ook je minuten per app, als jij daar ja op zegt.',
      de: 'Dein iPhone setzt die Pause davor. ScreenLimit erfährt es erst, wenn du dort auf einen Knopf tippst oder deine Zeit um ist. In der EU bekommt es auch deine Minuten pro App, wenn du Ja dazu sagst.',
      fr: 'Ton iPhone met la pause devant elles. ScreenLimit ne l’apprend que si tu touches un bouton ou si ton temps est écoulé. Dans l’UE, il reçoit aussi tes minutes par app, si tu dis oui.',
    },
    'Only a little more, when you ask for it': { en: 'Never which sites you visit', nl: 'Nooit welke sites je bezoekt', de: 'Nie, welche Websites du besuchst', fr: 'Jamais les sites que tu visites' },
    'With blocked websites, ScreenLimit reads only the address in your browser.': {
      en: 'Your iPhone blocks the sites on your list itself. Apple’s question about Screen Time covers websites too, but ScreenLimit never looks at those.',
      nl: 'Je iPhone blokkeert de sites op je lijst zelf. In de vraag van Apple over Schermtijd staan ook websites, maar daar kijkt ScreenLimit nooit naar.',
      de: 'Dein iPhone sperrt die Websites auf deiner Liste selbst. In Apples Frage zur Bildschirmzeit geht es auch um Websites, aber die fragt ScreenLimit nie ab.',
      fr: 'Ton iPhone bloque lui-même les sites de ta liste. La question d’Apple sur Temps d’écran parle aussi de sites web, mais ScreenLimit ne les regarde jamais.',
    },
    'Pauses, battery, permissions': { en: 'Pauses and permissions', nl: 'Pauzes en toestemmingen', de: 'Pausen und Berechtigungen', fr: 'Pauses et autorisations' },
    'Is “Notice which app you open” on?': { en: 'Is Screen Time allowed?', nl: 'Is Schermtijd toegestaan?', de: 'Ist die Bildschirmzeit erlaubt?', fr: 'Temps d’écran est autorisé ?' },
    'Settings → Permissions. If it says Off, tap “Switch on” and tick ScreenLimit in Android’s list.': {
      en: 'Settings → Permissions. If it says Off, tap “Allow Screen Time”.',
      nl: 'Instellingen → Toestemmingen. Staat er Uit, tik dan op “Schermtijd toestaan”.',
      de: 'Einstellungen → Berechtigungen. Steht dort Aus, tipp auf „Bildschirmzeit erlauben“.',
      fr: 'Réglages → Autorisations. S’il est indiqué Désactivé, touche « Autoriser Temps d’écran ».',
    },
    'After “Open anyway” there is no new pause while you stay in the app, or when you’re back within a minute. During a block it is 10 minutes.': {
      en: 'After “Open anyway” there is no new pause while you stay in the app, or when you’re back within a few minutes. During a block it is 10 minutes.',
      nl: 'Na “Toch openen” komt er geen nieuwe pauze zolang je in de app blijft, of als je binnen een paar minuten terug bent. Tijdens een blok is dat 10 minuten.',
      de: 'Nach „Trotzdem öffnen“ kommt keine neue Pause, solange du in der App bleibst oder nach wenigen Minuten zurück bist. Während eines Blocks sind es 10 Minuten.',
      fr: 'Après « Ouvrir quand même », pas de nouvelle pause tant que tu restes dans l’app, ou si tu reviens au bout de quelques minutes. Pendant un blocage, c’est 10 minutes.',
    },
  },
};
