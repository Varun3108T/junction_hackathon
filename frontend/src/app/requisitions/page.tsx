"use client";

import { useMemo, useState } from "react";
import {
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  KeyRound,
  QrCode,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { usePartMesh } from "@/context/PartMeshContext";
import { Requisition } from "@/lib/types";
import { GatePassModal } from "@/components/GatePassModal";

export default function RequisitionsPage() {
  const {
    activeFacility,
    facilities,
    requisitions,
    setActiveFacilityId,
    approveAndReserveRequisition,
    verifyGatePassOtp,
    cancelRequisition,
    totalHoursSaved,
    totalLossPreventedInr,
  } = usePartMesh();

  const [viewMode, setViewMode] = useState<"MY_FACILITY" | "ALL_NETWORK">("MY_FACILITY");
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [gatePassTarget, setGatePassTarget] = useState<Requisition | null>(null);

  const facilityMap = useMemo(
    () => new Map(facilities.map((f) => [f.id, f])),
    [facilities]
  );

  const visibleRequisitions = useMemo(() => {
    if (viewMode === "ALL_NETWORK") return requisitions;
    return requisitions.filter(
      (r) =>
        r.requesterFacilityId === activeFacility.id ||
        r.supplierFacilityId === activeFacility.id
    );
  }, [requisitions, viewMode, activeFacility.id]);

  const handleApprove = (reqId: string) => {
    const res = approveAndReserveRequisition(reqId);
    if (res.ok) {
      setFeedback({
        type: "success",
        text: "Stock atomically reserved! Digital Gate-Pass is now active for pickup.",
      });
    } else {
      setFeedback({ type: "error", text: res.error || "Failed to approve." });
    }
  };

  const handleVerifyOtp = (reqId: string) => {
    const code = otpInputs[reqId] || "";
    const res = verifyGatePassOtp(reqId, code);
    if (res.ok) {
      setFeedback({
        type: "success",
        text: "Gate-Pass OTP verified! Handover complete and Downtime Saved counter updated.",
      });
    } else {
      setFeedback({ type: "error", text: res.error || "OTP verification failed." });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Impact Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Pickups, Vouchers &amp; Gate-Pass Handover
              </h1>
              <p className="mt-0.5 text-xs text-slate-600">
                Logged in as <strong>{activeFacility.name}</strong>. Confirm incoming
                requests to hold stock for a neighbour, or enter the 6-digit OTP when
                their runner arrives at your gate.
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setViewMode("MY_FACILITY")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  viewMode === "MY_FACILITY"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                My Facility
              </button>
              <button
                type="button"
                onClick={() => setViewMode("ALL_NETWORK")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  viewMode === "ALL_NETWORK"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                All Mesh ({requisitions.length})
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-2xl border border-emerald-800/40 bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 p-5 text-white shadow-sm lg:col-span-4">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            <Clock className="h-4 w-4" />
            Live Nagpur Impact
          </div>
          <div className="mt-2 flex items-baseline gap-3 tabular-nums">
            <span className="text-3xl font-bold tracking-tight text-white">
              {totalHoursSaved} hrs
            </span>
            <span className="text-sm font-semibold text-emerald-400">
              ₹{(totalLossPreventedInr / 100000).toFixed(2)}L Saved
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Requisition Cards */}
      {visibleRequisitions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No active vouchers for {activeFacility.name}.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Switch to &ldquo;All Mesh&rdquo; or request a spare part from the SOS Search
            page.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleRequisitions.map((req) => {
            const requester = facilityMap.get(req.requesterFacilityId);
            const supplier = facilityMap.get(req.supplierFacilityId);
            const isSupplier = req.supplierFacilityId === activeFacility.id;
            const isRequester = req.requesterFacilityId === activeFacility.id;

            const statusBadge =
              req.status === "REQUESTED"
                ? "bg-amber-100 text-amber-900 border-amber-200"
                : req.status === "APPROVED_RESERVED"
                ? "bg-sky-100 text-sky-900 border-sky-200"
                : req.status === "PICKED_UP"
                ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                : "bg-slate-100 text-slate-600 border-slate-200";

            return (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-slate-900">
                      {req.voucherCode}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge}`}
                    >
                      {req.status.replace("_", " ")}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {req.fulfillmentType === "BORROW_REPLACE"
                        ? "7-Day Borrow & Replace"
                        : "Direct Buy"}
                    </span>
                  </div>

                  <div className="text-xs font-semibold text-slate-600">
                    Impact:{" "}
                    <span className="text-emerald-700">
                      ~{req.estimatedHoursSaved} hrs / ₹
                      {(
                        (req.estimatedHoursSaved * req.estimatedHourlyLossInr) /
                        100000
                      ).toFixed(2)}
                      L
                    </span>
                  </div>
                </div>

                {/* 3-Stage Lifecycle Stepper */}
                {req.status !== "CANCELLED" && (
                  <div className="mt-2.5 flex items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-600" />
                      1. Requested
                    </span>
                    <div
                      className={`h-0.5 flex-1 ${
                        req.status === "APPROVED_RESERVED" || req.status === "PICKED_UP"
                          ? "bg-emerald-500"
                          : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        req.status === "APPROVED_RESERVED" || req.status === "PICKED_UP"
                          ? "text-emerald-700"
                          : "text-slate-400"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          req.status === "APPROVED_RESERVED" || req.status === "PICKED_UP"
                            ? "bg-emerald-600"
                            : "bg-slate-300"
                        }`}
                      />
                      2. Stock Reserved
                    </span>
                    <div
                      className={`h-0.5 flex-1 ${
                        req.status === "PICKED_UP" ? "bg-emerald-500" : "bg-slate-200"
                      }`}
                    />
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        req.status === "PICKED_UP" ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          req.status === "PICKED_UP" ? "bg-emerald-600" : "bg-slate-300"
                        }`}
                      />
                      3. Gate-Pass Picked Up
                    </span>
                  </div>
                )}

                <div className="mt-3 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900">
                      {req.itemName} × {req.quantityRequested}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        {requester?.name}
                      </span>
                      <ArrowRightLeft className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-semibold text-slate-800">
                        {supplier?.name}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span>Value: ₹{req.agreedAmountInr.toLocaleString("en-IN")}</span>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setGatePassTarget(req)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <QrCode className="h-3.5 w-3.5 text-amber-600" />
                      Gate-Pass & OTP
                    </button>

                    {/* If not currently acting as supplier, offer 1-click switch for demo */}
                    {!isSupplier &&
                      (req.status === "REQUESTED" ||
                        req.status === "APPROVED_RESERVED") &&
                      supplier && (
                        <button
                          type="button"
                          onClick={() => setActiveFacilityId(supplier.id)}
                          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                        >
                          Switch to {supplier.name.split(" ")[0]} to Process →
                        </button>
                      )}

                    {isSupplier && req.status === "REQUESTED" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprove(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Approve & Reserve Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelRequisition(req.id)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {isSupplier && req.status === "APPROVED_RESERVED" && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="relative">
                          <KeyRound className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            maxLength={6}
                            placeholder={`OTP (${req.gatePassOtp})`}
                            value={otpInputs[req.id] || ""}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            className="w-36 rounded-lg border border-slate-300 py-1.5 pl-8 pr-2 font-mono text-xs font-bold outline-none focus:border-amber-500"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setOtpInputs((prev) => ({
                              ...prev,
                              [req.id]: req.gatePassOtp,
                            }))
                          }
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Fill OTP
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyOtp(req.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          <Truck className="h-3.5 w-3.5 text-amber-400" />
                          Verify Handover
                        </button>
                      </div>
                    )}

                    {req.status === "PICKED_UP" && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Handed Over{isRequester ? " • Line Restored" : ""}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Digital Gate-Pass Modal */}
      {gatePassTarget && (
        <GatePassModal
          requisition={gatePassTarget}
          requester={facilityMap.get(gatePassTarget.requesterFacilityId)}
          supplier={facilityMap.get(gatePassTarget.supplierFacilityId)}
          onClose={() => setGatePassTarget(null)}
        />
      )}
    </div>
  );
}
