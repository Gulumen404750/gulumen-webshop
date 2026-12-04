import type { Locale } from '@/i18n/locales'

/** Kitöltetlen cégadatok. A webshop máshol sem tárolja ezeket. */
export const PRIVACY_PLACEHOLDERS = {
  controllerName: '[ADATKEZELŐ NEVE]',
  address: '[Cím]',
  taxId: '[ADÓSZÁM]',
  phone: '[TELEFONSZÁM]',
  logRetention: '[NAPLÓ MEGŐRZÉSI IDEJE]',
} as const

export type PrivacyFacts = {
  controllerName: string
  address: string
  taxId: string
  email: string
  phone: string
}

export type PrivacySection = {
  id: string
  title: string
  paragraphs: string[]
}

export type PrivacyNotice = {
  title: string
  draft: string
  sections: PrivacySection[]
}

const NAIH = [
  'Nemzeti Adatvédelmi és Információszabadság Hatóság (NAIH)',
  '1055 Budapest, Falk Miksa utca 9–11.',
  'Levelezési cím: 1363 Budapest, Pf. 9.',
  'ugyfelszolgalat@naih.hu',
  '+36 (1) 391-1400',
  'https://www.naih.hu',
].join('\n')

function fill(text: string, facts: PrivacyFacts): string {
  return text
    .replaceAll('{controllerName}', facts.controllerName)
    .replaceAll('{address}', facts.address)
    .replaceAll('{taxId}', facts.taxId)
    .replaceAll('{email}', facts.email)
    .replaceAll('{phone}', facts.phone)
    .replaceAll('{logRetention}', PRIVACY_PLACEHOLDERS.logRetention)
}

function notice(
  title: string,
  draft: string,
  sections: PrivacySection[],
  facts: PrivacyFacts
): PrivacyNotice {
  return {
    title,
    draft,
    sections: sections.map((section) => ({
      ...section,
      paragraphs: section.paragraphs.map((paragraph) => fill(paragraph, facts)),
    })),
  }
}

