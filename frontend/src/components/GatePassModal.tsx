"use client";

import { useState } from "react";
import { Check, CheckCircle2, Copy, MapPin, MessageCircle, Printer, QrCode, ShieldCheck, X } from "lucide-react";
import { Facility, Requisition } from "@/lib/types";

interface GatePassModalProps {
  requisition: Requisition | null;
  requester: Facility | undefined;
  supplier: Facility | undefined;
  onClose: () => void;
}

/**
 * Deterministic visual QR-style matrix generated from voucherCode for crisp offline/printable Gate-Pass display.
 */
function DeterministicQrSvg({ seed }: { seed: string }) {
  const size = 11;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  const cells: boolean[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) || (r < 3 && c >= size - 3) || (r >= size - 3 && c < 3);
      if (isCorner) {
        cells.push(true);
      } else {
        const bit = ((hash >> ((r * size + c) % 24)) ^ (r * 7 + c * 13)) & 1;
        cells.push(bit === 1);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-28 w-28 rounded-lg border border-slate-200 bg-white p-1.5"
      shapeRendering="crispEdges"
    >
      {cells.map((filled, idx) =>
        filled ? (
          <rect
            key={idx}
            x={idx % size}
            y={Math.floor(idx / size)}
            width={1}
            height={1}
            fill="#0f172a"
          />
        ) : null
      )}
    </svg>
  );
}

export function GatePassModal({
  requisition,
  requester,
  supplier,
  onClose,
}: GatePassModalProps) {
  const [copied, setCopied] = useState(false);

  if (!requisition) return null;

  const handleCopyOtp = async () => {
    try {
      await navigator.clipboard.writeText(requisition.gatePassOtp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const mapsLink = supplier
    ? `https://www.google.com/maps/search/?api=1&query=${supplier.lat},${supplier.lng}`
    : "";

  const whatsappDispatchUrl = `https://wa.me/?text=${encodeURIComponent(
    `PartMesh Nagpur Gate-Pass ${requisition.voucherCode}\nPart: ${requisition.itemName} (Qty: ${requisition.quantityRequested})\nPickup From: ${supplier?.name} (${supplier?.address})\nMaps: ${mapsLink}\nSecurity Gate-Pass OTP: ${requisition.gatePassOtp}`
  )}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-slate-950 px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold">Digital Security Gate-Pass</h2>
              <p className="font-mono text-[11px] text-amber-300">
                {requisition.voucherCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <DeterministicQrSvg seed={requisition.voucherCode} />
            <div className="flex-1 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                6-Digit Handover OTP
              </div>
              <div className="flex items-center gap-2">
                <div className="font-mono text-2xl font-extrabold tracking-widest text-slate-950">
                  {requisition.gatePassOtp}
                </div>
                <button
                  type="button"
                  onClick={handleCopyOtp}
                  title="Copy 6-digit OTP"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <div className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                <ShieldCheck className="h-3 w-3" />
                {requisition.fulfillmentType === "BORROW_REPLACE"
                  ? "7-Day Borrow Voucher"
                  : "Paid / Invoice"}
              </div>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-700">
            <div>
              <span className="font-semibold text-slate-500">Part:</span>{" "}
              <strong className="text-slate-900">{requisition.itemName}</strong> (Qty:{" "}
              {requisition.quantityRequested})
            </div>
            <div>
              <span className="font-semibold text-slate-500">Requester:</span>{" "}
              {requester?.name}
            </div>
            <div>
              <span className="font-semibold text-slate-500">Pickup Gate:</span>{" "}
              {supplier?.name} — {supplier?.address}
            </div>
            {requisition.replacementDueDate && (
              <div>
                <span className="font-semibold text-slate-500">
                  Replacement Due:
                </span>{" "}
                {new Date(requisition.replacementDueDate).toLocaleDateString("en-IN")}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <a
              href={mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              Open Maps Pin
            </a>
            <a
              href={whatsappDispatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Runner
            </a>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print Pass
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
