// The demo conference: Northsea DevDays 2027, two days, four rooms.
// Every person and company is made up; emails use example.com.
// setup/demo/load.mjs writes this into the Norbix project (npm run seed / npm run reset).

export const DAYS = ['2027-03-18', '2027-03-19'];

export const ROOMS = [
  // map_* = where the room is on public/venue-map.svg, in percent
  {
    key: 'harbour',
    name: 'Harbour Hall',
    floor: 'Ground floor',
    capacity: 400,
    map_x: 4,
    map_y: 8.06,
    map_w: 44,
    map_h: 48.06,
    note: 'The main hall: keynotes and the big talks. Step-free, hearing loop.',
  },
  {
    key: 'dock',
    name: 'Dock Room',
    floor: 'Ground floor',
    capacity: 120,
    map_x: 52,
    map_y: 8.06,
    map_w: 22,
    map_h: 30,
    note: 'Past the corridor, first door on the left.',
  },
  {
    key: 'lighthouse',
    name: 'Lighthouse Room',
    floor: 'Ground floor',
    capacity: 90,
    map_x: 76,
    map_y: 8.06,
    map_w: 20,
    map_h: 30,
    note: 'End of the corridor, river view.',
  },
  {
    key: 'pier',
    name: 'Pier Lab',
    floor: 'Ground floor',
    capacity: 60,
    map_x: 52,
    map_y: 61.94,
    map_w: 22,
    map_h: 28.06,
    note: 'Hands-on workshops: bring a laptop. Power at every seat.',
  },
];

const ROWS = [
  ['10:30', '11:15'],
  ['11:30', '12:15'],
  ['13:30', '14:15'],
  ['14:30', '15:15'],
];

/** Every slot: a keynote each morning, four rows × four rooms, a closing keynote on day 2. */
export function slots() {
  const out = [];
  for (const day of DAYS) {
    out.push({
      key: `${day}-0930-harbour`,
      day,
      starts: '09:30',
      ends: '10:15',
      room: 'harbour',
    });
    for (const [starts, ends] of ROWS) {
      for (const room of ROOMS) {
        out.push({
          key: `${day}-${starts.replace(':', '')}-${room.key}`,
          day,
          starts,
          ends,
          room: room.key,
        });
      }
    }
  }
  out.push({
    key: `${DAYS[1]}-1545-harbour`,
    day: DAYS[1],
    starts: '15:45',
    ends: '16:30',
    room: 'harbour',
  });
  return out;
}

