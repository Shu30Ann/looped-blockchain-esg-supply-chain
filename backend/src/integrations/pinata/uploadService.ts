import { env } from "../../config/env.js";
import type {
  EvidenceUploadPayload,
  PinataEvidenceUploadResult,
  PinataUploadResult,
  ReportSnapshotPayload,
} from "../../types/index.js";
import { getPinataAuthHeaders } from "./client.js";

export async function uploadToPinata(report: ReportSnapshotPayload): Promise<PinataUploadResult> {
  const response = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
    method: "POST",
    headers: {
      ...getPinataAuthHeaders(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      pinataMetadata: {
        name: `esg-report-${report.reportingPeriod}-${report.reportHash.slice(2, 10)}`,
      },
      pinataContent: {
        ...report,
        uploadedAt: new Date().toISOString(),
      },
    }),
  });

  const raw = await response.text();

  if (!response.ok) {
    throw new Error(`Pinata upload failed: ${response.status} ${raw}`.trim());
  }

  const parsed = JSON.parse(raw) as { IpfsHash: string; PinSize?: number };

  return {
    cid: parsed.IpfsHash,
    url: `${env.pinataGateway.replace(/\/$/, "")}/${parsed.IpfsHash}`,
    size: parsed.PinSize,
  };
}

const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EVIDENCE_TYPES = new Set(["application/pdf", "image/jpeg", "image/jpg"]);

export async function uploadEvidenceToPinata(payload: EvidenceUploadPayload): Promise<PinataEvidenceUploadResult> {
  if (!ALLOWED_EVIDENCE_TYPES.has(payload.fileType)) {
    throw new Error("Evidence file type must be PDF or JPG.");
  }

  if (payload.size > MAX_EVIDENCE_BYTES) {
    throw new Error("Evidence file must be 10MB or smaller.");
  }

  const buffer = Buffer.from(payload.contentBase64, "base64");
  const blob = new Blob([buffer], { type: payload.fileType });
  const form = new FormData();
  const evidenceName = payload.fileName.replace(/[^\w.\-]+/g, "-");
  const pinataName = [
    "esg-evidence",
    payload.reportingPeriod?.trim() || "period",
    payload.supplierName?.trim().replace(/[^\w.\-]+/g, "-") || "supplier",
  ].join("-");

  form.append("file", blob, evidenceName);
  form.append(
    "pinataMetadata",
    JSON.stringify({
      name: pinataName,
      keyvalues: {
        walletAddress: payload.walletAddress ?? "",
        supplierName: payload.supplierName ?? "",
        reportingPeriod: payload.reportingPeriod ?? "",
      },
    }),
  );

  const response = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: getPinataAuthHeaders(),
    body: form,
  });

  const raw = await response.text();

  if (!response.ok) {
    throw new Error(`Pinata evidence upload failed: ${response.status} ${raw}`.trim());
  }

  const parsed = JSON.parse(raw) as { IpfsHash: string };

  return {
    cid: parsed.IpfsHash,
    url: `${env.pinataGateway.replace(/\/$/, "")}/${parsed.IpfsHash}`,
    fileName: payload.fileName,
    fileType: payload.fileType,
    size: payload.size,
  };
}
