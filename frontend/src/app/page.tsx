"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertOctagon,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  MapPin,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { usePartMesh } from "@/context/PartMeshContext";
import { extractPartCodes } from "@/lib/part-normalizer";
import { runHybridPartSearch } from "@/lib/search-engine";
import { PartCategory, SearchResultItem } from "@/lib/types";
import { PartResultCard } from "@/components/PartResultCard";
import { RequestPartModal } from "@/components/RequestPartModal";

const NagpurMap = dynamic(() => import("@/components/NagpurMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500 lg:h-[560px]">
      Loading Nagpur Industrial Radar Map...
    </div>
  ),
});

const QUICK_SOS_QUERIES = [
  "6205 bearing",
  "M18 proximity sensor",
  "SPA 1250 belt",
  "5/2 solenoid valve",
  "LC1D18 contactor",
];

const CATEGORIES: { value: PartCategory | "ALL"; label: string }[] = [
  { value: "ALL", label: "All Categories" },
  { value: "BEARING", label: "Bearings" },
  { value: "SENSOR", label: "Sensors" },
  { value: "BELT", label: "V-Belts" },
  { value: "VALVE", label: "Valves" },
  { value: "ELECTRICAL", label: "Electrical" },
  { value: "MOTOR", label: "Motors" },
];

