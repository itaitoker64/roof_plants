// Shared row + Edge Function result types. Kept in sync by hand with
// supabase/schema.sql and the Zod schemas in supabase/functions/.

export type HealthStatus = "thriving" | "needs_care" | "dying";

export interface Plant {
  id: string;
  user_id: string;
  species_id: string | null;
  nickname: string | null;
  photo_url: string | null;
  health_status: HealthStatus;
  location: string | null;
  acquired_at: string | null;
  watering_interval_days: number | null;
  last_watered_at: string | null;
  next_water_at: string | null;
  created_at: string;
}

export interface Species {
  id: string;
  scientific_name: string;
  common_name_en: string | null;
  common_name_he: string | null;
}

export interface JournalEntry {
  id: string;
  plant_id: string;
  type: "note" | "photo" | "watered" | "fertilized" | "diagnosis";
  note: string | null;
  photo_url: string | null;
  created_at: string;
}

export interface Subscription {
  user_id: string;
  entitlement: string;
  status: "trial" | "active" | "expired" | "cancelled" | null;
  current_period_end: string | null;
}

// identify-plant response — §8.3
export interface IdentifyResult {
  isPlant: boolean;
  confidence: number;
  primary: {
    scientificName: string;
    commonName: string;
    shortDescription: string;
  } | null;
  alternatives: {
    scientificName: string;
    commonName: string;
    confidence: number;
  }[];
  speciesId: string | null;
}

// diagnose-plant response — §9.3
export interface DiagnoseResult {
  healthStatus: HealthStatus;
  summary: string;
  issues: {
    type:
      | "underwatering"
      | "overwatering"
      | "pest"
      | "disease"
      | "light"
      | "nutrient"
      | "other";
    label: string;
    severity: "low" | "medium" | "high";
    evidence: string;
  }[];
  recommendedActions: string[];
}

// generate-care-guide response — §12.1
export interface CareGuide {
  wateringIntervalDays: number;
  wateringNotes: string;
  light: string;
  soil: string;
  humidity: string;
  temperatureRange: string;
  fertilizing: string;
  fertilizingIntervalDays: number;
  commonIssues: string[];
  petToxicity: string;
  difficulty: "easy" | "moderate" | "hard";
}
