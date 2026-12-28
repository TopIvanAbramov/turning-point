import type { CategoryId } from '../types';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  fullLabel: string;
  blurb: string;
  priority: number;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'war',
    label: 'War',
    fullLabel: 'War and conflict',
    blurb: 'Wars, invasions, major battles, atrocities and the treaties that ended them.',
    priority: 1,
  },
  {
    id: 'revolution',
    label: 'Revolution',
    fullLabel: 'Revolution and independence',
    blurb: 'Uprisings, independence, coups, constitutions and political ruptures.',
    priority: 2,
  },
  {
    id: 'disaster',
    label: 'Disaster',
    fullLabel: 'Disaster',
    blurb: 'Earthquakes, eruptions, floods, fires and industrial catastrophes.',
    priority: 3,
  },
  {
    id: 'epidemic',
    label: 'Epidemic',
    fullLabel: 'Epidemic and famine',
    blurb: 'Pandemics, epidemics and mass famines.',
    priority: 4,
  },
  {
    id: 'migration',
    label: 'Migration',
    fullLabel: 'Mass migration',
    blurb: 'Refugee crises, forced transfers, deportations and great migrations.',
    priority: 5,
  },
  {
    id: 'exploration',
    label: 'Exploration',
    fullLabel: 'Exploration and discovery',
    blurb: 'Voyages, geographic firsts, polar reaches and space milestones.',
    priority: 6,
  },
  {
    id: 'science',
    label: 'Science',
    fullLabel: 'Science and technology',
    blurb: 'Discoveries, inventions, medicine, computing and new technologies.',
    priority: 7,
  },
  {
    id: 'company',
    label: 'Companies',
    fullLabel: 'Companies and trade',
    blurb: 'Chartered companies, banks, industrial firms and the technology giants they became.',
    priority: 8,
  },
  {
    id: 'city',
    label: 'Cities',
    fullLabel: 'Cities and foundations',
    blurb: 'The founding, planning and reinvention of cities that shaped the modern world.',
    priority: 9,
  },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  CategoryMeta
>;

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

export function categoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORY_BY_ID[id];
}
