// The server's messages in Lithuanian. The English message is the key; a few
// carry a number or a name, matched by a pattern. Anything not listed stays
// in English.

const LT: Record<string, string> = {
  'Not found.': 'Nerasta.',
  'This post does not exist.': 'Tokio įrašo nėra.',
  'This build does not exist.': 'Tokio projekto nėra.',
  'This file does not exist.': 'Tokio failo nėra.',
  'Only paid orders are shipped.': 'Siunčiami tik apmokėti užsakymai.',
  'Order not found.': 'Užsakymas nerastas.',
  'Please accept the terms of sale.': 'Patvirtinkite pirkimo sąlygas.',
  'Please accept the terms.': 'Patvirtinkite sąlygas.',
  'Please check the phone number.': 'Patikrinkite telefono numerį.',
  'Please enter a valid email address.': 'Įveskite teisingą el. pašto adresą.',
  'Please enter your password.': 'Įveskite slaptažodį.',
  'Please sign in first.': 'Pirmiausia prisijunkite.',
  'Requests from other sites are not allowed.':
    'Užklausos iš kitų svetainių neleidžiamos.',
  'Restock 1 to 500 units.': 'Papildyti galima nuo 1 iki 500 vnt.',
  'That request could not be read.': 'Užklausos nepavyko perskaityti.',
  'That request is too large.': 'Užklausa per didelė.',
  'The Warehouse page is for shop staff.':
    'Sandėlio puslapis skirtas parduotuvės darbuotojams.',
  'The monthly box is not on sale.':
    'Mėnesio rinkinys šiuo metu neparduodamas.',
  'The stock just changed. Please try again.':
    'Likučiai ką tik pasikeitė. Bandykite dar kartą.',
  'This cart has expired.': 'Šio krepšelio galiojimas baigėsi.',
  'This code has expired or is not for this cart.':
    'Kodas nebegalioja arba skirtas kitam krepšeliui.',
  'This link is not valid.': 'Ši nuoroda negalioja.',
  'Too many tries. Please wait a minute.':
    'Per daug bandymų. Palaukite minutę.',
  'Unknown status.': 'Nežinoma būsena.',
  'Use a password of at least 12 characters.':
    'Slaptažodį sudarykite iš bent 12 simbolių.',
  'We could not find that order.': 'Tokio užsakymo neradome.',
  'Wrong email or password.': 'Neteisingas el. paštas arba slaptažodis.',
  'You already have an active monthly box.':
    'Jūs jau turite aktyvų mėnesio rinkinį.',
  'Check the street address, city and postcode.':
    'Patikrinkite gatvės adresą, miestą ir pašto kodą.',
  'Choose DPD or Omniva.': 'Pasirinkite DPD arba Omniva.',
  'Choose a delivery method.': 'Pasirinkite pristatymo būdą.',
  'One of the bundles is no longer sold.':
    'Vienas iš rinkinių nebeparduodamas.',
  'One of the items is no longer sold.': 'Viena iš prekių nebeparduodama.',
  'Please fill in your details.': 'Užpildykite savo duomenis.',
  'Please fill in your name, email and phone.':
    'Įveskite vardą, el. paštą ir telefoną.',
  'Please reload the page and try again.':
    'Perkraukite puslapį ir bandykite dar kartą.',
  'This cart cannot be read.': 'Krepšelio nepavyko perskaityti.',
  'This code does not work for this cart.':
    'Šis kodas netinka šiam krepšeliui.',
  'This discount code is not valid.': 'Šis nuolaidos kodas negalioja.',
  'We ship by courier to the listed EU countries.':
    'Kurjeriu siunčiame į sąraše nurodytas ES šalis.',
  'Your cart is empty.': 'Jūsų krepšelis tuščias.',
  'No payment provider is connected (PAYMENT_INTEGRATION_ID).':
    'Mokėjimų paslaugos teikėjas neprijungtas (PAYMENT_INTEGRATION_ID).',
  'The payment could not be prepared. Please try again.':
    'Nepavyko paruošti mokėjimo. Bandykite dar kartą.',
  'The payment could not be recorded. Please try again.':
    'Nepavyko užregistruoti mokėjimo. Bandykite dar kartą.',
  'The payment page could not be opened. Please try again.':
    'Nepavyko atidaryti mokėjimo puslapio. Bandykite dar kartą.',
  'There is already an account with this email. Sign in instead.':
    'Paskyra su šiuo el. paštu jau yra. Prisijunkite.',
  'This code works for the cart from your reminder email only.':
    'Kodas galioja tik krepšeliui iš priminimo laiško.',
  'This order has expired: it was not paid in time and its parts went back on the shelf. Please order again.':
    'Šio užsakymo galiojimas baigėsi: jis nebuvo laiku apmokėtas, prekės grąžintos į lentyną. Užsisakykite iš naujo.',
  'This order can no longer be paid. Its items went back on the shelf.':
    'Šio užsakymo apmokėti nebegalima: prekės grąžintos į lentyną.',
  'The shop could not reach its backend. Please try again.':
    'Parduotuvė šiuo metu nepasiekia savo sistemos. Bandykite dar kartą.',
  'Not allowed.': 'Neleidžiama.',
};

const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [
    /^Only (\d+) × (.+) left\. Please lower the quantity\.$/,
    (m) => `Liko tik ${m[1]} × ${m[2]}. Sumažinkite kiekį.`,
  ],
  [/^(.+) has just sold out\.$/, (m) => `${m[1]} ką tik išparduota.`],
  [/^(.+) is out of stock\.$/, (m) => `${m[1]} šiuo metu neturime.`],
  [/^(.+) is not stocked any more\.$/, (m) => `${m[1]} nebeprekiaujame.`],
  [
    /^Choose a (DPD|Omniva) parcel locker\.$/,
    (m) => `Pasirinkite ${m[1]} paštomatą.`,
  ],
  [
    /^Quantities go from 1 to (\d+)\.$/,
    (m) => `Kiekis gali būti nuo 1 iki ${m[1]}.`,
  ],
];

export function localize(message: string, lang: string): string {
  if (lang !== 'lt') return message;
  if (LT[message]) return LT[message];
  for (const [re, make] of PATTERNS) {
    const m = message.match(re);
    if (m) return make(m);
  }
  return message;
}
