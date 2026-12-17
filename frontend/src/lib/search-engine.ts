import { extractPartCodes } from "./part-normalizer";
import { Facility, InventoryItem, MatchTier, PartCategory, SearchResultItem } from "./types";

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(a.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const tokensB = new Set(b.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let overlap = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) overlap++;
    else {
      for (const tb of tokensB) {
        if (tb.includes(t) || t.includes(tb)) {
          overlap += 0.6;
          break;
        }
      }
    }
  }
  return Math.min(1, overlap / Math.max(tokensA.size, 1));
}

export interface SearchFilters {
  query: string;
  callerFacility: Facility;
  maxRadiusKm: number;
  categoryFilter: PartCategory | "ALL";
  excludeOwnFacility?: boolean;
}

/**
 * Mirrors the PostgreSQL `search_nearby_parts` hybrid query:
 * 1. Filters by stock > 0 and spatial radius (km).
 * 2. Extracts spec codes (`6205ZZ`, `6205`) and blocks incompatible dimensions (`6206` is excluded when searching `6205`).
 * 3. Ranks EXACT_SPEC > COMPATIBLE_SUBSTITUTE > SEMANTIC_MATCH, then score, then distance.
 */
export function runHybridPartSearch(
  inventory: InventoryItem[],
  facilities: Facility[],
  filters: SearchFilters
): SearchResultItem[] {
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const query = filters.query.trim();
  const { partNumberClean: qPartClean, baseSpecCode: qBaseSpec } = extractPartCodes(query);

  const results: SearchResultItem[] = [];

  for (const item of inventory) {
    if (item.quantityAvailable <= 0) continue;
    if (filters.categoryFilter !== "ALL" && item.category !== filters.categoryFilter) continue;
    if (filters.excludeOwnFacility && item.facilityId === filters.callerFacility.id) continue;

    const facility = facilityMap.get(item.facilityId);
    if (!facility) continue;

    const distanceKm = haversineKm(
      filters.callerFacility.lat,
      filters.callerFacility.lng,
      facility.lat,
      facility.lng
    );

    if (distanceKm > filters.maxRadiusKm) continue;

    // Empty query: show all nearby available inventory sorted by distance
    if (!query) {
      results.push({
        item,
        facility,
        distanceKm,
        etaMinutes: Math.max(5, Math.round(distanceKm * 2.4 + 4)),
        matchTier: "SEMANTIC_MATCH",
        matchScore: 80,
      });
      continue;
    }

    // Check dimension mismatch guard!
    if (qBaseSpec && item.baseSpecCode && item.baseSpecCode !== qBaseSpec) {
      // Explicitly block wrong-dimension parts (e.g. 6206 when user asked for 6205)
      continue;
    }

    let matchTier: MatchTier = "SEMANTIC_MATCH";
    let tierPoints = 0;
    let engineeringNote: string | undefined = item.compatibilityNote;

    if (qPartClean && item.partNumberClean && item.partNumberClean === qPartClean) {
      matchTier = "EXACT_SPEC";
      tierPoints = 48;
      engineeringNote = undefined;
    } else if (qBaseSpec && item.baseSpecCode && item.baseSpecCode === qBaseSpec) {
      matchTier = "COMPATIBLE_SUBSTITUTE";
      tierPoints = 35;
      if (!engineeringNote) {
        engineeringNote = `Same ${qBaseSpec} dimensional family; verify seal/suffix compatibility.`;
      }
    }

    const haystack = `${item.canonicalName} ${item.rawEntryText} ${item.manufacturer || ""} ${item.partNumberClean || ""} ${item.category}`;
    const sim = tokenSimilarity(query, haystack);
    const matchScore = Math.min(99.9, Math.round((tierPoints + sim * 50) * 10) / 10);

    if (matchTier === "SEMANTIC_MATCH" && sim < 0.22) {
      continue;
    }

    results.push({
      item,
      facility,
      distanceKm,
      etaMinutes: Math.max(5, Math.round(distanceKm * 2.4 + 4)),
      matchTier,
      matchScore,
      engineeringNote,
    });
  }

  const tierRank: Record<MatchTier, number> = {
    EXACT_SPEC: 1,
    COMPATIBLE_SUBSTITUTE: 2,
    SEMANTIC_MATCH: 3,
  };

  results.sort((a, b) => {
    if (query) {
      const tDiff = tierRank[a.matchTier] - tierRank[b.matchTier];
      if (tDiff !== 0) return tDiff;
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    }
    return a.distanceKm - b.distanceKm;
  });

  return results;
}
