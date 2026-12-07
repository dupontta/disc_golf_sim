/**
 * Minimal RFC-4180 CSV parser supporting quoted commas and escaped quotes ("").
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v.length > 0)) rows.push(row);
  }

  return rows;
}

export interface ParsedPdgaRecord {
  manufacturer: string;
  model: string;
  maxWeightGrams: number | null;
  diameterCm: number | null;
  heightCm: number | null;
  rimDepthCm: number | null;
  insideRimDiameterCm: number | null;
  rimThicknessCm: number | null;
  rimConfiguration: number | null;
  pdgaCertNumber: string | null;
  approvalDate: string | null;
}

function toNum(val: string | undefined): number | null {
  if (!val) return null;
  const n = Number.parseFloat(val);
  return Number.isFinite(n) ? n : null;
}

/**
 * Maps PDGA Approved Discs CSV rows into typed records using header matching
 * so minor column order changes on pdga.com won't break ingestion.
 */
export function parsePdgaCsv(csvText: string): ParsedPdgaRecord[] {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase());
  const col = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const idxMfg = col("manufacturer", "distributor");
  const idxModel = col("disc model", "model");
  const idxWeight = col("max weight");
  const idxDiam = col("diameter");
  const idxHeight = col("height");
  const idxRimDepth = col("rim depth");
  const idxInsideDiam = col("inside rim diameter");
  const idxRimThick = col("rim thickness");
  const idxRimCfg = col("rim configuration");
  const idxCert = col("certification number", "cert");
  const idxApproved = col("approved date", "approval");

  if (idxMfg === -1 || idxModel === -1) {
    throw new Error("CSV is missing required Manufacturer or Disc Model headers");
  }

  const out: ParsedPdgaRecord[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const manufacturer = r[idxMfg] ?? "";
    const model = r[idxModel] ?? "";
    if (!manufacturer || !model) continue;

    out.push({
      manufacturer,
      model,
      maxWeightGrams: idxWeight >= 0 ? toNum(r[idxWeight]) : null,
      diameterCm: idxDiam >= 0 ? toNum(r[idxDiam]) : null,
      heightCm: idxHeight >= 0 ? toNum(r[idxHeight]) : null,
      rimDepthCm: idxRimDepth >= 0 ? toNum(r[idxRimDepth]) : null,
      insideRimDiameterCm: idxInsideDiam >= 0 ? toNum(r[idxInsideDiam]) : null,
      rimThicknessCm: idxRimThick >= 0 ? toNum(r[idxRimThick]) : null,
      rimConfiguration: idxRimCfg >= 0 ? toNum(r[idxRimCfg]) : null,
      pdgaCertNumber: idxCert >= 0 ? r[idxCert] || null : null,
      approvalDate: idxApproved >= 0 ? r[idxApproved] || null : null,
    });
  }

  return out;
}
