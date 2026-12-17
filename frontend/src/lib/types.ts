export type FacilityType = "FACTORY" | "DEALER" | "REPAIR_SHOP";

export type PartCategory =
  | "BEARING"
  | "SENSOR"
  | "BELT"
  | "VALVE"
  | "MOTOR"
  | "ELECTRICAL"
  | "OTHER";

export type PartCondition = "NEW" | "SURPLUS_UNUSED" | "REFURBISHED";

export type ExchangeMode = "SELL_ONLY" | "BORROW_REPLACE" | "BOTH";

export type SourceChannel = "LEDGER_OCR" | "SPREADSHEET" | "MANUAL";

export type MatchTier =
  | "EXACT_SPEC"
  | "COMPATIBLE_SUBSTITUTE"
  | "SEMANTIC_MATCH";

export type UrgencyLevel = "LINE_DOWN" | "CRITICAL_LOW" | "STANDARD";

export type FulfillmentType = "BUY" | "BORROW_REPLACE";

export type RequisitionStatus =
  | "REQUESTED"
  | "APPROVED_RESERVED"
  | "PICKED_UP"
  | "SETTLED"
  | "CANCELLED";

export interface Facility {
  id: string;
  name: string;
  facilityType: FacilityType;
  clusterZone: string;
  address: string;
  contactPerson: string;
  phoneWhatsapp: string;
  udyamOrGst: string;
  isVerified: boolean;
  trustScore: number;
  lat: number;
  lng: number;
}

export interface InventoryItem {
  id: string;
  facilityId: string;
  rawEntryText: string;
  canonicalName: string;
  category: PartCategory;
  manufacturer: string | null;
  partNumberClean: string | null;
  baseSpecCode: string | null;
  specsJson: Record<string, string | number>;
  compatibilityNote?: string;
  condition: PartCondition;
  exchangeMode: ExchangeMode;
  unitPriceInr: number | null;
  quantityAvailable: number;
  sourceChannel: SourceChannel;
  ocrConfidence: number;
  updatedAt: string;
}

export interface SearchResultItem {
  item: InventoryItem;
  facility: Facility;
  distanceKm: number;
  etaMinutes: number;
  matchTier: MatchTier;
  matchScore: number;
  engineeringNote?: string;
}

export interface Requisition {
  id: string;
  requesterFacilityId: string;
  supplierFacilityId: string;
  itemId: string;
  itemName: string;
  partNumberClean: string | null;
  quantityRequested: number;
  urgencyLevel: UrgencyLevel;
  fulfillmentType: FulfillmentType;
  agreedAmountInr: number;
  replacementDueDate?: string;
  status: RequisitionStatus;
  voucherCode: string;
  gatePassOtp: string;
  estimatedHourlyLossInr: number;
  estimatedHoursSaved: number;
  createdAt: string;
  pickedUpAt?: string;
}

export interface StagedIngestItem {
  tempId: string;
  raw_entry_text: string;
  canonical_name: string;
  category: PartCategory;
  manufacturer: string;
  part_number_clean: string;
  base_spec_code: string;
  quantity_available: number;
  unit_price_inr: number;
  ocr_confidence: number;
  exchange_mode: ExchangeMode;
  condition: PartCondition;
}
