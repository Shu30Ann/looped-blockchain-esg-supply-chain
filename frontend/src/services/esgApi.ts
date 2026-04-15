import type {
  AppData,
  ReportSubmission,
  ReportSubmissionInput,
  ReportStatus,
  SnapshotMetrics,
  ReportVerificationStatus,
  SupplierAccess,
  SupplierAccessInput,
  UserRole,
} from "../types";
import { hashReportPayload } from "../lib/reportHash";
import { getReportAnchorPublic } from "../lib/dcai";

// This service is the off-chain source of truth for full report content.
// It loads and saves report fields in Supabase with localStorage fallback,
// while the blockchain only stores the report hash proof.
const STORAGE_KEY = "esg-supply-chain-data-v1";
const SUPABASE_ERROR_KEY = "esg-supply-chain-supabase-error";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "") ?? "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";
const PINATA_GATEWAY = (import.meta.env.VITE_PINATA_GATEWAY || "https://gateway.pinata.cloud/ipfs").replace(/\/$/, "");
const COMPANY_WALLETS: string[] = (import.meta.env.VITE_COMPANY_WALLETS ?? "")
  .split(",")
  .map((wallet: string) => wallet.trim().toLowerCase())
  .filter((wallet: string): wallet is string => Boolean(wallet));

function normalizeWallet(address: string) {
  return address.trim().toLowerCase();
}

function createId(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function createEmptyData(): AppData {
  return {
    companyWallets: Array.from(new Set<string>(COMPANY_WALLETS)),
    suppliers: [],
    reports: [],
  };
}

function readLocalData(): AppData {
  const raw = window.localStorage.getItem(STORAGE_KEY);

  if (!raw) {
    const seed = createEmptyData();
    writeLocalData(seed);
    return seed;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      companyWallets: Array.from(
        new Set<string>([...(parsed.companyWallets ?? []).map(normalizeWallet), ...COMPANY_WALLETS]),
      ),
      suppliers: parsed.suppliers ?? [],
      reports: parsed.reports ?? [],
    };
  } catch {
    const seed = createEmptyData();
    writeLocalData(seed);
    return seed;
  }
}

function writeLocalData(data: AppData) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function setSupabaseError(message: string) {
  window.localStorage.setItem(SUPABASE_ERROR_KEY, message);
  console.warn(`[Supabase fallback] ${message}`);
}

function clearSupabaseError() {
  window.localStorage.removeItem(SUPABASE_ERROR_KEY);
}

function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

