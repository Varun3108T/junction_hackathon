"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Search,
  ShieldAlert,
  SlidersHorizontal,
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
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [modalTarget, setModalTarget] = useState<SearchResultItem | null>(null);
  const [createdVoucher, setCreatedVoucher] = useState<string | null>(null);

  const { partNumberClean, baseSpecCode } = useMemo(
    () => extractPartCodes(query),
    [query]
  );

  const results = useMemo(
    () =>
      runHybridPartSearch(inventory, facilities, {
        query,
        callerFacility: activeFacility,
        maxRadiusKm,
        categoryFilter,
      }),
    [inventory, facilities, query, activeFacility, maxRadiusKm, categoryFilter]
  );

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
                SOS Line-Down Spare Discovery
              </h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {activeFacility.clusterZone}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Searching from <strong>{activeFacility.name}</strong> (Lat{" "}
              {activeFacility.lat.toFixed(4)}, Lng {activeFacility.lng.toFixed(4)}) •{" "}
              {activeFacility.contactPerson}
            </p>
          </div>
        </div>

        <Link
          href="/ingest"
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 sm:self-center"
        >
          Upload Your Store Register / Excel
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Quick Mesh KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Verified Facilities
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {facilities.length}
            </span>
            <span className="text-xs font-medium text-emerald-700">MIDC Nodes</span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Live Spares Indexed
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {inventory.reduce((acc, i) => acc + i.quantityAvailable, 0)}
            </span>
            <span className="text-xs font-medium text-slate-500">
              across {inventory.length} SKUs
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Closest Match
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-2xl font-bold tracking-tight text-amber-600">
              {results.length > 0 ? `${results[0].distanceKm} km` : "—"}
            </span>
            <span className="text-xs font-medium text-slate-500">
              {results.length > 0 ? `~${results[0].etaMinutes} min` : "No match"}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Spec Safety Guard
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-emerald-700">
              Active
            </span>
            <span className="text-xs font-medium text-slate-500">
              Blocks Mismatch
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
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/20"
            />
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
                Spec Guard Active: Base <strong>{baseSpecCode}</strong>
                {partNumberClean ? ` (${partNumberClean})` : ""} — incompatible sizes blocked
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
