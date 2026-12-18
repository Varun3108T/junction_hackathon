"use client";

import {
  CheckCircle2,
  Clock,
  Factory,
  MapPin,
  MessageCircle,
  Package,
  ShieldCheck,
  Sparkles,
  Store,
  Wrench,
} from "lucide-react";
import { SearchResultItem } from "@/lib/types";

interface PartResultCardProps {
  result: SearchResultItem;
  isSelected: boolean;
  isOwnFacility: boolean;
  onSelect: () => void;
  onRequestPart: () => void;
}

export function PartResultCard({
  result,
  isSelected,
  isOwnFacility,
  onSelect,
  onRequestPart,
}: PartResultCardProps) {
  const { item, facility, distanceKm, etaMinutes, matchTier, matchScore, engineeringNote } =
    result;

  const tierBadge =
    matchTier === "EXACT_SPEC"
      ? {
          label: `Exact Part Match${item.partNumberClean ? ` (${item.partNumberClean})` : ""}`,
          classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
          icon: CheckCircle2,
        }
      : matchTier === "COMPATIBLE_SUBSTITUTE"
      ? {
          label: `Compatible Alternative${item.partNumberClean ? ` (${item.partNumberClean})` : ""}`,
          classes: "border-amber-200 bg-amber-50 text-amber-800",
          icon: Sparkles,
        }
      : {
          label: "Close Keyword Match",
          classes: "border-sky-200 bg-sky-50 text-sky-800",
          icon: Package,
        };

  const sourceLabel =
    item.sourceChannel === "LEDGER_OCR"
      ? "Paper register"
      : item.sourceChannel === "SPREADSHEET"
      ? "Store Excel"
      : "WhatsApp note";

  const firstName = facility.contactPerson.split(" ")[0];

  const TierIcon = tierBadge.icon;

  const FacilityIcon =
    facility.facilityType === "FACTORY"
      ? Factory
      : facility.facilityType === "DEALER"
      ? Store
      : Wrench;

  const facilityTypeLabel =
    facility.facilityType === "FACTORY"
      ? "Verified MIDC Factory"
      : facility.facilityType === "DEALER"
      ? "Authorized Dealer"
      : "Repair Workshop";

  const whatsappUrl = `https://wa.me/${facility.phoneWhatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
    `Hi ${facility.contactPerson}, we have an urgent line-down requirement for "${item.canonicalName}" listed on PartMesh Nagpur. Is ${item.quantityAvailable} pc available for immediate pickup?`
  )}`;

  const leftAccent =
    matchTier === "EXACT_SPEC"
      ? "border-l-4 border-l-emerald-500"
      : matchTier === "COMPATIBLE_SUBSTITUTE"
      ? "border-l-4 border-l-amber-500"
      : "border-l-4 border-l-sky-500";

  const specEntries = Object.entries(item.specsJson || {}).slice(0, 4);

  return (
    <div
      onClick={onSelect}
      className={`cursor-pointer rounded-xl border bg-white p-4 transition-all ${leftAccent} ${
        isSelected
          ? "border-amber-500 ring-2 ring-amber-500/20 shadow-md"
          : "border-slate-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md shadow-sm"
      }`}
    >
      {/* Top Badges Row */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${tierBadge.classes}`}
        >
          <TierIcon className="h-3.5 w-3.5" />
          {tierBadge.label}
        </span>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-semibold text-slate-700">
            Score {matchScore}%
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
            <MapPin className="h-3.5 w-3.5 text-amber-600" />
            {distanceKm} km (~{etaMinutes} min)
          </span>
        </div>
      </div>

      {/* Part Title & Raw Entry Transparency */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <h3 className="text-[15px] font-bold tracking-tight text-slate-900">
            {item.canonicalName}
          </h3>
          <div className="inline-block rounded-md border border-slate-200/80 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600">
            <span className="font-semibold text-slate-500">{sourceLabel}:</span>{" "}
            &ldquo;{item.rawEntryText}&rdquo;
          </div>
          {specEntries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {specEntries.map(([key, val]) => (
                <span
                  key={key}
                  className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600"
                >
                  {key.replace(/_/g, " ")}:{" "}
                  <strong className="text-slate-900">{String(val)}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="shrink-0 text-left sm:text-right tabular-nums">
          <div className="text-xl font-bold tracking-tight text-slate-900">
            ₹{item.unitPriceInr?.toLocaleString("en-IN") ?? "On Request"}
          </div>
          <div className="text-xs font-semibold text-emerald-700">
            {item.quantityAvailable} pcs in stock
          </div>
        </div>
      </div>

      {/* Engineering Note for Compatible Substitutes */}
      {engineeringNote && (
        <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
          <strong>Engineering Note:</strong> {engineeringNote}
        </div>
      )}

      {/* Facility & Trust Row */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
            <FacilityIcon className="h-3.5 w-3.5 text-slate-600" />
            {facility.name}
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
            {facilityTypeLabel}
          </span>
          {facility.isVerified && (
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              {facility.udyamOrGst}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
          <Clock className="h-3 w-3" />
          vs. 3–4 days OEM order
        </span>
      </div>

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          <span>Mode:</span>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
            {item.exchangeMode === "BOTH"
              ? "Buy or 7-Day Borrow-Replace"
              : item.exchangeMode === "BORROW_REPLACE"
              ? "Borrow & Replace Only"
              : "Direct Buy / Invoice"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp {firstName}
          </a>

          {isOwnFacility ? (
            <span className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
              In Your Store
            </span>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestPart();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
            >
              Ask for This Part
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
