import { NormalizedTenderRecord } from '@tenderiq/types';

export interface SourceFetchOptions {
  since?: Date;
  limit?: number;
  apiKey?: string;
}

export interface ProcurementSourceAdapter {
  readonly code: string;
  readonly name: string;
  isConfigured(): boolean;
  fetchRecords(options?: SourceFetchOptions): Promise<NormalizedTenderRecord[]>;
}

/**
 * Parses authorized CSV content (UTF-8) into normalized tender records.
 * Expects header row with standard fields like referenceNumber, title, state, estimatedValue, etc.
 */
export function parseAuthorizedTenderCsv(csvText: string): NormalizedTenderRecord[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return [];
  }

  const parseCsvRow = (row: string): string[] => {
    const cols: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        if (inQuotes && row[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase().trim());
  const records: NormalizedTenderRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvRow(lines[i]);
    const rowMap: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rowMap[h] = values[idx] ?? '';
    });

    const referenceNumber = rowMap['referencenumber'] || rowMap['reference_number'] || rowMap['ref_no'];
    const title = rowMap['title'] || rowMap['tender_title'];
    if (!referenceNumber || !title) {
      continue;
    }

    const toNum = (v?: string): number | undefined => {
      if (!v) return undefined;
      const n = Number(v.replace(/[^0-9.-]/g, ''));
      return Number.isFinite(n) ? n : undefined;
    };

    records.push({
      externalTenderId: rowMap['externaltenderid'] || rowMap['external_id'] || referenceNumber,
      referenceNumber,
      title,
      description: rowMap['description'] || undefined,
      scopeOfWork: rowMap['scopeofwork'] || rowMap['scope'] || undefined,
      authorityName: rowMap['authorityname'] || rowMap['issuing_authority'] || undefined,
      departmentName: rowMap['departmentname'] || rowMap['department'] || undefined,
      tenderType: rowMap['tendertype'] || rowMap['tender_type'] || undefined,
      procurementMethod: rowMap['procurementmethod'] || undefined,
      categorySlug: rowMap['categoryslug'] || rowMap['category'] || undefined,
      state: rowMap['state'] || undefined,
      district: rowMap['district'] || undefined,
      location: rowMap['location'] || undefined,
      estimatedValue: toNum(rowMap['estimatedvalue'] || rowMap['estimated_value']),
      emdAmount: toNum(rowMap['emdamount'] || rowMap['emd']),
      tenderFee: toNum(rowMap['tenderfee'] || rowMap['tender_fee']),
      publicationDate: rowMap['publicationdate'] || rowMap['publication_date'] || undefined,
      closingDate: rowMap['closingdate'] || rowMap['closing_date'] || undefined,
      openingDate: rowMap['openingdate'] || rowMap['opening_date'] || undefined,
      officialSourceUrl: rowMap['officialsourceurl'] || rowMap['official_url'] || undefined,
      keywords: rowMap['keywords']
        ? rowMap['keywords'].split(/[;|]/).map((k) => k.trim()).filter(Boolean)
        : [],
      isDemo: rowMap['isdemo'] === 'true',
      rawPayload: rowMap,
    });
  }

  return records;
}

/**
 * Adapter for authorized B2B / licensed procurement data feeds.
 * Strictly requires an explicit PROCUREMENT_SOURCE_API_KEY and configured endpoint.
 */
export class AuthorizedPartnerApiAdapter implements ProcurementSourceAdapter {
  constructor(
    public readonly code: string,
    public readonly name: string,
    private readonly endpointUrl?: string,
    private readonly apiKey?: string,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.endpointUrl && this.apiKey);
  }

  async fetchRecords(): Promise<NormalizedTenderRecord[]> {
    if (!this.isConfigured()) {
      throw new Error(
        `Source ${this.code} is not configured with an authorized API endpoint and key. Use Manual Upload or CSV Import instead.`,
      );
    }
    const response = await fetch(this.endpointUrl!, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      throw new Error(`Authorized source ${this.code} returned HTTP ${response.status}`);
    }
    const json = (await response.json()) as { records?: NormalizedTenderRecord[] };
    return Array.isArray(json.records) ? json.records : [];
  }
}