export default function EmergencySearchPage() {
  const { activeFacility, facilities, inventory } = usePartMesh();
  const [query, setQuery] = useState("6205 bearing");
  const [maxRadiusKm, setMaxRadiusKm] = useState<number>(35);
  const [categoryFilter, setCategoryFilter] = useState<PartCategory | "ALL">("ALL");
  const [borrowableOnly, setBorrowableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"BEST_MATCH" | "NEAREST" | "LOWEST_PRICE">("BEST_MATCH");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [modalTarget, setModalTarget] = useState<SearchResultItem | null>(null);
  const [createdVoucher, setCreatedVoucher] = useState<string | null>(null);

  const { partNumberClean, baseSpecCode } = useMemo(
    () => extractPartCodes(query),
    [query]
  );

  const results = useMemo(() => {
    const base = runHybridPartSearch(inventory, facilities, {
      query,
      callerFacility: activeFacility,
      maxRadiusKm,
      categoryFilter,
    });
    const filtered = borrowableOnly
      ? base.filter((r) => r.item.exchangeMode !== "SELL_ONLY")
      : base;

    if (sortBy === "NEAREST") {
      return [...filtered].sort((a, b) => a.distanceKm - b.distanceKm);
    }
    if (sortBy === "LOWEST_PRICE") {
      return [...filtered].sort(
        (a, b) => (a.item.unitPriceInr ?? 999999) - (b.item.unitPriceInr ?? 999999)
      );
    }
    return filtered;
  }, [inventory, facilities, query, activeFacility, maxRadiusKm, categoryFilter, borrowableOnly, sortBy]);

  return (
    <div className="space-y-5">
      {/* Active Facility Context Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <AlertOctagon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-slate-900">
                Line stopped? Find a spare part nearby in minutes
              </h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {activeFacility.clusterZone}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Logged in as <strong>{activeFacility.name}</strong> •{" "}
              {activeFacility.contactPerson}
            </p>
          </div>
        </div>

        <Link
          href="/ingest"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 sm:self-center"
        >
          Share Your Store Stock
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Quick Mesh KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Neighbouring Stores
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {facilities.length}
            </span>
            <span className="text-xs font-medium text-emerald-700">Verified in Nagpur</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Spares Ready Nearby
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {inventory.reduce((acc, i) => acc + i.quantityAvailable, 0)}
            </span>
            <span className="text-xs font-medium text-slate-500">
              pcs ({inventory.length} types)
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Closest Pickup
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold tracking-tight text-amber-600">
              {results.length > 0 ? `${results[0].distanceKm} km` : "—"}
            </span>
            <span className="text-xs font-medium text-slate-500">
              {results.length > 0 ? `~${results[0].etaMinutes} min drive` : "No match"}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Size Mismatch Check
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-emerald-700">
              On
            </span>
            <span className="text-xs font-medium text-slate-500">
              Wrong sizes hidden
            </span>
          </div>
        </div>
      </div>

      {/* Voucher Created Toast */}
      {createdVoucher && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span>
              Emergency Voucher <strong className="font-mono">{createdVoucher}</strong>{" "}
              created! View or approve it on the Vouchers & Gate-Pass tab.
            </span>
          </div>
          <Link
            href="/requisitions"
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
          >
            Open Vouchers & Gate-Pass →
          </Link>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search by code or description (e.g. "6205 bearing", "M18 PNP sensor", "SPA 1250")'
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-9 text-sm font-medium text-slate-900 outline-none focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              <span>Radius:</span>
              <select
                aria-label="Search Radius"
                value={maxRadiusKm}
                onChange={(e) => setMaxRadiusKm(Number(e.target.value))}
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer"
              >
                <option value={5}>5 km (Immediate Hingna)</option>
                <option value={15}>15 km (Hingna + Central Ave)</option>
                <option value={35}>35 km (Hingna–MIHAN–Butibori)</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
              <select
                aria-label="Category Filter"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as PartCategory | "ALL")
                }
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
              <select
                aria-label="Sort Results"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as "BEST_MATCH" | "NEAREST" | "LOWEST_PRICE")
                }
                className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer"
              >
                <option value="BEST_MATCH">Best Match</option>
                <option value="NEAREST">Nearest First</option>
                <option value="LOWEST_PRICE">Lowest Price</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setBorrowableOnly((v) => !v)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                borrowableOnly
                  ? "border-amber-500 bg-amber-50 text-amber-900"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Borrowable Only
            </button>
          </div>
        </div>

        {/* Quick SOS Query Pills + Spec Parser Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick SOS:
            </span>
            {QUICK_SOS_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuery(q)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  query.toLowerCase() === q.toLowerCase()
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          {baseSpecCode && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
              <ShieldAlert className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                Checking size <strong>{baseSpecCode}</strong>
                {partNumberClean ? ` (${partNumberClean})` : ""} — wrong sizes won&apos;t show up
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Split View: Results List + Nagpur Leaflet Radar Map */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-slate-800">
              {results.length} Matching Spares Found Within {maxRadiusKm} km
            </h2>
            <span className="text-xs text-slate-500">
              Sorted by Match Safety → Score → Distance
            </span>
          </div>

          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No matching spares found within {maxRadiusKm} km.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try expanding your radius to 35 km (Hingna–MIHAN–Butibori) or clearing the
                category filter.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {results.map((res) => (
                <PartResultCard
                  key={res.item.id}
                  result={res}
                  isSelected={selectedItemId === res.item.id}
                  isOwnFacility={res.facility.id === activeFacility.id}
                  onSelect={() => setSelectedItemId(res.item.id)}
                  onRequestPart={() => setModalTarget(res)}
                />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-28 space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-slate-800">
                Nagpur MIDC Radar Map
              </h2>
              <span className="text-xs text-slate-500">Click pin to inspect</span>
            </div>
            <NagpurMap
              callerFacility={activeFacility}
              results={results}
              maxRadiusKm={maxRadiusKm}
              selectedItemId={selectedItemId}
              onSelectResult={(id) => setSelectedItemId(id)}
            />
          </div>
        </div>
      </div>

      {/* Request Emergency Part Modal */}
      {modalTarget && (
        <RequestPartModal
          result={modalTarget}
          onClose={() => setModalTarget(null)}
          onSuccess={(voucherCode) => {
            setModalTarget(null);
            setCreatedVoucher(voucherCode);
          }}
        />
      )}
    </div>
  );
}