// [key, name, company, country, bio]
export const SPEAKERS = [
  [
    'priya',
    'Priya Raman',
    'Kestrel Payments',
    'United Kingdom',
    'Staff engineer working on payment APIs that never sleep.',
  ],
  [
    'daan',
    'Daan de Vries',
    'Polder Labs',
    'Netherlands',
    'Builds offline-first mobile apps for field workers.',
  ],
  [
    'marcus',
    'Marcus Bell',
    'Brightline Health',
    'United States',
    'Leads a platform team of nine; writes about boring technology.',
  ],
  [
    'sophie',
    'Sophie van Dijk',
    'Grachten Cloud',
    'Netherlands',
    'SRE, chaos day organiser, owner of too many dashboards.',
  ],
  [
    'james',
    'James Whitaker',
    'Fernhill Software',
    'United Kingdom',
    'Has migrated three monoliths and lived to tell the tale.',
  ],
  [
    'aisha',
    'Aisha Mensah',
    'Lumen Analytics',
    'United Kingdom',
    'Data engineer; loves a well-named column.',
  ],
  [
    'tom',
    'Tom Hendriks',
    'Zuidas Digital',
    'Netherlands',
    'Front-end architect, accessibility nerd.',
  ],
  [
    'rachel',
    'Rachel Kim',
    'Northwind Robotics',
    'United States',
    'Machine-learning engineer shipping models to small devices.',
  ],
  [
    'oliver',
    'Oliver Grant',
    'Tidewater Labs',
    'United Kingdom',
    'Security engineer who prefers fixing to finding.',
  ],
  [
    'lotte',
    'Lotte Jansen',
    'Waddenzee Systems',
    'Netherlands',
    'Product engineer and conference regular.',
  ],
  [
    'david',
    'David Okafor',
    'Copperleaf Bank',
    'United Kingdom',
    'Engineering manager; runs the bank’s internal developer platform.',
  ],
  [
    'emma',
    'Emma Visser',
    'Dijkstra & Co',
    'Netherlands',
    'Consultant on event-driven systems.',
  ],
  [
    'nathan',
    'Nathan Brooks',
    'Summit Freight',
    'United States',
    'Backend lead; maps, routes and a lot of queues.',
  ],
  [
    'hannah',
    'Hannah Lewis',
    'Oakmoor Studio',
    'United Kingdom',
    'Design engineer between Figma and the browser.',
  ],
  [
    'jeroen',
    'Jeroen Smit',
    'Maasvlakte IT',
    'Netherlands',
    'Runs Kubernetes for a port that never closes.',
  ],
  [
    'grace',
    'Grace Turner',
    'Pinecrest Software',
    'United States',
    'Developer advocate and live-coding enthusiast.',
  ],
  [
    'fatima',
    'Fatima El Amrani',
    'Rotterdam Mobility',
    'Netherlands',
    'Data scientist on public transport timetables.',
  ],
  [
    'ben',
    'Ben Carter',
    'Lakeside Games',
    'United Kingdom',
    'Game-server engineer; latency is personal.',
  ],
  [
    'ines',
    'Ines Bakker',
    'Tulip Commerce',
    'Netherlands',
    'Checkout team lead, conversion detective.',
  ],
  [
    'michael',
    'Michael Reyes',
    'Golden Gate Data',
    'United States',
    'Database internals and query planners.',
  ],
  [
    'chloe',
    'Chloe Adams',
    'Thistle Health',
    'United Kingdom',
    'Mobile engineer on apps for nurses.',
  ],
  [
    'pieter',
    'Pieter Mulder',
    'Delta Energy',
    'Netherlands',
    'Builds software for wind farms.',
  ],
  [
    'laura',
    'Laura Chen',
    'Cascade Cloud',
    'United States',
    'Cloud cost engineer; has opinions on egress.',
  ],
  [
    'samuel',
    'Samuel Price',
    'Riverbank Media',
    'United Kingdom',
    'Streaming video at scale.',
  ],
  [
    'noa',
    'Noa Peters',
    'Hanze Software',
    'Netherlands',
    'Tech lead, mentor, pair-programming advocate.',
  ],
  [
    'kevin',
    'Kevin O’Neill',
    'Harbourside Insurance',
    'United Kingdom',
    'Legacy modernisation, one COBOL file at a time.',
  ],
  [
    'maya',
    'Maya Patel',
    'Redwood AI',
    'United States',
    'Builds evaluation tools for language models.',
  ],
  [
    'ruben',
    'Ruben Koster',
    'Noordzee Data',
    'Netherlands',
    'Analytics engineer, dbt and coffee.',
  ],
  [
    'ella',
    'Ella Morgan',
    'Stonegate Labs',
    'United Kingdom',
    'Researcher on developer experience.',
  ],
  [
    'andre',
    'André Willems',
    'Lowlands Security',
    'Netherlands',
    'Pen tester turned platform engineer.',
  ],
  [
    'julia',
    'Julia Hartmann',
    'Kestrel Payments',
    'United Kingdom',
    'Product manager who still reads the code.',
  ],
  [
    'chris',
    'Chris Donovan',
    'Blue Ridge Software',
    'United States',
    'Testing in production, carefully.',
  ],
  [
    'sanne',
    'Sanne Vermeer',
    'Utrecht Health Tech',
    'Netherlands',
    'Privacy engineer.',
  ],
  [
    'tyler',
    'Tyler Washington',
    'Bayview Logistics',
    'United States',
    'Event sourcing in the real world.',
  ],
  [
    'amelia',
    'Amelia Hughes',
    'Cotswold Digital',
    'United Kingdom',
    'Runs a small agency and its tiny platform.',
  ],
  [
    'wouter',
    'Wouter de Graaf',
    'Amstel Fintech',
    'Netherlands',
    'Rust, WebAssembly and other fast things.',
  ],
  [
    'olivia',
    'Olivia Scott',
    'Highland Data',
    'United Kingdom',
    'Data platform lead.',
  ],
  [
    'ethan',
    'Ethan Rivera',
    'Mesa Robotics',
    'United States',
    'Embedded Linux and over-the-air updates.',
  ],
  [
    'lisa',
    'Lisa van den Berg',
    'Kinderdijk Apps',
    'Netherlands',
    'Invited: no proposal yet.',
  ],
  [
    'george',
    'George Patterson',
    'Bramble Software',
    'United Kingdom',
    'Invited: no proposal yet.',
  ],
];