function hungarian(facts: PrivacyFacts): PrivacyNotice {
  return notice(
    'Adatvédelmi tájékoztató',
    'Vázlat, jogi felülvizsgálat szükséges. A szögletes zárójelben lévő adatok nincsenek kitöltve. Ez a szöveg nem jogi tanácsadás.',
    [
      {
        id: 'controller',
        title: '1. Adatkezelő',
        paragraphs: [
          'A webshop a Gulumen márkanév alatt működik. Ezt a nevet a főoldal, a lábléc és az ÁSZF is használja. A működtető jogi személy neve, székhelye és adószáma nincs rögzítve a kódban, ezért itt helyőrző szerepel.',
          'Név: {controllerName}\nSzékhely: {address}\nAdószám: {taxId}\nE-mail: {email}\nTelefon: {phone}',
          'Az e-mail cím a Kapcsolat és az ÁSZF oldalon már közzétett elérhetőség. Az ÁSZF székhelymezője ugyanezt a kitöltetlen [Cím] helyőrzőt használja, ha nincs megadva cím.',
        ],
      },
      {
        id: 'categories',
        title: '2. Kezelt adatok',
        paragraphs: [
          'Fiók: e-mail cím, jelszó lenyomata, opcionális megszólítás és születési dátum. Google-fiókos belépésnél a Google által átadott azonosító és e-mail.',
          'Rendelés: név, telefonszám, szállítási és számlázási cím, a megrendelt termékek, szállítási megjegyzés.',
          'Fizetés: a fizetés azonosítója, összege és státusza. A bankkártya számát a webshop nem tárolja; azt a Stripe fizetési oldala kezeli.',
          'Kapcsolat: az űrlapon megadott név, e-mail, opcionális rendelésszám és üzenet. Az AI chatbe írt szöveg. Telefonhívás rögzítése vagy átirata csak akkor, ha ehhez a hívó hozzájárul.',
          'Technikai adat: IP-cím, böngésző típusa, a bejelentkezéshez használt munkamenet-süti, valamint a kosár tartalma a böngészőben.',
        ],
      },
      {
        id: 'purposes',
        title: '3. Célok',
        paragraphs: [
          'A rendelés felvétele, teljesítése és a hozzá tartozó ügyfélszolgálat. Fiók létrehozása és belépés. Számla és a rendelés nyilvántartása. A webshop biztonsága és a hibák javítása. Hozzájárulás esetén ajánlatot tartalmazó e-mail, illetve a telefonos ügyintézés rögzítése.',
        ],
      },
      {
        id: 'bases',
        title: '4. Jogalapok',
        paragraphs: [
          'Szerződés teljesítése (GDPR 6. cikk (1) b)): rendelés, szállítás, fiók, a rendeléshez szükséges ügyfélszolgálat.',
          'Jogi kötelezettség (GDPR 6. cikk (1) c)): a rendeléshez kapcsolódó számviteli nyilvántartás a vonatkozó jogszabályban előírt ideig.',
          'Hozzájárulás (GDPR 6. cikk (1) a)): ajánlatos e-mail, valamint a telefonhívás rögzítése vagy átirata. A hozzájárulás visszavonható.',
          'Jogos érdek (GDPR 6. cikk (1) f)): a szolgáltatás biztonsága, a visszaélések megelőzése és a hibák diagnosztizálása. Ez nem írja felül a hozzájáruláshoz kötött marketinget.',
        ],
      },
      {
        id: 'processors',
        title: '5. Adatfeldolgozók',
        paragraphs: [
          'Csak azok a szolgáltatók szerepelnek itt, amelyeket a webshop kódja ténylegesen használ.',
          'Stripe: bankkártyás és az oldalon kínált egyéb fizetés (PayPal, Apple Pay, Google Pay, Klarna) lebonyolítása. A kártyaadat a Stripe-nál keletkezik.',
          'Resend: rendelés-visszaigazolás és ügyfélszolgálati e-mail küldése.',
          'Google: Google-fiókos bejelentkezés. A reCAPTCHA az üzemeltetői belépésnél jelenik meg, ha a kulcs be van állítva.',
          'Railway: az alkalmazás és az adatbázis tárolása.',
          'Bunny CDN: a termékképek kiszolgálása. A kép letöltésekor a szolgáltató technikai naplót (például IP-címet) láthat.',
          'Sentry: hibajelentés. Technikai kérésadat kerülhet a jelentésbe; bankkártyaszámot a webshop nem küld ide.',
          'OpenAI: az AI chat és a hangos ügyfélszolgálat válasza. A beírt üzenet a válasz elkészítéséhez a modellhez kerül.',
          'Upstash: kéréskorlátozás. Ehhez IP-cím vagy kérésazonosító kerülhet a gyorsítótárba.',
        ],
      },
      {
        id: 'retention',
        title: '6. Megőrzés',
        paragraphs: [
          'A rendelés számviteli adatai a vonatkozó jogszabályban előírt ideig maradnak meg. A fiók a törlési kérés teljesítéséig. Az ajánlatos e-mail címlistája a hozzájárulás visszavonásáig.',
          'A chatüzenetet az ügyintézéshez szükséges ideig őrizzük. A telefonos rögzítés szabályát a Kapcsolat oldal „Telefonos adatkezelés” része írja le.',
          'A hibajelentések és technikai naplók megőrzési ideje nincs rögzítve a rendszerben: {logRetention}.',
        ],
      },
      {
        id: 'rights',
        title: '7. Érintetti jogok',
        paragraphs: [
          'Hozzáférést, helyesbítést, törlést, az adatkezelés korlátozását, adathordozhatóságot kérhetsz, és tiltakozhatsz a jogos érdeken alapuló kezelés ellen. A hozzájárulást bármikor visszavonhatod; a visszavonás a korábbi kezelés jogszerűségét nem érinti.',
          'A kérést a {email} címre küldd. A rendelés teljesítéséhez nélkülözhetetlen adatot a szerződés ideje alatt nem tudunk törölni.',
        ],
      },
      {
        id: 'complaint',
        title: '8. Panasz a felügyeleti hatóságnál',
        paragraphs: [
          'Panaszt a Nemzeti Adatvédelmi és Információszabadság Hatóságnál tehetsz:\n' + NAIH,
        ],
      },
    ],
    facts
  )
}

