"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { SEED_FACILITIES, SEED_INVENTORY, SEED_REQUISITIONS } from "@/lib/seed-data";
import {
  Facility,
  FulfillmentType,
  InventoryItem,
  Requisition,
  SourceChannel,
  StagedIngestItem,
  UrgencyLevel,
} from "@/lib/types";

interface CreateRequisitionInput {
  item: InventoryItem;
  quantityRequested: number;
  urgencyLevel: UrgencyLevel;
  fulfillmentType: FulfillmentType;
  estimatedHourlyLossInr: number;
}

interface PartMeshContextValue {
  facilities: Facility[];
  activeFacility: Facility;
  setActiveFacilityId: (id: string) => void;
  inventory: InventoryItem[];
  requisitions: Requisition[];
  incomingPendingCount: number;
  totalHoursSaved: number;
  totalLossPreventedInr: number;
  publishIngestedItems: (items: StagedIngestItem[], sourceChannel: SourceChannel) => number;
  createRequisition: (input: CreateRequisitionInput) => Requisition;
  approveAndReserveRequisition: (reqId: string) => { ok: boolean; error?: string };
  verifyGatePassOtp: (reqId: string, otpInput: string) => { ok: boolean; error?: string };
  cancelRequisition: (reqId: string) => void;
  resetDemoData: () => void;
}

const PartMeshContext = createContext<PartMeshContextValue | null>(null);

const STORAGE_KEY = "partmesh_nagpur_demo_v1";