const T = (speaker, title, track, level, abstract) => ({
  speaker,
  title,
  track,
  level,
  abstract,
});

/** Accepted talks with their slot keys ("" = accepted, not placed yet). */
export const ACCEPTED = [
  [
    T(
      'sophie',
      'Keynote: The pager is not a strategy',
      'Cloud & infrastructure',
      'Beginner',
      'What five years of on-call taught a team about calm systems, kind rotas and fewer alerts.',
    ),
    '2027-03-18-0930-harbour',
  ],
  [
    T(
      'priya',
      'Payments that never double-charge',
      'Web',
      'Intermediate',
      'Idempotency keys, retries and the one race condition that cost us a weekend. A walk through a real incident and the API design that came out of it.',
    ),
    '2027-03-18-1030-harbour',
  ],
  [
    T(
      'james',
      'Strangling a monolith, gently',
      'Teams & craft',
      'Intermediate',
      'Three migrations, two rollbacks and the checklist we now use before cutting any service out.',
    ),
    '2027-03-18-1030-dock',
  ],
  [
    T(
      'aisha',
      'Naming things in data pipelines',
      'Data',
      'Beginner',
      'Column names, table names and why the analyst should be able to guess them.',
    ),
    '2027-03-18-1030-lighthouse',
  ],
  [
    T(
      'tom',
      'Accessible forms, for real',
      'Web',
      'Beginner',
      'Hands-on: take a broken sign-up form and make it work with a keyboard and a screen reader.',
    ),
    '2027-03-18-1030-pier',
  ],
  [
    T(
      'rachel',
      'Tiny models on tiny devices',
      'AI in practice',
      'Advanced',
      'Quantising and shipping a vision model to a microcontroller without losing the plot.',
    ),
    '2027-03-18-1130-harbour',
  ],
  [
    T(
      'oliver',
      'Secrets in your CI, and how to get them out',
      'Cloud & infrastructure',
      'Intermediate',
      'Short-lived credentials, OIDC and the leak we found in our own pipelines.',
    ),
    '2027-03-18-1130-dock',
  ],
  [
    T(
      'lotte',
      'The product engineer’s toolbox',
      'Teams & craft',
      'Beginner',
      'How to talk to customers, read analytics and still ship code.',
    ),
    '2027-03-18-1130-lighthouse',
  ],
  [
    T(
      'david',
      'Building a platform team people want to use',
      'Teams & craft',
      'Intermediate',
      'Golden paths, internal docs and measuring adoption honestly.',
    ),
    '2027-03-18-1330-harbour',
  ],
  [
    T(
      'emma',
      'Events, not tables',
      'Data',
      'Advanced',
      'Designing event-driven systems your future self can debug.',
    ),
    '2027-03-18-1330-dock',
  ],
  [
    T(
      'nathan',
      'Queues all the way down',
      'Cloud & infrastructure',
      'Intermediate',
      'Back-pressure, poison messages and the dead-letter queue nobody reads.',
    ),
    '2027-03-18-1330-lighthouse',
  ],
  [
    T(
      'hannah',
      'From Figma to production CSS',
      'Web',
      'Beginner',
      'Workshop: design tokens that survive the hand-off.',
    ),
    '2027-03-18-1330-pier',
  ],
  [
    T(
      'jeroen',
      'Kubernetes for a port that never closes',
      'Cloud & infrastructure',
      'Advanced',
      'Running clusters for 24/7 container logistics, upgrades included.',
    ),
    '2027-03-18-1430-harbour',
  ],
  [
    T(
      'grace',
      'Live-coding a realtime app in 40 minutes',
      'Web',
      'Intermediate',
      'WebSockets, optimistic updates and a demo that might just work.',
    ),
    '2027-03-18-1430-dock',
  ],
  [
    T(
      'fatima',
      'Predicting late trams',
      'AI in practice',
      'Intermediate',
      'A forecasting model for public transport and what the drivers taught us.',
    ),
    '2027-03-18-1430-lighthouse',
  ],
  [
    T(
      'ben',
      'Every millisecond counts',
      'Mobile',
      'Advanced',
      'Netcode for mobile games on bad networks.',
    ),
    '2027-03-18-1430-pier',
  ],
  [
    T(
      'ines',
      'The checkout is the product',
      'Web',
      'Beginner',
      'Small UX fixes that moved conversion more than any redesign.',
    ),
    '2027-03-19-0930-harbour',
  ],
  [
    T(
      'michael',
      'How your database really plans a query',
      'Data',
      'Advanced',
      'Reading EXPLAIN without fear.',
    ),
    '2027-03-19-1030-harbour',
  ],
  [
    T(
      'chloe',
      'Apps for people in a hurry',
      'Mobile',
      'Beginner',
      'Designing for nurses on a twelve-hour shift.',
    ),
    '2027-03-19-1030-dock',
  ],
  [
    T(
      'pieter',
      'Software for wind farms',
      'Cloud & infrastructure',
      'Intermediate',
      'Telemetry from 300 turbines and a very patient network.',
    ),
    '2027-03-19-1030-lighthouse',
  ],
  [
    T(
      'laura',
      'Your cloud bill is a design document',
      'Cloud & infrastructure',
      'Intermediate',
      'Reading costs as architecture feedback.',
    ),
    '2027-03-19-1130-harbour',
  ],
  [
    T(
      'samuel',
      'Streaming video without buffering',
      'Web',
      'Advanced',
      'Adaptive bitrate, CDNs and the last mile.',
    ),
    '2027-03-19-1130-dock',
  ],
  [
    T(
      'noa',
      'Pairing across time zones',
      'Teams & craft',
      'Beginner',
      'Remote pairing that does not drain people.',
    ),
    '2027-03-19-1130-lighthouse',
  ],
  [
    T(
      'maya',
      'Evaluating language models without vibes',
      'AI in practice',
      'Intermediate',
      'Test sets, graders and the metrics that matter for your product.',
    ),
    '2027-03-19-1330-harbour',
  ],
  [
    T(
      'ruben',
      'dbt at 200 models',
      'Data',
      'Intermediate',
      'Keeping an analytics project tidy as it grows.',
    ),
    '2027-03-19-1330-dock',
  ],
  [
    T(
      'ella',
      'Measuring developer experience',
      'Teams & craft',
      'Beginner',
      'Surveys, signals and what not to measure.',
    ),
    '2027-03-19-1330-lighthouse',
  ],
  [
    T(
      'wouter',
      'Rust in the browser, honestly',
      'Web',
      'Advanced',
      'Workshop: when WebAssembly pays off and when it does not.',
    ),
    '2027-03-19-1330-pier',
  ],
  [
    T(
      'tyler',
      'Event sourcing in a real warehouse',
      'Data',
      'Advanced',
      'Two years of an event-sourced system and the rebuilds we needed.',
    ),
    '2027-03-19-1430-harbour',
  ],
  [
    T(
      'olivia',
      'A data platform for twelve people',
      'Data',
      'Intermediate',
      'Choosing less, on purpose.',
    ),
    '2027-03-19-1430-dock',
  ],
  [
    T(
      'ethan',
      'Over-the-air updates that do not brick',
      'Mobile',
      'Advanced',
      'A/B partitions, signed images and rollbacks in the field.',
    ),
    '2027-03-19-1430-lighthouse',
  ],
  [
    T(
      'kevin',
      'Closing keynote: Legacy is a compliment',
      'Teams & craft',
      'Beginner',
      'The code that pays your salary deserves respect, and a plan.',
    ),
    '2027-03-19-1545-harbour',
  ],
  [
    T(
      'chris',
      'Testing in production, carefully',
      'Cloud & infrastructure',
      'Intermediate',
      'Feature flags, canaries and the art of the safe experiment.',
    ),
    '',
  ],
];

