"use client";

import Link from "next/link";
import { useState } from "react";
import * as XLSX from "xlsx";
import {
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  MessageSquareText,
  Sparkles,
  Upload,
} from "lucide-react";
import { usePartMesh } from "@/context/PartMeshContext";
import {
  extractPartCodes,
  inferCategory,
  inferManufacturer,
  parseQuickShorthand,
} from "@/lib/part-normalizer";
import { SAMPLE_LEDGER_PRESETS } from "@/lib/seed-data";
import { SourceChannel, StagedIngestItem } from "@/lib/types";
import { LedgerReviewTable } from "@/components/LedgerReviewTable";

type IngestTab = "LEDGER_OCR" | "SPREADSHEET" | "MANUAL";

export default function IngestStockPage() {
  const { activeFacility, publishIngestedItems } = usePartMesh();
  const [activeTab, setActiveTab] = useState<IngestTab>("LEDGER_OCR");
  const [stagedItems, setStagedItems] = useState<StagedIngestItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [shorthandText, setShorthandText] = useState(
    "skf 6205zz 4pc Rs 420, fenner belt spa1250 2pc Rs 340, omron prox sensor e2e-x5me1 1pc Rs 1450"
  );
  const [publishedCount, setPublishedCount] = useState<number | null>(null);

  const handleLoadSamplePreset = (presetId: string) => {
    const preset = SAMPLE_LEDGER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPublishedCount(null);
    setUploadedPreviewUrl(null);
    setActivePresetId(preset.id);
    setIsProcessing(true);

    setTimeout(() => {
      setStagedItems(preset.extractedItems.map((item) => ({ ...item })));
      setIsProcessing(false);
    }, 650);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPublishedCount(null);
    setActivePresetId(null);
    const objectUrl = URL.createObjectURL(file);
    setUploadedPreviewUrl(objectUrl);
    setIsProcessing(true);

    // Simulate Vision LLM structured extraction on uploaded register photo
    setTimeout(() => {
      setStagedItems(
        SAMPLE_LEDGER_PRESETS[0].extractedItems.map((item, idx) => ({
          ...item,
          tempId: `upload-${Date.now()}-${idx}`,
        }))
      );
      setIsProcessing(false);
    }, 1000);
  };

  const handleSpreadsheetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPublishedCount(null);
    setIsProcessing(true);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

      const parsed: StagedIngestItem[] = rows.slice(0, 25).map((row, idx) => {
        const entries = Object.entries(row);
        const rawText = entries.map(([k, v]) => `${k}: ${v}`).join(" | ");

        // Flexible column header matching ("Particulars", "Item Desc", "Maal", "Name", etc.)
        const descKey =
          entries.find(([k]) =>
            /part|desc|item|maal|name|material/i.test(k)
          )?.[1] || entries[0]?.[1];
        const qtyKey = entries.find(([k]) =>
          /qty|bal|stock|count|nos|pc/i.test(k)
        )?.[1];
        const priceKey = entries.find(([k]) =>
          /price|rate|amt|inr|rs|cost/i.test(k)
        )?.[1];

        const descStr = String(descKey ?? `Imported Row ${idx + 1}`);
        const { partNumberClean, baseSpecCode } = extractPartCodes(descStr);

        return {
          tempId: `xlsx-${Date.now()}-${idx}`,
          raw_entry_text: rawText,
          canonical_name: descStr,
          category: inferCategory(descStr),
          manufacturer: inferManufacturer(descStr),
          part_number_clean: partNumberClean || "",
          base_spec_code: baseSpecCode || "",
          quantity_available: Math.max(1, Number(qtyKey) || 1),
          unit_price_inr: Math.max(0, Number(priceKey) || 500),
          ocr_confidence: partNumberClean ? 0.95 : 0.74,
          exchange_mode: "BOTH",
          condition: "SURPLUS_UNUSED",
        };
      });

      setStagedItems(parsed);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLoadSampleExcel = () => {
    setPublishedCount(null);
    setStagedItems([
      {
        tempId: `xlsx-sample-1`,
        raw_entry_text: "Particulars: SKF 6205-ZZ Bearing | Balance Qty: 4 | Rate: 425",
        canonical_name: "SKF 6205-ZZ Deep Groove Ball Bearing",
        category: "BEARING",
        manufacturer: "SKF",
        part_number_clean: "6205ZZ",
        base_spec_code: "6205",
        quantity_available: 4,
        unit_price_inr: 425,
        ocr_confidence: 0.98,
        exchange_mode: "BOTH",
        condition: "SURPLUS_UNUSED",
      },
      {
        tempId: `xlsx-sample-2`,
        raw_entry_text: "Particulars: Fenner V-Belt SPA1250 | Balance Qty: 3 | Rate: 340",
        canonical_name: "Fenner SPA 1250 Wedge V-Belt",
        category: "BELT",
        manufacturer: "Fenner",
        part_number_clean: "SPA1250",
        base_spec_code: "SPA1250",
        quantity_available: 3,
        unit_price_inr: 340,
        ocr_confidence: 0.96,
        exchange_mode: "BOTH",
        condition: "NEW",
      },
      {
        tempId: `xlsx-sample-3`,
        raw_entry_text: "Particulars: Prox Sensor M18 24V | Balance Qty: 2 | Rate: 1300",
        canonical_name: "Inductive Proximity Sensor M18 PNP NO",
        category: "SENSOR",
        manufacturer: "Omron",
        part_number_clean: "M18PNPNO",
        base_spec_code: "M18",
        quantity_available: 2,
        unit_price_inr: 1300,
        ocr_confidence: 0.76,
        exchange_mode: "BORROW_REPLACE",
        condition: "SURPLUS_UNUSED",
      },
    ]);
  };

  const handleDownloadSampleExcel = () => {
    const rows = [
      { Particulars: "SKF 6205-ZZ Bearing", "Balance Qty": 4, Rate: 425 },
      { Particulars: "Fenner V-Belt SPA1250", "Balance Qty": 3, Rate: 340 },
      { Particulars: "Prox Sensor M18 24V", "Balance Qty": 2, Rate: 1300 },
    ];
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "StoreStock");
    XLSX.writeFile(wb, "partmesh-nagpur-sample-stock.xlsx");
  };

  const handleParseShorthand = () => {
    setPublishedCount(null);
    setStagedItems(parseQuickShorthand(shorthandText));
  };

  const handlePublish = () => {
    const channel: SourceChannel = activeTab;
    const count = publishIngestedItems(stagedItems, channel);
    setPublishedCount(count);
    setStagedItems([]);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Add Spare Parts from Your Store
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              Adding stock for{" "}
              <strong className="text-slate-900">{activeFacility.name}</strong> (
              {activeFacility.clusterZone}). Snap a photo of your paper register, drop
              any Excel sheet, or paste a quick WhatsApp list.
            </p>
          </div>
          <Link
            href="/"
            className="self-start rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:self-center"
          >
            ← Back to Part Search
          </Link>
        </div>

        {/* 3-Step Pipeline Indicator */}
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] text-white">
              1
            </span>
            Select Source
          </span>
          <span className="text-slate-400">→</span>
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              stagedItems.length > 0 ? "text-amber-700" : "text-slate-500"
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                stagedItems.length > 0
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              2
            </span>
            Verify Low-Confidence Cells
          </span>
          <span className="text-slate-400">→</span>
          <span
            className={`inline-flex items-center gap-1.5 font-bold ${
              publishedCount !== null ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                publishedCount !== null
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              3
            </span>
            Publish Live to Mesh
          </span>
        </div>

        {/* 3 Ingestion Tabs */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab("LEDGER_OCR");
              setStagedItems([]);
            }}
            className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
              activeTab === "LEDGER_OCR"
                ? "border-amber-500 bg-amber-50 ring-2 ring-amber-500/20"
                : "border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Camera className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                1. Handwritten Register Photo
              </div>
              <div className="text-[11px] text-slate-500">
                Vision OCR + 1-click sample ledgers
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("SPREADSHEET");
              setStagedItems([]);
            }}
            className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
              activeTab === "SPREADSHEET"
                ? "border-amber-500 bg-amber-50 ring-2 ring-amber-500/20"
                : "border-slate-200 hover:bg-slate-50"
            }`}
          >
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                2. Messy Excel / CSV Upload
              </div>
              <div className="text-[11px] text-slate-500">
                Auto-maps arbitrary columns
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("MANUAL");
              setStagedItems([]);
            }}
            className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition ${
              activeTab === "MANUAL"
                ? "border-amber-500 bg-amber-50 ring-2 ring-amber-500/20"
                : "border-slate-200 hover:bg-slate-50"
            }`}
          >
            <MessageSquareText className="h-5 w-5 shrink-0 text-sky-600" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                3. WhatsApp Shorthand Paste
              </div>
              <div className="text-[11px] text-slate-500">
                Instant regex + spec code parser
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Published Confirmation */}
      {publishedCount !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span>
              Published <strong>{publishedCount} spare parts</strong> to{" "}
              <strong>{activeFacility.name}</strong>. They are now live on the Nagpur SOS
              search!
            </span>
          </div>
          <Link
            href="/"
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
          >
            Search Live Mesh →
          </Link>
        </div>
      )}

      {/* Tab Content */}
      {activeTab === "LEDGER_OCR" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <h2 className="text-sm font-bold text-slate-900">
              Upload Paper Register Photo
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Snap a smartphone photo of a handwritten maintenance register.
            </p>

            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-amber-500 hover:bg-amber-50/30">
              <Upload className="h-7 w-7 text-slate-400" />
              <span className="mt-2 text-xs font-bold text-slate-700">
                Click to upload register photo (JPG / PNG)
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">
                Extracts part codes, quantities & prices automatically
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

            {uploadedPreviewUrl && (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={uploadedPreviewUrl}
                  alt="Uploaded stock register"
                  className="max-h-44 w-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">
                1-Click Sample Handwritten Registers (For Live Demo)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Test Vision OCR extraction with realistic Nagpur factory register pages.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SAMPLE_LEDGER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleLoadSamplePreset(preset.id)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    activePresetId === preset.id
                      ? "border-amber-500 bg-amber-50"
                      : "border-slate-200 bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">
                    {preset.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">
                    {preset.subtitle}
                  </div>
                  <div className="mt-2 rounded bg-white p-2 font-mono text-[10px] leading-relaxed text-slate-600 border border-slate-200">
                    {preset.imagePreviewLines.map((line, i) => (
                      <div key={i} className="truncate">
                        {line}
                      </div>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "SPREADSHEET" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Upload Any Excel (.xlsx) or CSV File
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Parsed directly in-browser using SheetJS — works even if columns are named
                &ldquo;Particulars&rdquo;, &ldquo;Maal&rdquo;, or &ldquo;Balance Qty&rdquo;.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start">
              <button
                type="button"
                onClick={handleDownloadSampleExcel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample .xlsx
              </button>
              <button
                type="button"
                onClick={handleLoadSampleExcel}
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                Load Sample Messy Excel Rows
              </button>
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30">
            <FileSpreadsheet className="h-8 w-8 text-emerald-600" />
            <span className="mt-2 text-xs font-bold text-slate-700">
              Drop or click to select .xlsx / .xls / .csv file
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleSpreadsheetUpload}
              className="hidden"
            />
          </label>
        </div>
      )}

      {activeTab === "MANUAL" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              WhatsApp-Style Quick Shorthand Paste
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Paste comma- or newline-separated storekeeper messages. Spec codes and
              quantities are extracted automatically.
            </p>
          </div>

          <textarea
            rows={4}
            value={shorthandText}
            onChange={(e) => setShorthandText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 outline-none focus:border-amber-500 focus:bg-white"
          />

          <button
            type="button"
            onClick={handleParseShorthand}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            Parse Shorthand into Review Table
          </button>
        </div>
      )}

      {/* Loading Indicator */}
      {isProcessing && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-slate-700 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
          Extracting part codes, quantities & confidence scores...
        </div>
      )}

      {/* Editable Review Table */}
      {!isProcessing && (
        <LedgerReviewTable
          items={stagedItems}
          onChange={setStagedItems}
          onPublish={handlePublish}
          facilityName={activeFacility.name}
        />
      )}
    </div>
  );
}