function english(facts: PrivacyFacts): PrivacyNotice {
  return notice(
    'Privacy notice',
    'Draft. A legal review is required. Values in square brackets are not filled in. This text is not legal advice.',
    [
      {
        id: 'controller',
        title: '1. Controller',
        paragraphs: [
          'The shop is presented under the Gulumen brand, the same name used on the homepage, footer and terms. The legal entity name, registered office and tax number are not stored in the code, so they appear as placeholders.',
          'Name: {controllerName}\nAddress: {address}\nTax number: {taxId}\nEmail: {email}\nPhone: {phone}',
          'The email is the address already published on the Contact and Terms pages. The Terms page uses the same unfilled [Cím] placeholder when no address is configured.',
        ],
      },
      {
        id: 'categories',
        title: '2. Data we process',
        paragraphs: [
          'Account: email, password hash, optional name and date of birth. With Google sign-in, the identifier and email Google provides.',
          'Order: name, phone, shipping and billing address, items, delivery note.',
          'Payment: payment id, amount and status. The shop does not store the card number; Stripe’s payment page handles it.',
          'Messages: contact form (name, email, optional order id, message), AI chat text, and a phone recording or transcript only with the caller’s consent.',
          'Technical data: IP address, browser type, the session cookie used to stay signed in, and the cart stored in the browser.',
        ],
      },
      {
        id: 'purposes',
        title: '3. Purposes',
        paragraphs: [
          'Taking and fulfilling orders, running the account, customer support, accounting records, security and fixing errors. Marketing email and call recording only with consent.',
        ],
      },
      {
        id: 'bases',
        title: '4. Legal bases',
        paragraphs: [
          'Contract (GDPR Art. 6(1)(b)): the order, delivery, account and related support.',
          'Legal obligation (GDPR Art. 6(1)(c)): accounting records for the statutory period.',
          'Consent (GDPR Art. 6(1)(a)): marketing email and call recording or transcription. Consent can be withdrawn.',
          'Legitimate interest (GDPR Art. 6(1)(f)): security, abuse prevention and error diagnosis. This does not replace consent for marketing.',
        ],
      },
      {
        id: 'processors',
        title: '5. Processors',
        paragraphs: [
          'Only providers the shop code actually uses are listed.',
          'Stripe: card and the other checkout methods offered on the site (PayPal, Apple Pay, Google Pay, Klarna). Card data is entered at Stripe.',
          'Resend: order confirmation and support email.',
          'Google: Google sign-in. reCAPTCHA is used on the operator login when a site key is configured.',
          'Railway: hosting of the application and database.',
          'Bunny CDN: product images. A request can leave a technical log such as an IP address.',
          'Sentry: error reports. A report may include technical request data. The shop does not send card numbers there.',
          'OpenAI: replies for the AI chat and the voice assistant. The message you send is passed to the model to produce the reply.',
          'Upstash: rate limiting. An IP address or request identifier may be stored briefly.',
        ],
      },
      {
        id: 'retention',
        title: '6. Retention',
        paragraphs: [
          'Accounting data for an order is kept for the statutory period. The account is kept until a deletion request is completed. Marketing addresses are kept until consent is withdrawn.',
          'Chat messages are kept as long as needed for support. Phone recording is described in the “Phone data processing” section on the Contact page.',
          'Error reports and technical logs have no retention period set in the system: {logRetention}.',
        ],
      },
      {
        id: 'rights',
        title: '7. Your rights',
        paragraphs: [
          'You can ask for access, rectification, erasure, restriction, portability, and you can object to processing based on legitimate interest. You can withdraw consent at any time; withdrawal does not affect processing that was lawful before.',
          'Send the request to {email}. Data required to perform the order cannot be erased while the contract is being fulfilled.',
        ],
      },
      {
        id: 'complaint',
        title: '8. Complaint to the authority',
        paragraphs: [
          'You can lodge a complaint with the Hungarian National Authority for Data Protection and Freedom of Information (NAIH):\n' + NAIH,
        ],
      },
    ],
    facts
  )
}