export function PartMeshProvider({ children }: { children: React.ReactNode }) {
  const [facilities] = useState<Facility[]>(SEED_FACILITIES);
  const [activeFacilityId, setActiveFacilityId] = useState<string>(SEED_FACILITIES[0].id);
  const [inventory, setInventory] = useState<InventoryItem[]>(SEED_INVENTORY);
  const [requisitions, setRequisitions] = useState<Requisition[]>(SEED_REQUISITIONS);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage so demo state persists across / -> /ingest -> /requisitions navigation
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.activeFacilityId) setActiveFacilityId(parsed.activeFacilityId);
        if (Array.isArray(parsed.inventory)) setInventory(parsed.inventory);
        if (Array.isArray(parsed.requisitions)) setRequisitions(parsed.requisitions);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ activeFacilityId, inventory, requisitions })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [activeFacilityId, inventory, requisitions, hydrated]);

  const activeFacility = useMemo(
    () => facilities.find((f) => f.id === activeFacilityId) || facilities[0],
    [facilities, activeFacilityId]
  );

  const incomingPendingCount = useMemo(
    () =>
      requisitions.filter(
        (r) =>
          r.supplierFacilityId === activeFacility.id &&
          (r.status === "REQUESTED" || r.status === "APPROVED_RESERVED")
      ).length,
    [requisitions, activeFacility.id]
  );

  const { totalHoursSaved, totalLossPreventedInr } = useMemo(() => {
    const completed = requisitions.filter(
      (r) => r.status === "PICKED_UP" || r.status === "SETTLED"
    );
    // Include baseline impact from network + completed pickups
    const baseHours = 46;
    const baseInr = 1380000;
    const addedHours = completed.reduce((acc, r) => acc + r.estimatedHoursSaved, 0);
    const addedInr = completed.reduce(
      (acc, r) => acc + r.estimatedHoursSaved * r.estimatedHourlyLossInr,
      0
    );
    return {
      totalHoursSaved: baseHours + addedHours,
      totalLossPreventedInr: baseInr + addedInr,
    };
  }, [requisitions]);

  const publishIngestedItems = (
    items: StagedIngestItem[],
    sourceChannel: SourceChannel
  ): number => {
    const now = new Date().toISOString();
    const newRecords: InventoryItem[] = items.map((s, idx) => ({
      id: `inv-new-${Date.now()}-${idx}`,
      facilityId: activeFacility.id,
      rawEntryText: s.raw_entry_text,
      canonicalName: s.canonical_name,
      category: s.category,
      manufacturer: s.manufacturer || null,
      partNumberClean: s.part_number_clean ? s.part_number_clean.toUpperCase() : null,
      baseSpecCode: s.base_spec_code ? s.base_spec_code.toUpperCase() : null,
      specsJson: {},
      condition: s.condition,
      exchangeMode: s.exchange_mode,
      unitPriceInr: s.unit_price_inr,
      quantityAvailable: Math.max(1, s.quantity_available),
      sourceChannel,
      ocrConfidence: s.ocr_confidence,
      updatedAt: now,
    }));

    setInventory((prev) => [...newRecords, ...prev]);
    return newRecords.length;
  };

  const createRequisition = (input: CreateRequisitionInput): Requisition => {
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const due = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const newReq: Requisition = {
      id: `req-${Date.now()}`,
      requesterFacilityId: activeFacility.id,
      supplierFacilityId: input.item.facilityId,
      itemId: input.item.id,
      itemName: input.item.canonicalName,
      partNumberClean: input.item.partNumberClean,
      quantityRequested: input.quantityRequested,
      urgencyLevel: input.urgencyLevel,
      fulfillmentType: input.fulfillmentType,
      agreedAmountInr: (input.item.unitPriceInr || 500) * input.quantityRequested,
      replacementDueDate: input.fulfillmentType === "BORROW_REPLACE" ? due : undefined,
      status: "REQUESTED",
      voucherCode: `PM-NGP-${randomCode}`,
      gatePassOtp: otp,
      estimatedHourlyLossInr: input.estimatedHourlyLossInr,
      estimatedHoursSaved: input.urgencyLevel === "LINE_DOWN" ? 46 : 18,
      createdAt: new Date().toISOString(),
    };

    setRequisitions((prev) => [newReq, ...prev]);
    return newReq;
  };

  const approveAndReserveRequisition = (reqId: string): { ok: boolean; error?: string } => {
    const target = requisitions.find((r) => r.id === reqId);
    if (!target) return { ok: false, error: "Requisition not found." };
    if (target.status !== "REQUESTED") {
      return { ok: false, error: "Requisition is already processed." };
    }

    const stockItem = inventory.find((i) => i.id === target.itemId);
    if (!stockItem || stockItem.quantityAvailable < target.quantityRequested) {
      return { ok: false, error: "Insufficient stock remaining for atomic reservation." };
    }

    // Atomic stock decrement + status update
    setInventory((prev) =>
      prev.map((item) =>
        item.id === target.itemId
          ? {
              ...item,
              quantityAvailable: item.quantityAvailable - target.quantityRequested,
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );

    setRequisitions((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: "APPROVED_RESERVED" } : r))
    );

    return { ok: true };
  };

  const verifyGatePassOtp = (
    reqId: string,
    otpInput: string
  ): { ok: boolean; error?: string } => {
    const target = requisitions.find((r) => r.id === reqId);
    if (!target) return { ok: false, error: "Requisition not found." };
    if (target.status !== "APPROVED_RESERVED") {
      return { ok: false, error: "Stock must be approved and reserved before handover." };
    }
    if (otpInput.trim() !== target.gatePassOtp) {
      return { ok: false, error: "Invalid 6-digit Gate-Pass OTP. Check with runner." };
    }

    setRequisitions((prev) =>
      prev.map((r) =>
        r.id === reqId
          ? { ...r, status: "PICKED_UP", pickedUpAt: new Date().toISOString() }
          : r
      )
    );
    return { ok: true };
  };

  const cancelRequisition = (reqId: string) => {
    setRequisitions((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: "CANCELLED" } : r))
    );
  };

  const resetDemoData = () => {
    setActiveFacilityId(SEED_FACILITIES[0].id);
    setInventory(SEED_INVENTORY);
    setRequisitions(SEED_REQUISITIONS);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <PartMeshContext.Provider
      value={{
        facilities,
        activeFacility,
        setActiveFacilityId,
        inventory,
        requisitions,
        incomingPendingCount,
        totalHoursSaved,
        totalLossPreventedInr,
        publishIngestedItems,
        createRequisition,
        approveAndReserveRequisition,
        verifyGatePassOtp,
        cancelRequisition,
        resetDemoData,
      }}
    >
      {children}
    </PartMeshContext.Provider>
  );
}

export function usePartMesh() {
  const ctx = useContext(PartMeshContext);
  if (!ctx) throw new Error("usePartMesh must be used inside PartMeshProvider");
  return ctx;
}
