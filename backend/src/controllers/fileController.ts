import type {
  EvidenceUploadPayload,
  PinataEvidenceUploadResult,
  PinataUploadResult,
  ReportSnapshotPayload,
} from "../types/index.js";
import { processEvidenceUpload, processFileUpload } from "../services/fileService.js";

function toFiniteNumber(value: unknown, field: string) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid snapshotMetrics field: ${field}`);
  }
  return value;
}

function validateReportPayload(body: unknown): ReportSnapshotPayload {
  if (!body || typeof body !== "object") {
    throw new Error("Request body must be a report payload.");
  }

  const candidate = body as Record<string, unknown>;
  const requiredFields = [
    "walletAddress",
    "supplierName",
    "reportingPeriod",
    "supplierEmissions",
    "supplierCertificate",
    "manufacturerEmissions",
    "manufacturerEnergy",
    "manufacturerRenewable",
    "logisticsFuel",
    "logisticsDistance",
    "logisticsWeight",
    "reportHash",
  ] as const;

  for (const field of requiredFields) {
    if (typeof candidate[field] !== "string" || !String(candidate[field]).trim()) {
      throw new Error(`Missing required report field: ${field}`);
    }
  }

  let snapshotMetrics: ReportSnapshotPayload["snapshotMetrics"];
  if (candidate.snapshotMetrics !== undefined) {
    if (!candidate.snapshotMetrics || typeof candidate.snapshotMetrics !== "object") {
      throw new Error("Invalid snapshotMetrics payload.");
    }

    const metrics = candidate.snapshotMetrics as Record<string, unknown>;
    const breakdown = metrics.breakdown as Record<string, unknown> | undefined;
    const components = metrics.components as Record<string, unknown> | undefined;

    if (!breakdown || typeof breakdown !== "object") {
      throw new Error("Invalid snapshotMetrics breakdown payload.");
    }

    if (!components || typeof components !== "object") {
      throw new Error("Invalid snapshotMetrics components payload.");
    }

    if (typeof metrics.scoringModel !== "string" || !metrics.scoringModel.trim()) {
      throw new Error("Invalid snapshotMetrics field: scoringModel");
    }

    snapshotMetrics = {
      totalTonnes: toFiniteNumber(metrics.totalTonnes, "totalTonnes"),
      score: toFiniteNumber(metrics.score, "score"),
      scoringModel: String(metrics.scoringModel),
      breakdown: {
        completeness: toFiniteNumber(breakdown.completeness, "breakdown.completeness"),
        emissions: toFiniteNumber(breakdown.emissions, "breakdown.emissions"),
        renewables: toFiniteNumber(breakdown.renewables, "breakdown.renewables"),
        dataQuality: toFiniteNumber(breakdown.dataQuality, "breakdown.dataQuality"),
      },
      components: {
        supplierEmissions: toFiniteNumber(components.supplierEmissions, "components.supplierEmissions"),
        manufacturerProcessEmissions: toFiniteNumber(
          components.manufacturerProcessEmissions,
          "components.manufacturerProcessEmissions"
        ),
        energyCo2Tonnes: toFiniteNumber(components.energyCo2Tonnes, "components.energyCo2Tonnes"),
        logisticsCo2Tonnes: toFiniteNumber(components.logisticsCo2Tonnes, "components.logisticsCo2Tonnes"),
      },
    };
  }

  let evidence: ReportSnapshotPayload["evidence"];
  if (candidate.evidence !== undefined) {
    if (!candidate.evidence || typeof candidate.evidence !== "object") {
      throw new Error("Invalid evidence payload.");
    }

    const evidenceCandidate = candidate.evidence as Record<string, unknown>;
    const requiredEvidenceFields = ["cid", "url", "fileName", "fileType"] as const;

    for (const field of requiredEvidenceFields) {
      if (typeof evidenceCandidate[field] !== "string" || !String(evidenceCandidate[field]).trim()) {
        throw new Error(`Missing required evidence field: ${field}`);
      }
    }

    if (typeof evidenceCandidate.size !== "number" || !Number.isFinite(evidenceCandidate.size)) {
      throw new Error("Missing required evidence field: size");
    }

    evidence = {
      cid: String(evidenceCandidate.cid),
      url: String(evidenceCandidate.url),
      fileName: String(evidenceCandidate.fileName),
      fileType: String(evidenceCandidate.fileType),
      size: Number(evidenceCandidate.size),
    };
  }

  return {
    walletAddress: String(candidate.walletAddress),
    supplierName: String(candidate.supplierName),
    reportingPeriod: String(candidate.reportingPeriod),
    supplierEmissions: String(candidate.supplierEmissions),
    supplierCertificate: String(candidate.supplierCertificate),
    manufacturerEmissions: String(candidate.manufacturerEmissions),
    manufacturerEnergy: String(candidate.manufacturerEnergy),
    manufacturerRenewable: String(candidate.manufacturerRenewable),
    logisticsFuel: String(candidate.logisticsFuel),
    logisticsDistance: String(candidate.logisticsDistance),
    logisticsWeight: String(candidate.logisticsWeight),
    reportHash: String(candidate.reportHash),
    evidence,
    snapshotMetrics,
  };
}

export async function uploadEvidenceFile(body: unknown): Promise<PinataUploadResult> {
  const payload = validateReportPayload(body);
  return await processFileUpload(payload);
}

function validateEvidencePayload(body: unknown): EvidenceUploadPayload {
  if (!body || typeof body !== "object") {
    throw new Error("Request body must be an evidence payload.");
  }

  const candidate = body as Record<string, unknown>;
  const requiredFields = ["fileName", "fileType", "contentBase64"] as const;

  for (const field of requiredFields) {
    if (typeof candidate[field] !== "string" || !String(candidate[field]).trim()) {
      throw new Error(`Missing required evidence field: ${field}`);
    }
  }

  if (typeof candidate.size !== "number" || !Number.isFinite(candidate.size) || candidate.size <= 0) {
    throw new Error("Missing required evidence field: size");
  }

  return {
    fileName: String(candidate.fileName),
    fileType: String(candidate.fileType),
    size: Number(candidate.size),
    contentBase64: String(candidate.contentBase64),
    walletAddress: typeof candidate.walletAddress === "string" ? candidate.walletAddress : undefined,
    supplierName: typeof candidate.supplierName === "string" ? candidate.supplierName : undefined,
    reportingPeriod: typeof candidate.reportingPeriod === "string" ? candidate.reportingPeriod : undefined,
  };
}

export async function uploadEvidenceAsset(body: unknown): Promise<PinataEvidenceUploadResult> {
  const payload = validateEvidencePayload(body);
  return await processEvidenceUpload(payload);
}
