import { PartCategory, StagedIngestItem } from "./types";

/**
 * Deterministic regex helper for industrial part codes (bearings, belts, sensors, valves, electrical).
 * Extracts normalized uppercase alphanumeric code and base dimensional family so e.g. 6205 never matches 6206.
 */
export function extractPartCodes(input: string): {
  partNumberClean: string | null;
  baseSpecCode: string | null;
} {
  const upper = input.toUpperCase().trim();

  // Bearing pattern: e.g. 6205-ZZ, 6205 2RS, 6308-2Z, 32210
  const bearingMatch = upper.match(
    /\b(6[0-9]{3}|3[0-9]{4}|2[0-9]{4}|NU[0-9]{3,4})[\s-]*(ZZ|2RS|2Z|RS|OPEN)?\b/
  );
  if (bearingMatch) {
    const base = bearingMatch[1];
    const suffix = bearingMatch[2] || "";
    return {
      partNumberClean: `${base}${suffix}`,
      baseSpecCode: base,
    };
  }

  // V-Belt pattern: e.g. SPA 1250, B48, B-48, SPZ 1000, A52
  const beltMatch = upper.match(/\b(SP[ABZC]|A|B|C)[\s-]*([0-9]{2,4})\b/);
  if (beltMatch) {
    const code = `${beltMatch[1]}${beltMatch[2]}`;
    return {
      partNumberClean: code,
      baseSpecCode: code,
    };
  }

  // Proximity sensor pattern: e.g. M18 PNP NO, E2E-X5ME1, LJ12A3
  const omronMatch = upper.match(/\b(E2E[\s-]*X[0-9A-Z]+)\b/);
  if (omronMatch) {
    const clean = omronMatch[1].replace(/[^A-Z0-9]/g, "");
    return {
      partNumberClean: clean,
      baseSpecCode: clean.slice(0, 6),
    };
  }

  const metricSensorMatch = upper.match(/\b(M(?:8|12|18|30))\b/);
  if (metricSensorMatch) {
    const base = metricSensorMatch[1];
    const pnp = upper.includes("PNP") ? "PNP" : upper.includes("NPN") ? "NPN" : "";
    const state = upper.includes("NC") ? "NC" : upper.includes("NO") ? "NO" : "";
    return {
      partNumberClean: `${base}${pnp}${state}` || base,
      baseSpecCode: base,
    };
  }

  // Solenoid / Contactor / MCB codes: e.g. 5/2, LC1D18, 3TF32, 32A
  const contactorMatch = upper.match(/\b(LC1D[0-9]{2,3}|3TF[0-9]{2}|C[0-9]{2})\b/);
  if (contactorMatch) {
    return {
      partNumberClean: contactorMatch[1],
      baseSpecCode: contactorMatch[1],
    };
  }

  // Generic alphanumeric model code
  const genericCode = upper.match(/\b([A-Z]{1,4}[0-9]{2,5}[A-Z0-9-]{0,6})\b/);
  if (genericCode) {
    const clean = genericCode[1].replace(/[^A-Z0-9]/g, "");
    const baseMatch = clean.match(/^([A-Z]*[0-9]+)/);
    return {
      partNumberClean: clean,
      baseSpecCode: baseMatch ? baseMatch[1] : clean,
    };
  }

  return { partNumberClean: null, baseSpecCode: null };
}

export function inferCategory(text: string): PartCategory {
  const lower = text.toLowerCase();
  if (/(brg|bearing|skf|fag|nbc|620|630|322)/.test(lower)) return "BEARING";
  if (/(sensor|prox|inductive|omron|pnp|npn|e2e|m18|m12)/.test(lower)) return "SENSOR";
  if (/(belt|fenner|spa|spb|b48|a52|v-belt)/.test(lower)) return "BELT";
  if (/(valve|solenoid|festo|pneumatic|5\/2|3\/2)/.test(lower)) return "VALVE";
  if (/(motor|abb|crompton|siemens|hp|kw|winding)/.test(lower)) return "MOTOR";
  if (/(contactor|relay|mcb|schneider|l&t|lc1d|breaker)/.test(lower)) return "ELECTRICAL";
  return "OTHER";
}

export function inferManufacturer(text: string): string {
  const brands = ["SKF", "FAG", "NBC", "Omron", "Festo", "Fenner", "Schneider", "Siemens", "ABB", "L&T", "Crompton", "Gates", "SMC"];
  for (const b of brands) {
    if (text.toLowerCase().includes(b.toLowerCase())) return b;
  }
  return "Generic / OEM";
}

/**
 * Parses WhatsApp-style shorthand text into structured staged items.
 * Example: "skf 6205zz 4pc, fenner belt spa1250 2pc, omron prox sensor e2e-x5me1 1pc"
 */
export function parseQuickShorthand(rawText: string): StagedIngestItem[] {
  const chunks = rawText
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return chunks.map((chunk, idx) => {
    const qtyMatch = chunk.match(/\b(\d+)\s*(?:pc|pcs|nos|no|qty|units?)\b/i);
    const qty = qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : 1;
    const priceMatch = chunk.match(/(?:rs\.?|inr|₹)\s*(\d+)/i);
    const price = priceMatch ? parseInt(priceMatch[1], 10) : 750;
    const { partNumberClean, baseSpecCode } = extractPartCodes(chunk);
    const category = inferCategory(chunk);
    const manufacturer = inferManufacturer(chunk);

    return {
      tempId: `manual-${Date.now()}-${idx}`,
      raw_entry_text: chunk,
      canonical_name: chunk
        .replace(/\b\d+\s*(?:pc|pcs|nos|no|qty|units?)\b/gi, "")
        .replace(/(?:rs\.?|inr|₹)\s*\d+/gi, "")
        .trim()
        .replace(/\s+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      category,
      manufacturer,
      part_number_clean: partNumberClean || "",
      base_spec_code: baseSpecCode || "",
      quantity_available: qty,
      unit_price_inr: price,
      ocr_confidence: partNumberClean ? 0.94 : 0.72,
      exchange_mode: "BOTH",
      condition: "SURPLUS_UNUSED",
    };
  });
}
