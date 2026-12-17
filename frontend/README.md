# PartMesh Nagpur — Frontend

Next.js App Router frontend for **PartMesh Nagpur** (*Problem Statement 2: The Missing Spare Part*).

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Implemented Frontend Flows
- **Emergency Line-Down Search (`/`)**: Hybrid spec-code + semantic search across MIDC Hingna, MIDC Butibori, MIHAN SEZ, and Central Ave with Exact vs. Compatible Substitute badges, dimension-mismatch blocking, and an interactive Leaflet Nagpur radar map.
- **Snap-to-Stock Ingestion (`/ingest`)**: 3-tab ingestion (Handwritten Ledger OCR with 1-click sample registers, real `.xlsx`/`.csv` upload via SheetJS, and WhatsApp-style shorthand paste) with an editable yellow-highlight confidence review table.
- **Peer Requisitions & Gate-Pass (`/requisitions`)**: Buy Now & 7-Day Borrow-and-Replace vouchers, atomic stock reservation, QR + 6-digit Security Gate-Pass OTP verification, WhatsApp dispatch link, and live Downtime Saved (Hours & ₹) counter.
- **Demo Role Switcher**: Instant facility switcher in the top bar so judges can test Requester Factory, Neighbouring Lender Factory, and Local Hingna Dealer flows in seconds.
