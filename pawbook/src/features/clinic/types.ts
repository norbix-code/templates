// The clinic's records as Norbix stores them (collections made by
// norbix/setup.py from norbix/schemas.py). Dates are Unix seconds, UTC.

export const COLLECTIONS = {
  owners: 'owners',
  pets: 'pets',
  visits: 'visits',
  treatments: 'treatments',
  products: 'products',
} as const;
export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export const CONDITIONS = [
  'sensitive_stomach',
  'skin_allergy',
  'joint_care',
  'dental_care',
  'weight_control',
  'senior',
  'kidney_care',
] as const;
export type Condition = (typeof CONDITIONS)[number];

export type Species = 'dog' | 'cat' | 'rabbit';

interface RecordBase {
  _id: string;
  _meta?: { createdOn?: number; modifiedOn?: number };
}

export interface Owner extends RecordBase {
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  city?: string;
  address?: string;
  /** The owner as a Norbix user (role Pet owner): reminders and offers go to it. */
  login?: string;
  client_since?: number;
  notes?: string;
}

export interface Pet extends RecordBase {
  name: string;
  species: Species;
  sex?: 'female' | 'male';
  breed?: string;
  color?: string;
  birth_date?: number;
  /** "MM-DD": the daily birthday task finds pets by it. */
  birthday?: string;
  neutered?: boolean;
  microchip?: string;
  weight_kg?: number;
  allergies?: string[];
  conditions?: Condition[];
  pet_owner: string;
  owner_login?: string;
  vaccine_name?: string;
  vaccine_due?: number;
  next_visit?: number;
  records?: string[];
  notes?: string;
}

export type VisitStatus = 'booked' | 'done' | 'cancelled' | 'no_show';

export interface Visit extends RecordBase {
  pet: string;
  pet_owner?: string;
  date: number;
  status: VisitStatus;
  vet?: string;
  reason?: string;
  weight_kg?: number;
  treatments?: string[];
  notes?: string;
  next_visit?: string;
}

export interface Treatment extends RecordBase {
  name: string;
  kind: 'vaccine' | 'medicine' | 'procedure' | 'check' | 'test';
  species?: Species[];
  /** A vaccine: months until the next one is due. */
  repeat_months?: number;
}

export interface Product extends RecordBase {
  name: string;
  kind: 'food' | 'supplement' | 'care';
  species?: Species[];
  for_conditions?: Condition[];
  price?: { value: number; currency: string };
  in_stock_since?: number;
  description?: string;
}

/** Everything the screens read, loaded at once (a small clinic). */
export interface Clinic {
  owners: Owner[];
  pets: Pet[];
  visits: Visit[];
  treatments: Treatment[];
  products: Product[];
}

/** An owner's Norbix person: name, phone and the offers choice Norbix keeps. */
export interface Person {
  id: string;
  name: string;
  phone?: string;
  /** Norbix marketing preferences: false = said yes to offers. */
  blocksOffers: boolean;
}
