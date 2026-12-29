import type { EventFlow, HistoricalEvent } from '../types';

export type ImpactMetricKey = 'deaths' | 'affected' | 'displaced';

export interface ImpactMetric {
  key: ImpactMetricKey;
  label: string;
  value: string;
}

const METRIC_META: { key: ImpactMetricKey; label: string }[] = [
  { key: 'deaths', label: 'Deaths' },
  { key: 'affected', label: 'Affected' },
  { key: 'displaced', label: 'Displaced' },
];

function present(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'none') return null;
  return trimmed;
}

/** Human-toll metrics for an event, in the order deaths, affected, displaced. */
export function impactMetrics(event: HistoricalEvent): ImpactMetric[] {
  const impact = event.impact;
  if (!impact) return [];
  const metrics: ImpactMetric[] = [];
  for (const meta of METRIC_META) {
    const value = present(impact[meta.key]);
    if (value) metrics.push({ ...meta, value });
  }
  return metrics;
}

/** A short two-metric line for event rows: deaths first, then displacement, then affected. */
export function impactRowMetrics(event: HistoricalEvent): ImpactMetric[] {
  const metrics = impactMetrics(event);
  const order: ImpactMetricKey[] = ['deaths', 'displaced', 'affected'];
  return [...metrics]
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    .slice(0, 2);
}

export function impactResult(event: HistoricalEvent): string | null {
  return present(event.impact?.result);
}

export function impactNote(event: HistoricalEvent): string | null {
  return present(event.impact?.note);
}

export function impactResultLabel(event: HistoricalEvent): string {
  if (event.category === 'war' || event.category === 'revolution') return 'Result';
  if (['company', 'city', 'science', 'exploration'].includes(event.category)) return 'Legacy';
  return 'Aftermath';
}

export function migrationFlows(event: HistoricalEvent): EventFlow[] {
  if (event.category !== 'migration') return [];
  const flows = event.impact?.flows;
  if (!Array.isArray(flows)) return [];
  return flows.filter(
    (flow) =>
      flow &&
      Array.isArray(flow.from) &&
      flow.from.length === 2 &&
      Array.isArray(flow.to) &&
      flow.to.length === 2 &&
      flow.from.every((value) => Number.isFinite(value)) &&
      flow.to.every((value) => Number.isFinite(value)) &&
      Math.abs(flow.from[0]) <= 90 &&
      Math.abs(flow.from[1]) <= 180 &&
      Math.abs(flow.to[0]) <= 90 &&
      Math.abs(flow.to[1]) <= 180
  );
}

export function hasImpactContent(event: HistoricalEvent): boolean {
  return (
    impactMetrics(event).length > 0 || impactResult(event) !== null || impactNote(event) !== null
  );
}
