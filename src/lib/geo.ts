import { feature } from 'topojson-client';
import countriesJson from '../data/countries.json';
import type { CountryRow, GeoFeature } from '../types';

export const COUNTRIES = countriesJson as CountryRow[];

const nameByIso = new Map(COUNTRIES.map((c) => [c.iso3, c.name]));
const numericToIso = new Map(COUNTRIES.map((c) => [c.numeric.padStart(3, '0'), c.iso3]));

const NAMED_BORDERS: Record<string, string> = {
  Kosovo: 'XKX',
  'N. Cyprus': 'CYP',
  Somaliland: 'SOM',
};

export function countryName(iso3: string): string {
  return nameByIso.get(iso3) ?? iso3;
}

let featurePromise: Promise<GeoFeature[]> | null = null;

/** Load present-day country outlines (Natural Earth 110m) once. */
export function loadCountryFeatures(): Promise<GeoFeature[]> {
  if (featurePromise) return featurePromise;
  featurePromise = fetch('/data/countries-110m.topo.json')
    .then((response) => {
      if (!response.ok) throw new Error(`Country outlines failed to load (${response.status})`);
      return response.json();
    })
    .then((topology) => {
      const collection = feature(topology, topology.objects.countries) as unknown as {
        features: GeoFeature[];
      };
      return collection.features.map((item) => {
        const rawId = item.id === undefined || item.id === null ? '' : String(item.id);
        const padded = rawId.padStart(3, '0');
        const name = item.properties?.name ?? '';
        const iso3 = numericToIso.get(padded) ?? NAMED_BORDERS[name];
        return { ...item, iso3 };
      });
    })
    .catch((error) => {
      featurePromise = null;
      throw error;
    });
  return featurePromise;
}