function german(facts: PrivacyFacts): PrivacyNotice {
  return notice(
    'Datenschutzerklärung',
    'Entwurf. Eine rechtliche Prüfung ist nötig. Angaben in eckigen Klammern sind nicht ausgefüllt. Dieser Text ist keine Rechtsberatung.',
    [
      {
        id: 'controller',
        title: '1. Verantwortlicher',
        paragraphs: [
          'Der Shop tritt unter der Marke Gulumen auf, derselbe Name wie auf Startseite, Fußzeile und AGB. Name der juristischen Person, Sitz und Steuernummer stehen nicht im Code und bleiben Platzhalter.',
          'Name: {controllerName}\nAnschrift: {address}\nSteuernummer: {taxId}\nE-Mail: {email}\nTelefon: {phone}',
          'Die E-Mail ist die bereits auf Kontakt und AGB veröffentlichte Adresse. Die AGB nutzen denselben leeren Platzhalter [Cím], wenn keine Anschrift gesetzt ist.',
        ],
      },
      {
        id: 'categories',
        title: '2. Verarbeitete Daten',
        paragraphs: [
          'Konto: E-Mail, Passwort-Hash, optionaler Name und Geburtsdatum. Bei Google-Anmeldung die von Google übergebene Kennung und E-Mail.',
          'Bestellung: Name, Telefon, Liefer- und Rechnungsadresse, Artikel, Lieferhinweis.',
          'Zahlung: Zahlungs-ID, Betrag und Status. Die Kartennummer speichert der Shop nicht; sie wird auf der Stripe-Seite erfasst.',
          'Nachrichten: Kontaktformular, Text im KI-Chat, Telefonaufzeichnung oder Transkript nur mit Einwilligung.',
          'Technische Daten: IP-Adresse, Browsertyp, Sitzungs-Cookie und der im Browser gespeicherte Warenkorb.',
        ],
      },
      {
        id: 'purposes',
        title: '3. Zwecke',
        paragraphs: [
          'Bestellung, Konto, Kundendienst, Buchhaltung, Sicherheit und Fehlerbehebung. Werbe-E-Mail und Gesprächsaufzeichnung nur mit Einwilligung.',
        ],
      },
      {
        id: 'bases',
        title: '4. Rechtsgrundlagen',
        paragraphs: [
          'Vertrag (Art. 6 Abs. 1 b DSGVO): Bestellung, Lieferung, Konto und zugehöriger Support.',
          'Rechtliche Pflicht (Art. 6 Abs. 1 c DSGVO): buchhalterische Aufbewahrung für die gesetzliche Frist.',
          'Einwilligung (Art. 6 Abs. 1 a DSGVO): Werbe-E-Mail sowie Aufzeichnung oder Transkript des Anrufs. Die Einwilligung ist widerrufbar.',
          'Berechtigtes Interesse (Art. 6 Abs. 1 f DSGVO): Sicherheit, Missbrauchsvermeidung und Fehlerdiagnose. Das ersetzt keine Einwilligung für Werbung.',
        ],
      },
      {
        id: 'processors',
        title: '5. Auftragsverarbeiter',
        paragraphs: [
          'Aufgeführt sind nur Dienste, die der Code des Shops tatsächlich verwendet.',
          'Stripe: Kartenzahlung und die weiteren an der Kasse angebotenen Wege (PayPal, Apple Pay, Google Pay, Klarna). Kartendaten entstehen bei Stripe.',
          'Resend: Bestellbestätigung und Support-E-Mail.',
          'Google: Anmeldung mit Google-Konto. reCAPTCHA erscheint beim Betreiber-Login, wenn ein Schlüssel gesetzt ist.',
          'Railway: Hosting der Anwendung und der Datenbank.',
          'Bunny CDN: Produktbilder. Ein Abruf kann ein technisches Protokoll (z. B. IP-Adresse) hinterlassen.',
          'Sentry: Fehlerberichte. Darin können technische Anfragedaten stehen. Kartennummern sendet der Shop nicht dorthin.',
          'OpenAI: Antworten des KI-Chats und des Sprachassistenten. Die eingegebene Nachricht geht zur Antwort an das Modell.',
          'Upstash: Ratenbegrenzung. Eine IP-Adresse oder eine Anfragekennung kann kurz gespeichert werden.',
        ],
      },
      {
        id: 'retention',
        title: '6. Speicherdauer',
        paragraphs: [
          'Buchhaltungsdaten einer Bestellung bleiben für die gesetzliche Frist. Das Konto bis zur Löschung. Werbeadressen bis zum Widerruf der Einwilligung.',
          'Chatnachrichten so lange, wie der Support sie braucht. Die Telefonaufzeichnung beschreibt der Abschnitt zur telefonischen Datenverarbeitung auf der Kontaktseite.',
          'Für Fehlerberichte und technische Protokolle ist keine Frist im System hinterlegt: {logRetention}.',
        ],
      },
      {
        id: 'rights',
        title: '7. Rechte',
        paragraphs: [
          'Du kannst Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit verlangen und der Verarbeitung auf Basis berechtigten Interesses widersprechen. Eine Einwilligung kannst du jederzeit widerrufen; der Widerruf berührt nicht die Rechtmäßigkeit der früheren Verarbeitung.',
          'Bitte an {email}. Daten, die zur Erfüllung der Bestellung nötig sind, können wir während der Vertragserfüllung nicht löschen.',
        ],
      },
      {
        id: 'complaint',
        title: '8. Beschwerde bei der Aufsichtsbehörde',
        paragraphs: [
          'Beschwerde bei der ungarischen Aufsichtsbehörde NAIH:\n' + NAIH,
        ],
      },
    ],
    facts
  )
}

