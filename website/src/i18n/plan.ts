/**
 * The free 7-day plan (the lead magnet on /plan/): one small experiment a day,
 * each backed by a fact from the app's own src/data/facts.json. The landing
 * page shows the day titles; /plan/start/, reached from the confirmation
 * email, shows the whole plan.
 */
import type { FullLang } from './site';

export type PlanDay = {
  title: string;
  why: string;
  steps: string[];
  /** A fact id from src/data/facts.json, shown with its source. */
  fact: string;
};

type PlanText = {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  h1: string;
  lead: string;
  points: string[];
  daysTitle: string;
  formTitle: string;
  cta: string;
  consent: string;
  successTitle: string;
  successBody: string;
  teaser: string;
  startTitle: string;
  startLead: string;
  dayLabel: string;
  factLabel: string;
  outroTitle: string;
  outro: string;
  outroCta: string;
  notAdvice: string;
  days: PlanDay[];
};

export const PLAN: Record<FullLang, PlanText> = {
  en: {
    metaTitle: 'The 7-day screen-time reset — free — ScreenLimit',
    metaDescription:
      'Seven small experiments, five minutes a day, each backed by research. Free, by email, from the makers of ScreenLimit.',
    eyebrow: 'Free · 7 days · 5 minutes a day',
    h1: 'The 7-day screen-time reset',
    lead: 'Seven small experiments to get your phone back to being a tool. No detox, no willpower speeches: one change a day, each backed by a real study.',
    points: [
      'One short step a day, about five minutes',
      'Each step comes with the research behind it',
      'Works on any phone, with or without ScreenLimit',
    ],
    daysTitle: 'What you’ll do',
    formTitle: 'Get the plan',
    cta: 'Send me the plan',
    consent:
      'You get one email to confirm, then the plan. We’ll also tell you when ScreenLimit launches. No spam, unsubscribe anytime.',
    successTitle: 'Check your inbox.',
    successBody: 'Tap the link in the email we just sent, and the plan opens.',
    teaser: 'Not ready for an app yet? Get the free 7-day reset.',
    startTitle: 'Your 7-day reset',
    startLead:
      'One step a day, in this order. Each takes about five minutes. Missed a day? Just carry on the next: this is practice, not a test.',
    dayLabel: 'Day {n}',
    factLabel: 'Why this works',
    outroTitle: 'After day 7',
    outro:
      'Keep the steps that helped and drop the rest. If you want the pause from day 3 to happen on its own, before every app you choose, that is exactly what ScreenLimit does. You’re on the list, so you’ll hear first when it launches.',
    outroCta: 'See how ScreenLimit works',
    notAdvice: 'This plan is not medical advice. The research is about groups of people, not about you personally.',
    days: [
      {
        title: 'Look, don’t judge',
        why: 'You can only change what you can see. Today is just about noticing.',
        steps: [
          'Open your phone’s screen-time overview (Android: Settings → Digital Wellbeing; iPhone: Settings → Screen Time).',
          'Write down three numbers: your daily average, your top app and how many times you unlock your phone.',
          'That’s it. No changes yet.',
        ],
        fact: 'aer-2022-habit',
      },
      {
        title: 'Choose your own limit',
        why: 'A limit you set yourself, in advance, works better than a rule from someone else.',
        steps: [
          'Take your top app from day 1 and decide on a daily amount that feels realistic, not heroic. A quarter less is a good start.',
          'Set it as an app timer (Digital Wellbeing or Screen Time).',
          'Tell one person your number.',
        ],
        fact: 'aer-2022-own-limits',
      },
      {
        title: 'Put a pause in the way',
        why: 'Most opens happen before you’ve decided to. A tiny delay gives the thought a moment to catch up.',
        steps: [
          'Move your three most-used apps off the home screen, into a folder on the last page.',
          'Before opening one today, take one breath and ask: what do I need it for?',
          'If the answer is “nothing really”, close it. No guilt either way.',
        ],
        fact: 'pnas-2023-pause-app',
      },
      {
        title: 'Give your evening back',
        why: 'The last half hour before sleep is where one more video turns into forty minutes.',
        steps: [
          'Pick a time 30 minutes before you want to sleep. Set an alarm for it.',
          'When it goes, put your phone to charge outside your bedroom, or at least out of reach.',
          'Use a cheap alarm clock, or keep the phone’s alarm but out of reach.',
        ],
        fact: 'plos-2020-sleep-onset',
      },
      {
        title: 'One offline hour',
        why: 'You don’t need a weekend detox to feel the difference. Start with one hour.',
        steps: [
          'Choose one hour today and switch off mobile data and Wi-Fi (calls still work).',
          'Plan what you’ll do instead before it starts: a walk, cooking, a book, a friend.',
          'Afterwards, notice how it felt. Write down one word.',
        ],
        fact: 'pnas-nexus-2025-wellbeing',
      },
      {
        title: 'Think first',
        why: 'AI is useful, but handing off every first thought makes your own thinking rusty.',
        steps: [
          'Next time you’re about to ask ChatGPT or another AI something, set a 2-minute timer first.',
          'Write down your own first idea or answer, however rough.',
          'Then ask the AI, and compare. Use it for hints, not for the whole answer.',
        ],
        fact: 'pnas-2025-maths-drop',
      },
      {
        title: 'Swap, don’t just cut',
        why: 'The time you win back only helps if it goes somewhere you care about.',
        steps: [
          'Plan one thing for this week with another person, or outside: a walk, a call, a game, a coffee.',
          'Look at your screen time again and compare it with day 1.',
          'Pick the two steps from this week that helped most, and keep them.',
        ],
        fact: 'pnas-nexus-2025-people',
      },
    ],
  },
  nl: {
    metaTitle: 'De 7-dagen schermtijdreset — gratis — ScreenLimit',
    metaDescription:
      'Zeven kleine experimenten, vijf minuten per dag, elk onderbouwd met onderzoek. Gratis, per mail, van de makers van ScreenLimit.',
    eyebrow: 'Gratis · 7 dagen · 5 minuten per dag',
    h1: 'De 7-dagen schermtijdreset',
    lead: 'Zeven kleine experimenten om je telefoon weer een hulpmiddel te maken. Geen detox, geen preek over wilskracht: één verandering per dag, elk onderbouwd met echt onderzoek.',
    points: [
      'Elke dag één korte stap, ongeveer vijf minuten',
      'Bij elke stap het onderzoek erachter',
      'Werkt op elke telefoon, met of zonder ScreenLimit',
    ],
    daysTitle: 'Dit ga je doen',
    formTitle: 'Ontvang het plan',
    cta: 'Stuur me het plan',
    consent:
      'Je krijgt één mail om te bevestigen, daarna het plan. We laten je ook weten wanneer ScreenLimit uitkomt. Geen spam, altijd af te melden.',
    successTitle: 'Kijk in je inbox.',
    successBody: 'Tik op de link in de mail die we net stuurden, dan opent het plan.',
    teaser: 'Nog niet klaar voor een app? Ontvang de gratis 7-dagen reset.',
    startTitle: 'Jouw 7-dagen reset',
    startLead:
      'Elke dag één stap, in deze volgorde. Elke stap kost ongeveer vijf minuten. Een dag gemist? Ga gewoon verder met de volgende: dit is oefenen, geen toets.',
    dayLabel: 'Dag {n}',
    factLabel: 'Waarom dit werkt',
    outroTitle: 'Na dag 7',
    outro:
      'Houd de stappen die hielpen en laat de rest los. Wil je dat de pauze van dag 3 vanzelf gebeurt, vóór elke app die je kiest? Dat is precies wat ScreenLimit doet. Je staat op de lijst, dus je hoort het als eerste wanneer de app uitkomt.',
    outroCta: 'Bekijk hoe ScreenLimit werkt',
    notAdvice: 'Dit plan is geen medisch advies. Het onderzoek gaat over groepen mensen, niet over jou persoonlijk.',
    days: [
      {
        title: 'Kijk, zonder oordeel',
        why: 'Je kunt alleen veranderen wat je ziet. Vandaag gaat alleen over opmerken.',
        steps: [
          'Open het schermtijdoverzicht van je telefoon (Android: Instellingen → Digitaal welzijn; iPhone: Instellingen → Schermtijd).',
          'Schrijf drie getallen op: je gemiddelde per dag, je meest gebruikte app en hoe vaak je je telefoon ontgrendelt.',
          'Dat is alles. Nog niets veranderen.',
        ],
        fact: 'aer-2022-habit',
      },
      {
        title: 'Kies je eigen limiet',
        why: 'Een limiet die je zelf vooraf kiest, werkt beter dan een regel van een ander.',
        steps: [
          'Neem je meest gebruikte app van dag 1 en kies een dagelijkse hoeveelheid die haalbaar voelt, niet heldhaftig. Een kwart minder is een goed begin.',
          'Stel die in als app-timer (Digitaal welzijn of Schermtijd).',
          'Vertel één persoon je getal.',
        ],
        fact: 'aer-2022-own-limits',
      },
      {
        title: 'Zet er een pauze tussen',
        why: 'De meeste keren open je een app voordat je dat besloten hebt. Een kleine vertraging geeft je gedachte even de tijd.',
        steps: [
          'Verplaats je drie meest gebruikte apps van je startscherm naar een map op de laatste pagina.',
          'Adem vandaag één keer in voor je er een opent, en vraag: waarvoor heb ik hem nodig?',
          'Is het antwoord “eigenlijk niks”, sluit hem dan. Hoe dan ook: geen schuldgevoel.',
        ],
        fact: 'pnas-2023-pause-app',
      },
      {
        title: 'Geef je avond terug',
        why: 'Het laatste halfuur voor het slapen is waar nog één video veertig minuten wordt.',
        steps: [
          'Kies een tijd 30 minuten voordat je wilt slapen. Zet er een wekker op.',
          'Als hij gaat, leg je telefoon aan de lader buiten je slaapkamer, of in elk geval buiten handbereik.',
          'Gebruik een goedkope wekker, of houd de wekker van je telefoon maar leg hem buiten bereik.',
        ],
        fact: 'plos-2020-sleep-onset',
      },
      {
        title: 'Eén uur offline',
        why: 'Je hebt geen detoxweekend nodig om het verschil te voelen. Begin met één uur.',
        steps: [
          'Kies vandaag één uur en zet mobiele data en wifi uit (bellen blijft werken).',
          'Bedenk vooraf wat je in plaats daarvan doet: wandelen, koken, een boek, een vriend.',
          'Merk daarna op hoe het voelde. Schrijf één woord op.',
        ],
        fact: 'pnas-nexus-2025-wellbeing',
      },
      {
        title: 'Eerst zelf denken',
        why: 'AI is handig, maar als je elke eerste gedachte uitbesteedt, roest je eigen denken.',
        steps: [
          'Sta je op het punt ChatGPT of een andere AI iets te vragen? Zet eerst een timer van 2 minuten.',
          'Schrijf je eigen eerste idee of antwoord op, hoe ruw ook.',
          'Vraag het daarna aan de AI en vergelijk. Gebruik hem voor hints, niet voor het hele antwoord.',
        ],
        fact: 'pnas-2025-maths-drop',
      },
      {
        title: 'Ruil, schrap niet alleen',
        why: 'De tijd die je terugwint helpt pas als hij ergens heen gaat waar je om geeft.',
        steps: [
          'Plan deze week één ding met een ander, of buiten: een wandeling, een belletje, een spelletje, een kop koffie.',
          'Kijk opnieuw naar je schermtijd en vergelijk met dag 1.',
          'Kies de twee stappen van deze week die het meest hielpen, en houd ze.',
        ],
        fact: 'pnas-nexus-2025-people',
      },
    ],
  },
};
