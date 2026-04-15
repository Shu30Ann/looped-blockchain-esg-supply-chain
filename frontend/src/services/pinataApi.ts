import type { EvidenceUpload, ReportSubmissionInput } from "../types";

// This service uploads the full report snapshot to Pinata through the backend.
// The returned CID/URL are stored off-chain, while only the report hash is
// anchored on DCAI.
const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL ?? "http://localhost:8787").replace(/\/$/, "");

type SnapshotMetricsPayload = {
  totalTonnes: number;
  score: number;
  scoringModel: string;
  breakdown: {
    completeness: number;
    emissions: number;
    renewables: number;
    dataQuality: number;
  };
  components: {
    supplierEmissions: number;
    manufacturerProcessEmissions: number;
    energyCo2Tonnes: number;
    logisticsCo2Tonnes: number;
  };
};

async function parseUploadResponse(response: Response) {
  const raw = await response.text();

  if (!response.ok) {
    throw new Error(`Backend Pinata upload failed: ${response.status} ${raw}`.trim());
  }

  const parsed = JSON.parse(raw) as {
    ok: boolean;
    upload?: { cid: string; url: string; size?: number; fileName?: string; fileType?: string };
    error?: string;
  };

  if (!parsed.ok || !parsed.upload) {
    throw new Error(parsed.error || "Pinata upload did not return a CID.");
  }

  return parsed.upload;
}

function readFileAsBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Unable to read evidence file."));
        return;
      }

      const [, base64 = ""] = result.split(",", 2);
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Unable to read evidence file."));
    reader.readAsDataURL(file);
  });
}

export async function uploadReportSnapshot(
  payload: ReportSubmissionInput & {
    reportHash: string;
    evidence?: EvidenceUpload;
    snapshotMetrics?: SnapshotMetricsPayload;
  }
) {
  const response = await fetch(`${BACKEND_URL}/api/pinata/report`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return await parseUploadResponse(response);
}

export async function uploadEvidenceAsset(
  file: File,
  context: Pick<ReportSubmissionInput, "walletAddress" | "supplierName" | "reportingPeriod">
): Promise<EvidenceUpload> {
  const contentBase64 = await readFileAsBase64(file);
  const response = await fetch(`${BACKEND_URL}/api/pinata/evidence`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fileName: file.name,
      fileType: file.type,
      size: file.size,
      contentBase64,
      ...context,
    }),
  });

  const upload = await parseUploadResponse(response);
  return {
    cid: upload.cid,
    url: upload.url,
    fileName: upload.fileName ?? file.name,
    fileType: upload.fileType ?? file.type,
    size: typeof upload.size === "number" ? upload.size : file.size,
  };
}
