"use client";

import { AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import { ExchangeMode, PartCategory, StagedIngestItem } from "@/lib/types";

interface LedgerReviewTableProps {
  items: StagedIngestItem[];
  onChange: (updated: StagedIngestItem[]) => void;
  onPublish: () => void;
  facilityName: string;
}

const CATEGORIES: PartCategory[] = [
  "BEARING",
  "SENSOR",
  "BELT",
  "VALVE",
  "MOTOR",
  "ELECTRICAL",
  "OTHER",
];

export function LedgerReviewTable({
  items,
  onChange,
  onPublish,
  facilityName,
}: LedgerReviewTableProps) {
  if (items.length === 0) return null;

  const lowConfidenceCount = items.filter((i) => i.ocr_confidence < 0.8).length;

  const updateRow = <K extends keyof StagedIngestItem>(
    tempId: string,
    field: K,
    value: StagedIngestItem[K]
  ) => {
    onChange(
      items.map((row) =>
        row.tempId === tempId
          ? {
              ...row,
              [field]: value,
              // Mark reviewed if user edits a low-confidence row
              ocr_confidence: Math.max(row.ocr_confidence, 0.92),
            }
          : row
      )
    );
  };

  const removeRow = (tempId: string) => {
    onChange(items.filter((row) => row.tempId !== tempId));
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Human-in-the-Loop Verification Table ({items.length} items)
          </h2>
          <p className="text-xs text-slate-600">
            {lowConfidenceCount > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {lowConfidenceCount} low-confidence row(s) highlighted in yellow — verify before publishing.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                All extracted specs verified. Ready to publish to {facilityName}.
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {lowConfidenceCount > 0 && (
            <button
              type="button"
              onClick={() =>
                onChange(
                  items.map((row) => ({
                    ...row,
                    ocr_confidence: Math.max(row.ocr_confidence, 0.92),
                  }))
                )
              }
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Mark All Reviewed
            </button>
          )}
          <button
            type="button"
            onClick={onPublish}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            Publish {items.length} Parts to PartMesh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2.5">Confidence</th>
              <th className="px-3 py-2.5">Canonical Name</th>
              <th className="px-3 py-2.5">Category</th>
              <th className="px-3 py-2.5">Clean Code</th>
              <th className="px-3 py-2.5">Base Spec</th>
              <th className="px-3 py-2.5">Qty</th>
              <th className="px-3 py-2.5">Price (₹)</th>
              <th className="px-3 py-2.5">Mode</th>
              <th className="px-3 py-2.5 text-right">Drop</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((row) => {
              const isLowConf = row.ocr_confidence < 0.8;
              return (
                <tr
                  key={row.tempId}
                  className={isLowConf ? "bg-amber-50/90" : "bg-white hover:bg-slate-50"}
                >
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                        isLowConf
                          ? "bg-amber-200 text-amber-900"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {Math.round(row.ocr_confidence * 100)}%
                    </span>
                  </td>

                  <td className="px-3 py-2.5 min-w-[220px]">
                    <input
                      type="text"
                      value={row.canonical_name}
                      onChange={(e) =>
                        updateRow(row.tempId, "canonical_name", e.target.value)
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 outline-none focus:border-amber-500"
                    />
                    <div className="mt-1 truncate max-w-[240px] font-mono text-[10px] text-slate-500">
                      Raw: {row.raw_entry_text}
                    </div>
                  </td>

                  <td className="px-3 py-2.5">
                    <select
                      value={row.category}
                      onChange={(e) =>
                        updateRow(
                          row.tempId,
                          "category",
                          e.target.value as PartCategory
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      value={row.part_number_clean}
                      onChange={(e) =>
                        updateRow(
                          row.tempId,
                          "part_number_clean",
                          e.target.value.toUpperCase()
                        )
                      }
                      className={`w-24 rounded border px-2 py-1 font-mono text-xs font-bold uppercase outline-none ${
                        isLowConf
                          ? "border-amber-500 bg-white text-amber-950"
                          : "border-slate-300 bg-white text-slate-900"
                      }`}
                    />
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      value={row.base_spec_code}
                      onChange={(e) =>
                        updateRow(
                          row.tempId,
                          "base_spec_code",
                          e.target.value.toUpperCase()
                        )
                      }
                      className="w-20 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-bold uppercase text-slate-900 outline-none"
                    />
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      min={1}
                      value={row.quantity_available}
                      onChange={(e) =>
                        updateRow(
                          row.tempId,
                          "quantity_available",
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                      className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 outline-none"
                    />
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      min={0}
                      value={row.unit_price_inr}
                      onChange={(e) =>
                        updateRow(
                          row.tempId,
                          "unit_price_inr",
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 outline-none"
                    />
                  </td>

                  <td className="px-3 py-2.5">
                    <select
                      value={row.exchange_mode}
                      onChange={(e) =>
                        updateRow(
                          row.tempId,
                          "exchange_mode",
                          e.target.value as ExchangeMode
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 outline-none"
                    >
                      <option value="BOTH">Buy / Borrow</option>
                      <option value="BORROW_REPLACE">Borrow Only</option>
                      <option value="SELL_ONLY">Sell Only</option>
                    </select>
                  </td>

                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => removeRow(row.tempId)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Remove row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