function romanian(facts: PrivacyFacts): PrivacyNotice {
  return notice(
    'Informare privind confidențialitatea',
    'Ciornă. Este necesară o verificare juridică. Valorile din paranteze pătrate nu sunt completate. Textul nu este consultanță juridică.',
    [
      {
        id: 'controller',
        title: '1. Operator',
        paragraphs: [
          'Magazinul este prezentat sub marca Gulumen, același nume ca pe pagina principală, în subsol și în termeni. Denumirea persoanei juridice, sediul și codul fiscal nu sunt în cod, deci rămân marcaje.',
          'Nume: {controllerName}\nSediu: {address}\nCod fiscal: {taxId}\nE-mail: {email}\nTelefon: {phone}',
          'E-mailul este adresa deja publicată la Contact și în termeni. Pagina de termeni folosește același marcaj necompletat [Cím] când nu există adresă.',
        ],
      },
      {
        id: 'categories',
        title: '2. Date prelucrate',
        paragraphs: [
          'Cont: e-mail, hash de parolă, nume și dată de naștere opționale. La conectarea cu Google, identificatorul și e-mailul primite de la Google.',
          'Comandă: nume, telefon, adresă de livrare și facturare, produse, observații de livrare.',
          'Plată: identificatorul plății, suma și starea. Magazinul nu stochează numărul cardului; acesta este introdus la Stripe.',
          'Mesaje: formularul de contact, textul din chatul AI, înregistrarea sau transcrierea apelului doar cu consimțământ.',
          'Date tehnice: adresă IP, tipul browserului, cookie-ul de sesiune și coșul păstrat în browser.',
        ],
      },
      {
        id: 'purposes',
        title: '3. Scopuri',
        paragraphs: [
          'Preluarea și livrarea comenzii, contul, suportul, evidența contabilă, securitatea și remedierea erorilor. E-mailul de oferte și înregistrarea apelului doar cu consimțământ.',
        ],
      },
      {
        id: 'bases',
        title: '4. Temeiuri',
        paragraphs: [
          'Contract (art. 6 alin. (1) lit. b GDPR): comandă, livrare, cont și suportul legat de ele.',
          'Obligație legală (art. 6 alin. (1) lit. c GDPR): păstrarea evidenței contabile pe perioada prevăzută de lege.',
          'Consimțământ (art. 6 alin. (1) lit. a GDPR): e-mail de oferte și înregistrarea sau transcrierea apelului. Consimțământul poate fi retras.',
          'Interes legitim (art. 6 alin. (1) lit. f GDPR): securitate, prevenirea abuzurilor și diagnosticarea erorilor. Nu înlocuiește consimțământul pentru marketing.',
        ],
      },
      {
        id: 'processors',
        title: '5. Persoane împuternicite',
        paragraphs: [
          'Sunt enumerați doar furnizorii pe care codul magazinului îi folosește efectiv.',
          'Stripe: plata cu cardul și celelalte metode de la casă (PayPal, Apple Pay, Google Pay, Klarna). Datele cardului sunt introduse la Stripe.',
          'Resend: e-mail de confirmare a comenzii și de suport.',
          'Google: conectare cu cont Google. reCAPTCHA apare la autentificarea operatorului dacă este configurată o cheie.',
          'Railway: găzduirea aplicației și a bazei de date.',
          'Bunny CDN: imaginile produselor. O descărcare poate lăsa un jurnal tehnic, de exemplu adresa IP.',
          'Sentry: rapoarte de eroare. Pot include date tehnice ale cererii. Magazinul nu trimite numere de card.',
          'OpenAI: răspunsurile chatului AI și ale asistentului vocal. Mesajul introdus ajunge la model pentru răspuns.',
          'Upstash: limitarea cererilor. O adresă IP sau un identificator de cerere poate fi păstrat scurt timp.',
        ],
      },
      {
        id: 'retention',
        title: '6. Păstrare',
        paragraphs: [
          'Datele contabile ale comenzii rămân pe perioada legală. Contul până la ștergere. Adresele de marketing până la retragerea consimțământului.',
          'Mesajele de chat rămân cât este nevoie pentru suport. Înregistrarea telefonică este descrisă în secțiunea de prelucrare telefonică de pe pagina de contact.',
          'Rapoartele de eroare și jurnalele tehnice nu au o durată stabilită în sistem: {logRetention}.',
        ],
      },
      {
        id: 'rights',
        title: '7. Drepturi',
        paragraphs: [
          'Poți cere acces, rectificare, ștergere, restricționare, portabilitate și te poți opune prelucrării bazate pe interes legitim. Consimțământul poate fi retras oricând; retragerea nu afectează legalitatea prelucrării anterioare.',
          'Trimite cererea la {email}. Datele necesare executării comenzii nu pot fi șterse pe durata executării contractului.',
        ],
      },
      {
        id: 'complaint',
        title: '8. Plângere la autoritate',
        paragraphs: [
          'Poți depune plângere la autoritatea maghiară NAIH:\n' + NAIH,
        ],
      },
    ],
    facts
  )
}

const BY_LOCALE: Record<Locale, (facts: PrivacyFacts) => PrivacyNotice> = {
  hu: hungarian,
  en: english,
  de: german,
  ro: romanian,
}

export function privacyNotice(locale: Locale, facts: PrivacyFacts): PrivacyNotice {
  return (BY_LOCALE[locale] ?? english)(facts)
}
