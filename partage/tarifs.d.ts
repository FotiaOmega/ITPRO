// Types du module partage/tarifs.js (utilisé par l'application TypeScript).
export type Pack = { id: string; name: string; price: number; remote: boolean; quote: boolean; conflictsWith?: string[] };
export type Trajets = {
  origin: { lat: number; lon: number };
  factor: number;
  bands: { maxKm: number | null; fee: number }[];
  tours: Record<string, { saturday: number; tour: number; urgent: number; area: string }>;
  communesRapides: LigneCommune[];
};
export type LigneCommune = [nom: string, cp: string, dept: string, lon: number, lat: number];
export type Commune = { nom: string; cp: string; dept: string; lat: number; lon: number };
export type Devis = {
  packs: Pack[];
  totalPrestations: number;
  deplacement: boolean;
  surDevis: boolean;
  enAttente: boolean;
  tournee: Trajets["tours"][string] | null;
  trajet: number;
  total: number | null;
};
export function distanceKm(trajets: Trajets, lat: number, lon: number): number;
export function fraisDeplacement(trajets: Trajets, commune: { dept: string; km: number }, regulier: boolean): number;
export type Club = { monthlyPrice: number; memberDiscount: number; freeTravelKm: number };
export function fraisDeplacementMembre(trajets: Trajets, commune: { dept: string; km: number }, regulier: boolean, club: Club): number;
export function prixMembre(devis: Devis, commune: { dept: string; km: number } | null, trajets: Trajets, club: Club, regulier: boolean): { prestations: number; deplacement: number; total: number } | null;
export function calculerDevis(catalogue: Pack[], trajets: Trajets, ids: string[], commune: { dept: string; km: number } | null, regulier: boolean): Devis;
export function libelleTotal(devis: Devis): string;
export function appliquerExclusions(catalogue: Pack[], ajoute: string, selection: string[]): { conserves: string[]; retires: string[] };
export function prochaineTournee(rang: number, aujourdhui: { year: number; month: number; day: number }): Date;
export function aujourdhuiParis(maintenant?: Date): { year: number; month: number; day: number };
export function normaliserNom(texte: string): string;
export function resoudreCommune(rapides: LigneCommune[], annuaire: LigneCommune[], cp: string, nom: string): Commune | null;
