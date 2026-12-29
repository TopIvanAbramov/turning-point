import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'src/data');
const files = fs
  .readdirSync(dataDir)
  .filter((f) => /^events-\d{4}-\d{4}\.json$/.test(f))
  .sort();

const TEXT_FIELDS = ['title', 'summary', 'details', 'whyItMattered', 'place'];

// Hand-tuned replacements for em dashes and awkward phrasing.
const EXACT = {
  'royal-society-founded-1660': [
    [
      'Its journal, Philosophical Transactions, and its fellows—including Newton, Boyle, and Hooke—helped institutionalize experimentation and peer communication.',
      'Its journal, Philosophical Transactions, and its fellows, including Newton, Boyle and Hooke, helped institutionalize experimentation and peer communication.',
    ],
  ],
  'nanjing-massacre': [
    [
      'The massacre—known as the Rape of Nanking—became a global symbol of wartime atrocity and a source of enduring tension in East Asia.',
      'The massacre, known as the Rape of Nanking, became a global symbol of wartime atrocity and a source of enduring tension in East Asia.',
    ],
  ],
  'holocaust-begins': [
    [
      'six million Jews—two-thirds of Europe’s Jewish population—had been murdered',
      'six million Jews, two-thirds of Europe’s Jewish population, had been murdered',
    ],
    [
      "six million Jews—two-thirds of Europe's Jewish population—had been murdered",
      "six million Jews, two-thirds of Europe's Jewish population, had been murdered",
    ],
  ],
  'japanese-american-internment': [
    [
      'people of Japanese descent—two-thirds U.S. citizens—were eventually confined',
      'people of Japanese descent, two-thirds U.S. citizens, were eventually confined',
    ],
  ],
  'venezuela-exodus': [
    [
      'some 7.1 million Venezuelans—over 20% of the population—had left',
      'some 7.1 million Venezuelans, over 20% of the population, had left',
    ],
  ],
  'covid-19-pandemic': [
    [
      'officially reported by May 2023—likely far more—and the public health emergency ended',
      'officially reported by May 2023, likely far more, and the public health emergency ended',
    ],
  ],
  'nagorno-karabakh-exodus': [
    [
      '100,400 Armenians—99% of the remaining population—had fled',
      '100,400 Armenians, 99% of the remaining population, had fled',
    ],
  ],
  'artemis-2': [
    [
      'The crew—Wiseman, Glover, Koch and Hansen—splashed down',
      'The crew of Wiseman, Glover, Koch and Hansen splashed down',
    ],
  ],
  'alphago-defeats-lee-sedol': [
    ["Lee Sedol 4 to 1", "Lee Sedol 4-1"],
    ["Lee Sedol 4–1", "Lee Sedol 4-1"],
  ],
};

// Space missions are plotted at their Earth launch site; the text explains the destination.
const PLACE_FIXES = {
  'apollo-11-moon-landing': {
    place: 'Cape Canaveral, USA',
    lat: 28.5729,
    lng: -80.649,
    details:
      "After launching from Florida on 16 July 1969, Apollo 11 reached lunar orbit three days later; Eagle touched down at 20:17 UTC on 20 July. Armstrong stepped onto the surface hours later, followed by Aldrin, and the crew returned safely to Earth on 24 July, fulfilling Kennedy's 1961 pledge.",
  },
  'curiosity-mars-landing': {
    place: 'Cape Canaveral, USA',
    lat: 28.5729,
    lng: -80.649,
    details:
      "Launched from Florida in November 2011, the one-ton nuclear-powered rover survived 'seven minutes of terror' to land in Gale Crater, where it found ancient lakebeds and organic molecules. It has far outlived its planned two-year mission.",
  },
  'perseverance-mars-landing': {
    place: 'Cape Canaveral, USA',
    lat: 28.5729,
    lng: -80.649,
    details:
      "Launched in July 2020, the rover landed on 18 February 2021 in Jezero Crater, a dried river delta once submerged in water. It carried Ingenuity, which in April 2021 made the first powered flight on another planet, and has since sealed rock cores for a future Mars Sample Return.",
  },
  'chandrayaan-3-landing': {
    place: 'Sriharikota, India',
    lat: 13.7199,
    lng: 80.2304,
    details:
      "Launched from Sriharikota in July 2023, the Vikram lander touched down at 69°S on 23 August, days after Russia's Luna-25 crashed. Its Pragyan rover studied the regolith and confirmed sulfur, targeting water-ice-rich terrain near the lunar south pole.",
  },
};

const MONTHS =
  'January|February|March|April|May|June|July|August|September|October|November|December';