/** Proposals still in review: they start the workflow "Proposal review", which waits for Noor. */
export const IN_REVIEW = [
  T(
    'marcus',
    'Boring technology, exciting results',
    'Teams & craft',
    'Intermediate',
    'Why our platform team picked Postgres and cron for everything, and what we would do again.',
  ),
  T(
    'sanne',
    'Privacy by default in mobile analytics',
    'Mobile',
    'Intermediate',
    'Collecting less data and learning more.',
  ),
  T(
    'amelia',
    'A platform for a ten-person agency',
    'Cloud & infrastructure',
    'Beginner',
    'One repo, one pipeline, one happy team.',
  ),
];

export const DECLINED = [
  T(
    'andre',
    'Hacking your own CI for fun',
    'Cloud & infrastructure',
    'Advanced',
    'A live attack on a deliberately weak pipeline.',
  ),
  T(
    'julia',
    'Roadmaps engineers trust',
    'Teams & craft',
    'Beginner',
    'Writing a roadmap with the people who build it.',
  ),
];

const FIRST = [
  'Liam',
  'Olivia',
  'Noah',
  'Amelia',
  'Lucas',
  'Isla',
  'Mason',
  'Ava',
  'Finn',
  'Mila',
  'Sem',
  'Julia',
  'Levi',
  'Zoë',
  'Owen',
  'Harper',
  'Jack',
  'Evie',
  'Bram',
  'Tess',
  'Ethan',
  'Sophie',
  'Ryan',
  'Fleur',
  'Leo',
  'Grace',
  'Max',
  'Lily',
  'Thijs',
  'Nina',
  'Adam',
  'Ruby',
  'Jesse',
  'Maud',
  'Henry',
  'Chloe',
  'Daniel',
  'Iris',
  'Sam',
  'Lotte',
  'Oscar',
  'Freya',
  'Milan',
  'Elin',
  'Theo',
  'Rosa',
  'Kai',
];
const LAST = [
  'Walker',
  'de Boer',
  'Johnson',
  'Bos',
  'Wright',
  'Meijer',
  'Davis',
  'Smit',
  'Taylor',
  'Kok',
  'Evans',
  'Visser',
  'Murphy',
  'Dekker',
  'Brown',
  'van Leeuwen',
  'Wilson',
  'Prins',
  'Clark',
  'Vos',
  'Hall',
  'Hoekstra',
  'Young',
  'Post',
  'King',
  'Kuiper',
  'Scott',
  'Willemsen',
  'Green',
  'Brouwer',
  'Baker',
  'Schouten',
  'Hill',
  'Jacobs',
  'Moore',
  'van Dam',
  'Martin',
  'Verhoeven',
  'Lee',
  'Peters',
  'White',
  'Maas',
  'Harris',
  'Huisman',
  'Lewis',
  'Koning',
  'Cooper',
];
const COMPANIES = [
  'Kestrel Payments',
  'Polder Labs',
  'Fernhill Software',
  'Grachten Cloud',
  'Brightline Health',
  'Lumen Analytics',
  'Summit Freight',
  'Tulip Commerce',
  'Copperleaf Bank',
  'Zuidas Digital',
  'Cascade Cloud',
  'Maasvlakte IT',
  'freelance',
];

/** 47 attendees with a paid ticket (plus Emily, the demo attendee, who buys hers live). */
export function attendees() {
  return FIRST.map((first, i) => {
    const last = LAST[i % LAST.length];
    const email =
      `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + '@example.com';
    return {
      name: `${first} ${last}`,
      email,
      company: COMPANIES[i % COMPANIES.length],
      seed: i,
    };
  });
}

export const TICKET = {
  kind: 'Two-day pass',
  price: { value: 249, currency: 'EUR' },
};
