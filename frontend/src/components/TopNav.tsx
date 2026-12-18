"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardCheck,
  Clock,
  FileSpreadsheet,
  RotateCcw,
  Search,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { usePartMesh } from "@/context/PartMeshContext";

function formatInrLakhs(amount: number): string {
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)}L`;
  }
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function TopNav() {
  const pathname = usePathname();
  const {
    facilities,
    activeFacility,
    setActiveFacilityId,
    incomingPendingCount,
    totalHoursSaved,
    totalLossPreventedInr,
    resetDemoData,
  } = usePartMesh();

  const navItems = [
    { href: "/", label: "SOS Part Search", icon: Search },
    { href: "/ingest", label: "Snap-to-Stock Ingest", icon: FileSpreadsheet },
    {
      href: "/requisitions",
      label: "Vouchers & Gate-Pass",
      icon: ClipboardCheck,
      badge: incomingPendingCount,
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-slate-950/95 text-white shadow-sm backdrop-blur-md">
      {/* Live Nagpur Impact Ticker */}
      <div className="border-b border-slate-800/80 bg-slate-900/90 px-4 py-1.5 text-[11px]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-medium tracking-wide text-amber-300">
              NAGPUR INDUSTRIAL MESH
            </span>
            <span className="hidden text-slate-500 sm:inline">•</span>
            <span className="hidden text-slate-400 sm:inline">
              MIDC Hingna • Butibori • MIHAN SEZ • Uppalwadi
            </span>
          </div>
          <div className="flex items-center gap-4 text-slate-300 tabular-nums">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              Downtime Saved:{" "}
              <strong className="font-mono font-semibold text-emerald-400">
                {totalHoursSaved} hrs
              </strong>
            </span>
            <span className="hidden text-slate-700 sm:inline">|</span>
            <span className="hidden sm:inline">
              Loss Prevented:{" "}
              <strong className="font-mono font-semibold text-emerald-400">
                {formatInrLakhs(totalLossPreventedInr)}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main Nav + Judge Demo Facility Switcher */}
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-slate-950 shadow-sm">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold tracking-tight text-white">
                  PartMesh
                </span>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  Nagpur
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Hyperlocal Spare-Part Mesh
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={resetDemoData}
            title="Reset demo state"
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap items-center gap-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-amber-500 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                      active
                        ? "bg-slate-950 text-amber-400"
                        : "bg-red-600 text-white"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Judge 1-Click Facility Switcher */}
        <div className="flex items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5">
            <Building2 className="h-4 w-4 shrink-0 text-amber-400" />
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Facility (Demo Switcher)
              </span>
              <select
                aria-label="Switch Active Facility"
                value={activeFacility.id}
                onChange={(e) => setActiveFacilityId(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
              >
                {facilities.map((fac) => (
                  <option
                    key={fac.id}
                    value={fac.id}
                    className="bg-slate-900 text-white"
                  >
                    {fac.name} ({fac.facilityType} • {fac.clusterZone})
                  </option>
                ))}
              </select>
            </div>
            {activeFacility.isVerified && (
              <span title={`Verified: ${activeFacility.udyamOrGst}`}>
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={resetDemoData}
            title="Reset demo data to initial seed"
            className="hidden items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white lg:flex"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>
    </header>
  );
}
