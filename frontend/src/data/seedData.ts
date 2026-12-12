import type { WasteType } from '../types';

export interface WasteTypeMeta {
  no: number;
  value: WasteType;
  label: string;
  shortLabel: string;
  examples: string;
  frequency: string;
  binLabel: string;
  badgeTone: 'primary' | 'success' | 'warning' | 'error' | 'secondary';
}

export const WASTE_TYPE_OPTIONS: WasteTypeMeta[] = [
  {
    no: 1,
    value: 'WET',
    label: 'Wet Waste (Organic)',
    shortLabel: 'Wet Waste (Organic)',
    examples: 'Food scraps, vegetables, fruit peels',
    frequency: 'Daily',
    binLabel: 'Green Bin',
    badgeTone: 'success',
  },
  {
    no: 2,
    value: 'DRY',
    label: 'Dry Waste',
    shortLabel: 'Dry Waste',
    examples: 'Paper, plastic, cardboard, glass',
    frequency: 'Daily',
    binLabel: 'Blue Bin',
    badgeTone: 'primary',
  },
  {
    no: 3,
    value: 'E_WASTE',
    label: 'E-Waste',
    shortLabel: 'E-Waste',
    examples: 'Mobile phones, batteries, chargers, computers',
    frequency: 'Once a week',
    binLabel: 'E-Waste Drop-Off',
    badgeTone: 'warning',
  },
  {
    no: 4,
    value: 'HOSPITAL',
    label: 'Biomedical/Hospital Waste',
    shortLabel: 'Biomedical/Hospital Waste',
    examples: 'Used medical items, contaminated materials',
    frequency: 'Special authorized collection',
    binLabel: 'Red / Yellow Bio-Hazard',
    badgeTone: 'error',
  },
  {
    no: 5,
    value: 'GREEN',
    label: 'Green Waste',
    shortLabel: 'Green Waste',
    examples: 'Leaves, grass, branches, garden waste',
    frequency: 'Once a week',
    binLabel: 'Garden / Compost Bundle',
    badgeTone: 'success',
  },
  {
    no: 6,
    value: 'CD_WASTE',
    label: 'Construction & Demolition Waste',
    shortLabel: 'Construction & Demolition Waste',
    examples: 'Bricks, concrete, tiles, debris',
    frequency: 'On demand',
    binLabel: 'On-Demand Tipper',
    badgeTone: 'secondary',
  },
];

export function normalizeWasteType(raw?: string): WasteType {
  switch (raw) {
    case 'WET':
    case 'DRY':
    case 'E_WASTE':
    case 'HOSPITAL':
    case 'GREEN':
    case 'CD_WASTE':
      return raw;
    case 'BULK_DEBRIS':
      return 'CD_WASTE';
    case 'MIXED':
    default:
      return 'DRY';
  }
}

export function getWasteTypeMeta(type: WasteType | string | undefined): WasteTypeMeta {
  const normalized = normalizeWasteType(type);
  return WASTE_TYPE_OPTIONS.find((w) => w.value === normalized) || WASTE_TYPE_OPTIONS[0];
}

export const WARD_COORDINATES: Record<string, { lat: number; lng: number }> = {
  'Ward 04': { lat: 19.9975, lng: 73.7898 },
  'Ward 07': { lat: 20.0059, lng: 73.7512 },
  'Ward 12': { lat: 19.9841, lng: 73.7682 },
  'Ward 02': { lat: 19.9583, lng: 73.8351 },
  'Ward 09': { lat: 20.0085, lng: 73.7604 },
};