// Shorter, cleaner place names for map labels when several sites or a whole region were listed.
const PLACE_TEXT_FIXES = {
  'hong-kong-flu-pandemic': 'Hong Kong, worldwide',
  'biafran-war': 'Biafra, Nigeria',
  'arpanet-first-message': 'Los Angeles, USA',
  'recombinant-dna-created': 'San Francisco, USA',
  'aids-first-reported': 'Los Angeles, USA',
  'atomic-bombings-hiroshima-nagasaki': 'Hiroshima, Japan',
  'great-kanto-earthquake': 'Tokyo, Japan',
  'partition-of-india': 'New Delhi, India',
  'indonesia-independence-recognized': 'Jakarta, Indonesia',
  'indian-rebellion-1857': 'Meerut, India',
  'great-famine-1876': 'Madras, India',
  'stamp-act-1765': 'London, United Kingdom',
  'cuban-missile-crisis': 'Havana, Cuba',
  'gulf-war': 'Kuwait City, Kuwait',
  'green-revolution': 'Mexico, worldwide',
  'yom-kippur-war': 'Sinai, Egypt',
  'ethiopian-famine-refugees': 'Tigray, Ethiopia',
  'bangladesh-liberation-war': 'Dhaka, East Pakistan',
};

function cleanCopy(value) {
  return value
    // Day ranges before a month read best with a hyphen: 26-27 August.
    .replace(new RegExp(`(\\d{1,2})[–—](\\d{1,2})(?=\\s+(?:${MONTHS}))`, 'g'), '$1-$2')
    .replace(new RegExp(`((?:${MONTHS})\\s+\\d{1,2})[–—](\\d{1,2})`, 'g'), '$1-$2')
    // Ranges like 1965–66 keep a short hyphen form.
    .replace(/(\d{4})[–—](\d{2})\b/g, '$1-$2')
    // Full numeric ranges read as "to".
    .replace(/(\d[\d,]*(?:\.\d+)?)[–—](\d[\d,]*(?:\.\d+)?%?)/g, '$1 to $2')
    // Remaining en dashes join names (Iran–Iraq, Chad–Sudan).
    .replace(/–/g, '-')
    // Remaining em dashes become commas with tidy spacing.
    .replace(/\s*—\s*/g, ', ')
    // Tidy date and score ranges already converted to "to" on an earlier pass.
    .replace(new RegExp(`(\\d{1,2}) to (\\d{1,2})(?=\\s+(?:${MONTHS}))`, 'g'), '$1-$2')
    .replace(new RegExp(`((?:${MONTHS})\\s+\\d{1,2}) to (\\d{1,2})`, 'g'), '$1-$2')
    // Tidy double punctuation or spaces introduced by the swaps.
    .replace(/,\s*,/g, ',')
    .replace(/,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

let changed = 0;
for (const file of files) {
  const full = path.join(dataDir, file);
  const rows = JSON.parse(fs.readFileSync(full, 'utf8'));
  let fileChanged = false;

  for (const row of rows) {
    if (EXACT[row.id]) {
      for (const [from, to] of EXACT[row.id]) {
        for (const field of ['details', 'whyItMattered', 'summary']) {
          if (typeof row[field] === 'string' && row[field].includes(from)) {
            row[field] = row[field].replaceAll(from, to);
            fileChanged = true;
          }
        }
      }
    }
    if (PLACE_TEXT_FIXES[row.id] && row.place !== PLACE_TEXT_FIXES[row.id]) {
      row.place = PLACE_TEXT_FIXES[row.id];
      fileChanged = true;
    }
    if (PLACE_FIXES[row.id]) {
      const fix = PLACE_FIXES[row.id];
      for (const [key, value] of Object.entries(fix)) {
        if (row[key] !== value) {
          row[key] = value;
          fileChanged = true;
        }
      }
    }
    for (const field of TEXT_FIELDS) {
      if (typeof row[field] !== 'string') continue;
      const cleaned = cleanCopy(row[field]);
      if (cleaned !== row[field]) {
        row[field] = cleaned;
        fileChanged = true;
      }
    }
    if (Array.isArray(row.people)) {
      const people = row.people.map((name) => (typeof name === 'string' ? cleanCopy(name) : name));
      if (JSON.stringify(people) !== JSON.stringify(row.people)) {
        row.people = people;
        fileChanged = true;
      }
    }
    if (Array.isArray(row.facts)) {
      const facts = row.facts.map((fact) => (typeof fact === 'string' ? cleanCopy(fact) : fact));
      if (JSON.stringify(facts) !== JSON.stringify(row.facts)) {
        row.facts = facts;
        fileChanged = true;
      }
    }
  }

  if (fileChanged) {
    fs.writeFileSync(full, JSON.stringify(rows, null, 2) + '\n');
    changed += 1;
    console.log(`cleaned ${file} (${rows.length} events)`);
  }
}
console.log(changed ? `Done, ${changed} file(s) updated.` : 'Nothing to change.');
