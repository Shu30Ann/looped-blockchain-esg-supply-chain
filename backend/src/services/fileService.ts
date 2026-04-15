import type {
  EvidenceUploadPayload,
  PinataEvidenceUploadResult,
  PinataUploadResult,
  ReportSnapshotPayload,
} from "../types/index.js";
import { uploadEvidenceToPinata, uploadToPinata } from "../integrations/pinata/uploadService.js";

export async function processFileUpload(payload: ReportSnapshotPayload): Promise<PinataUploadResult> {
  return await uploadToPinata(payload);
}

export async function processEvidenceUpload(payload: EvidenceUploadPayload): Promise<PinataEvidenceUploadResult> {
  return await uploadEvidenceToPinata(payload);
}
