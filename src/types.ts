export type CategoryId =
  | 'war'
  | 'revolution'
  | 'science'
  | 'exploration'
  | 'epidemic'
  | 'disaster'
  | 'migration'
  | 'company'
  | 'city';

export interface EventFlow {
  from: [number, number];
  to: [number, number];
  label?: string;
}

export interface EventImpact {
  deaths?: string | null;
  affected?: string | null;
  displaced?: string | null;
  result?: string | null;
  note?: string | null;
  flows?: EventFlow[] | null;
}

export interface HistoricalEvent {
  id: string;
  title: string;
  category: CategoryId;
  year: number;
  month?: number;
  day?: number;
  endYear?: number;
  place: string;
  lat: number;
  lng: number;
  iso3: string[];
  importance: 1 | 2 | 3;
  summary: string;
  details: string;
  whyItMattered: string;
  people: string[];
  facts?: string[];
  source: string;
  impact?: EventImpact;
}

export interface CountryRow {
  iso3: string;
  numeric: string;
  name: string;
  lat: number;
  lng: number;
}

export interface GeoFeature {
  type: 'Feature';
  id?: string | number;
  properties: { name?: string };
  geometry: unknown;
  iso3?: string;
}

export interface MarkerGroup {
  key: string;
  lat: number;
  lng: number;
  events: HistoricalEvent[];
  top: HistoricalEvent;
  count: number;
  importance: 1 | 2 | 3;
  color: string;
  selected: boolean;
}
