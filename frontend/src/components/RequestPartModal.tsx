"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { FulfillmentType, SearchResultItem, UrgencyLevel } from "@/lib/types";
import { usePartMesh } from "@/context/PartMeshContext";

interface RequestPartModalProps {
  result: SearchResultItem | null;
  onClose: () => void;
  onSuccess: (voucherCode: string) => void;
}

export function RequestPartModal({
  result,
  onClose,
  onSuccess,
}: RequestPartModalProps) {
  const { createRequisition, activeFacility } = usePartMesh();
  const [quantity, setQuantity] = useState(1);
  const [urgency, setUrgency] = useState<UrgencyLevel>("LINE_DOWN");
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>(
    result?.item.exchangeMode === "SELL_ONLY" ? "BUY" : "BORROW_REPLACE"
  );
  const [hourlyLoss, setHourlyLoss] = useState(30000);

  if (!result) return null;

  const { item, facility, distanceKm, etaMinutes } = result;
  const canBorrow = item.exchangeMode !== "SELL_ONLY";
  const canBuy = item.exchangeMode !== "BORROW_REPLACE";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const req = createRequisition({
      item,
      quantityRequested: quantity,
      urgencyLevel: urgency,
      fulfillmentType,
      estimatedHourlyLossInr: hourlyLoss,
    });
    onSuccess(req.voucherCode);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Request Spare Part from {facility.name}
            </h2>
            <p className="text-xs text-slate-500">
              Contact: {facility.contactPerson} • {distanceKm} km away (~{etaMinutes} min drive)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="text-sm font-bold text-slate-900">{item.canonicalName}</div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
              <span>Available: {item.quantityAvailable} pcs</span>
              <span className="font-semibold text-slate-900">
                Unit Value: ₹{item.unitPriceInr?.toLocaleString("en-IN") ?? "500"}
              </span>
            </div>
          </div>

          {/* Fulfillment Mode */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Settlement / Fulfillment Mode
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canBorrow}
                onClick={() => setFulfillmentType("BORROW_REPLACE")}
                className={`rounded-xl border p-3 text-left transition ${
                  fulfillmentType === "BORROW_REPLACE"
                    ? "border-amber-500 bg-amber-50 ring-2 ring-amber-500/20"
                    : "border-slate-200 hover:border-slate-300"
                } ${!canBorrow ? "cursor-not-allowed opacity-40" : ""}`}
              >
                <div className="text-xs font-bold text-slate-900">
                  Peer Borrow & Replace
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  Return identical new part within 7 days (deposit-backed voucher)
                </div>
              </button>

              <button
                type="button"
                disabled={!canBuy}
                onClick={() => setFulfillmentType("BUY")}
                className={`rounded-xl border p-3 text-left transition ${
                  fulfillmentType === "BUY"
                    ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20"
                    : "border-slate-200 hover:border-slate-300"
                } ${!canBuy ? "cursor-not-allowed opacity-40" : ""}`}
              >
                <div className="text-xs font-bold text-slate-900">
                  Instant Buy (UPI / Invoice)
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600">
                  Direct purchase at ₹{item.unitPriceInr?.toLocaleString("en-IN") ?? "500"}/pc
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Quantity Needed
              </label>
              <input
                type="number"
                min={1}
                max={item.quantityAvailable}
                value={quantity}
                onChange={(e) =>
                  setQuantity(
                    Math.min(item.quantityAvailable, Math.max(1, Number(e.target.value) || 1))
                  )
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Urgency Level
              </label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-amber-500"
              >
                <option value="LINE_DOWN">SOS: Line Down</option>
                <option value="CRITICAL_LOW">Critical Low Stock</option>
                <option value="STANDARD">Standard Replenishment</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Estimated Line Downtime Loss (₹ / Hour)
            </label>
            <input
              type="number"
              step={5000}
              min={1000}
              value={hourlyLoss}
              onChange={(e) => setHourlyLoss(Math.max(1000, Number(e.target.value) || 15000))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Submitting generates a <strong>Digital Gate-Pass Voucher & 6-digit OTP</strong>.
              Switch to <strong>{facility.name}</strong> in the top bar to approve & reserve stock.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm hover:bg-amber-400"
            >
              <CheckCircle2 className="h-4 w-4" />
              Send Request & Get Gate-Pass
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