async function supabaseRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Supabase request failed: ${response.status} ${errorText}`.trim());
  }

  return (await response.json()) as T;
}

function mapSupplierRecord(record: Record<string, string | null>): SupplierAccess {
  return {
    id: String(record.id ?? ""),
    walletAddress: normalizeWallet(String(record.wallet_address ?? "")),
    supplierName: String(record.supplier_name ?? ""),
    accessNote: record.access_note ?? "",
    createdAt: String(record.created_at ?? ""),
  };
}

function mapReportRecord(record: Record<string, string | null>): ReportSubmission {
  return {
    id: String(record.id ?? ""),
    walletAddress: normalizeWallet(String(record.wallet_address ?? "")),
    supplierName: String(record.supplier_name ?? ""),
    reportingPeriod: String(record.reporting_period ?? ""),
    supplierEmissions: String(record.supplier_emissions ?? ""),
    supplierCertificate: String(record.supplier_certificate ?? ""),
    manufacturerEmissions: String(record.manufacturer_emissions ?? ""),
    manufacturerEnergy: String(record.manufacturer_energy ?? ""),
    manufacturerRenewable: String(record.manufacturer_renewable ?? ""),
    logisticsFuel: String(record.logistics_fuel ?? ""),
    logisticsDistance: String(record.logistics_distance ?? ""),
    logisticsWeight: String(record.logistics_weight ?? ""),
    reportHash: record.report_hash ?? undefined,
    reportCid: record.report_cid ?? undefined,
    reportUrl: record.report_url ?? undefined,
    evidenceCid: record.evidence_cid ?? undefined,
    evidenceUrl: record.evidence_url ?? undefined,
    evidenceFileName: record.evidence_file_name ?? undefined,
    evidenceFileType: record.evidence_file_type ?? undefined,
    evidenceSize: record.evidence_size ? Number(record.evidence_size) : undefined,
    txHash: record.tx_hash ?? undefined,
    chainSubmittedAt: record.chain_submitted_at ?? undefined,
    dataSource: "supabase",
    status: (record.status as ReportStatus) ?? "Submitted",
    createdAt: String(record.created_at ?? ""),
  };
}

function toFiniteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function parseSnapshotMetrics(value: unknown): SnapshotMetrics | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const metrics = value as Record<string, unknown>;
  const breakdown = metrics.breakdown as Record<string, unknown> | undefined;
  const components = metrics.components as Record<string, unknown> | undefined;

  if (!breakdown || typeof breakdown !== "object" || !components || typeof components !== "object") {
    return undefined;
  }

  const totalTonnes = toFiniteNumber(metrics.totalTonnes);
  const score = toFiniteNumber(metrics.score);
  const scoringModel = typeof metrics.scoringModel === "string" ? metrics.scoringModel : undefined;
  const completeness = toFiniteNumber(breakdown.completeness);
  const emissions = toFiniteNumber(breakdown.emissions);
  const renewables = toFiniteNumber(breakdown.renewables);
  const dataQuality = toFiniteNumber(breakdown.dataQuality);
  const supplierEmissions = toFiniteNumber(components.supplierEmissions);
  const manufacturerProcessEmissions = toFiniteNumber(components.manufacturerProcessEmissions);
  const energyCo2Tonnes = toFiniteNumber(components.energyCo2Tonnes);
  const logisticsCo2Tonnes = toFiniteNumber(components.logisticsCo2Tonnes);

  if (
    totalTonnes === undefined ||
    score === undefined ||
    !scoringModel ||
    completeness === undefined ||
    emissions === undefined ||
    renewables === undefined ||
    dataQuality === undefined ||
    supplierEmissions === undefined ||
    manufacturerProcessEmissions === undefined ||
    energyCo2Tonnes === undefined ||
    logisticsCo2Tonnes === undefined
  ) {
    return undefined;
  }

  return {
    totalTonnes,
    score,
    scoringModel,
    breakdown: {
      completeness,
      emissions,
      renewables,
      dataQuality,
    },
    components: {
      supplierEmissions,
      manufacturerProcessEmissions,
      energyCo2Tonnes,
      logisticsCo2Tonnes,
    },
  };
}

function resolvePinataReportUrl(report: ReportSubmission): string | undefined {
  if (report.reportUrl) {
    return report.reportUrl;
  }

  if (!report.reportCid) {
    return undefined;
  }

  return `${PINATA_GATEWAY}/${report.reportCid}`;
}

async function hydrateReportFromPinata(report: ReportSubmission): Promise<ReportSubmission> {
  const reportUrl = resolvePinataReportUrl(report);

  if (!reportUrl) {
    return report;
  }

  try {
    const response = await fetch(reportUrl);

    if (!response.ok) {
      throw new Error(`Pinata fetch failed: ${response.status}`);
    }

    const snapshot = await response.json() as Partial<ReportSubmission>;
    const snapshotRecord = snapshot as Record<string, unknown>;
    const snapshotMetrics = parseSnapshotMetrics(snapshotRecord.snapshotMetrics);
    const evidence =
      snapshotRecord.evidence && typeof snapshotRecord.evidence === "object"
        ? (snapshotRecord.evidence as Record<string, unknown>)
        : undefined;

    return {
      ...report,
      reportUrl,
      walletAddress: normalizeWallet(String(snapshot.walletAddress ?? report.walletAddress)),
      supplierName: String(snapshot.supplierName ?? report.supplierName),
      reportingPeriod: String(snapshot.reportingPeriod ?? report.reportingPeriod),
      supplierEmissions: String(snapshot.supplierEmissions ?? report.supplierEmissions),
      supplierCertificate: String(snapshot.supplierCertificate ?? report.supplierCertificate),
      manufacturerEmissions: String(snapshot.manufacturerEmissions ?? report.manufacturerEmissions),
      manufacturerEnergy: String(snapshot.manufacturerEnergy ?? report.manufacturerEnergy),
      manufacturerRenewable: String(snapshot.manufacturerRenewable ?? report.manufacturerRenewable),
      logisticsFuel: String(snapshot.logisticsFuel ?? report.logisticsFuel),
      logisticsDistance: String(snapshot.logisticsDistance ?? report.logisticsDistance),
      logisticsWeight: String(snapshot.logisticsWeight ?? report.logisticsWeight),
      reportHash: snapshot.reportHash ? String(snapshot.reportHash) : report.reportHash,
      evidenceCid: evidence?.cid ? String(evidence.cid) : report.evidenceCid,
      evidenceUrl: evidence?.url ? String(evidence.url) : report.evidenceUrl,
      evidenceFileName: evidence?.fileName ? String(evidence.fileName) : report.evidenceFileName,
      evidenceFileType: evidence?.fileType ? String(evidence.fileType) : report.evidenceFileType,
      evidenceSize:
        typeof evidence?.size === "number" && Number.isFinite(evidence.size)
          ? evidence.size
          : report.evidenceSize,
      snapshotMetrics: snapshotMetrics ?? report.snapshotMetrics,
      dataSource: "pinata",
    };
  } catch {
    return report;
  }
}

async function enrichReportVerification(report: ReportSubmission): Promise<ReportSubmission> {
  if (!report.reportHash) {
    return { ...report, verificationStatus: "Pending" };
  }

  try {
    const anchor = await getReportAnchorPublic(report.reportHash);

    if (!anchor.exists) {
      return { ...report, verificationStatus: "Pending" };
    }

    const normalizedWallet = normalizeWallet(report.walletAddress);
    const normalizedAnchorSupplier = normalizeWallet(anchor.supplier);
    const verificationStatus: ReportVerificationStatus =
      normalizedWallet === normalizedAnchorSupplier ? "Anchored" : "Mismatch";

    return {
      ...report,
      anchoredBy: normalizedAnchorSupplier,
      chainSubmittedAt: report.chainSubmittedAt ?? new Date(anchor.submittedAt * 1000).toISOString(),
      verificationStatus,
    };
  } catch {
    return { ...report, verificationStatus: "Unavailable" };
  }
}

export async function getAppData(): Promise<AppData> {
  // Load full report records from Supabase/local storage, then enrich them
  // with on-chain hash verification data from DCAI.
  if (!isSupabaseConfigured()) {
    return readLocalData();
  }

  try {
    const [supplierRows, reportRows] = await Promise.all([
      supabaseRequest<Record<string, string | null>[]>(`supplier_access?select=*&order=created_at.desc`),
      supabaseRequest<Record<string, string | null>[]>(`report_submissions?select=*&order=created_at.desc`),
    ]);

    const reports = await Promise.all(
      reportRows.map(async (row) => enrichReportVerification(await hydrateReportFromPinata(mapReportRecord(row))))
    );

    const data: AppData = {
      companyWallets: Array.from(new Set<string>(COMPANY_WALLETS)),
      suppliers: supplierRows.map(mapSupplierRecord),
      reports,
    };

    clearSupabaseError();
    writeLocalData(data);
    return data;
  } catch (error) {
    const fetchError = error as Error;
    setSupabaseError(fetchError.message || "Unable to load data from Supabase.");
    return readLocalData();
  }
}

export async function createSupplierAccess(input: SupplierAccessInput): Promise<SupplierAccess> {
  const payload: SupplierAccess = {
    id: createId("supplier"),
    walletAddress: normalizeWallet(input.walletAddress),
    supplierName: input.supplierName.trim(),
    accessNote: input.accessNote.trim(),
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    try {
      const [record] = await supabaseRequest<Record<string, string | null>[]>("supplier_access", {
        method: "POST",
        body: JSON.stringify([
          {
            wallet_address: payload.walletAddress,
            supplier_name: payload.supplierName,
            access_note: payload.accessNote,
          },
        ]),
      });

      const created = mapSupplierRecord(record);
      const current = readLocalData();
      clearSupabaseError();
      writeLocalData({ ...current, suppliers: [created, ...current.suppliers.filter((item) => item.id !== created.id)] });
      return created;
    } catch (error) {
      const saveError = error as Error;
      setSupabaseError(saveError.message || "Unable to save supplier access to Supabase.");
    }
  }

  const current = readLocalData();
  const next: AppData = {
    ...current,
    suppliers: [payload, ...current.suppliers.filter((item) => item.walletAddress !== payload.walletAddress)],
  };
  writeLocalData(next);
  return payload;
}

export async function createReportSubmission(input: ReportSubmissionInput): Promise<ReportSubmission> {
  // The full ESG report stays off-chain here. We only persist the generated
  // hash, tx hash, and related metadata alongside the report fields.
  const reportHash = input.reportHash ?? hashReportPayload(input);
  const payload: ReportSubmission = {
    id: createId("report"),
    walletAddress: normalizeWallet(input.walletAddress),
    supplierName: input.supplierName.trim(),
    reportingPeriod: input.reportingPeriod,
    supplierEmissions: input.supplierEmissions.trim(),
    supplierCertificate: input.supplierCertificate.trim(),
    manufacturerEmissions: input.manufacturerEmissions.trim(),
    manufacturerEnergy: input.manufacturerEnergy.trim(),
    manufacturerRenewable: input.manufacturerRenewable.trim(),
    logisticsFuel: input.logisticsFuel.trim(),
    logisticsDistance: input.logisticsDistance.trim(),
    logisticsWeight: input.logisticsWeight.trim(),
    reportHash,
    reportCid: input.reportCid?.trim() || undefined,
    reportUrl: input.reportUrl?.trim() || undefined,
    evidenceCid: input.evidenceCid?.trim() || undefined,
    evidenceUrl: input.evidenceUrl?.trim() || undefined,
    evidenceFileName: input.evidenceFileName?.trim() || undefined,
    evidenceFileType: input.evidenceFileType?.trim() || undefined,
    evidenceSize: input.evidenceSize,
    txHash: input.txHash?.trim() || undefined,
    chainSubmittedAt: input.chainSubmittedAt,
    verificationStatus: input.txHash ? "Anchored" : "Pending",
    status: input.status ?? "Submitted",
    createdAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    try {
      const [record] = await supabaseRequest<Record<string, string | null>[]>("report_submissions", {
        method: "POST",
        body: JSON.stringify([
          {
            wallet_address: payload.walletAddress,
            supplier_name: payload.supplierName,
            reporting_period: payload.reportingPeriod,
            supplier_emissions: payload.supplierEmissions,
            supplier_certificate: payload.supplierCertificate,
            manufacturer_emissions: payload.manufacturerEmissions,
            manufacturer_energy: payload.manufacturerEnergy,
            manufacturer_renewable: payload.manufacturerRenewable,
            logistics_fuel: payload.logisticsFuel,
            logistics_distance: payload.logisticsDistance,
            logistics_weight: payload.logisticsWeight,
            report_hash: payload.reportHash,
            report_cid: payload.reportCid,
            report_url: payload.reportUrl,
            evidence_cid: payload.evidenceCid,
            evidence_url: payload.evidenceUrl,
            evidence_file_name: payload.evidenceFileName,
            evidence_file_type: payload.evidenceFileType,
            evidence_size: payload.evidenceSize,
            tx_hash: payload.txHash,
            chain_submitted_at: payload.chainSubmittedAt,
            status: payload.status,
          },
        ]),
      });

      const created = mapReportRecord(record);
      const current = readLocalData();
      clearSupabaseError();
      writeLocalData({ ...current, reports: [created, ...current.reports] });
      return created;
    } catch (error) {
      const saveError = error as Error;
      setSupabaseError(saveError.message || "Unable to save report submission to Supabase.");
    }
  }

  const current = readLocalData();
  const next: AppData = {
    ...current,
    reports: [payload, ...current.reports],
  };
  writeLocalData(next);
  return payload;
}

export async function updateReportStatus(reportId: string, status: ReportStatus): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      await supabaseRequest<Record<string, string | null>[]>(
        `report_submissions?id=eq.${encodeURIComponent(reportId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );

      const current = readLocalData();
      writeLocalData({
        ...current,
        reports: current.reports.map((report) => (
          report.id === reportId ? { ...report, status } : report
        )),
      });
      clearSupabaseError();
      return;
    } catch (error) {
      const updateError = error as Error;
      setSupabaseError(updateError.message || "Unable to update report status in Supabase.");
    }
  }

  const current = readLocalData();
  writeLocalData({
    ...current,
    reports: current.reports.map((report) => (
      report.id === reportId ? { ...report, status } : report
    )),
  });
}

export function getRoleForWallet(data: AppData, walletAddress: string): UserRole | null {
  const normalizedAddress = normalizeWallet(walletAddress);

  if (data.companyWallets.includes(normalizedAddress)) {
    return "company";
  }

  if (data.suppliers.some((supplier) => supplier.walletAddress === normalizedAddress)) {
    return "supplier";
  }

  return null;
}

export function getStorageModeLabel() {
  return isSupabaseConfigured() ? "Supabase" : "Browser storage";
}

export function getLastSupabaseError() {
  return window.localStorage.getItem(SUPABASE_ERROR_KEY);
}
