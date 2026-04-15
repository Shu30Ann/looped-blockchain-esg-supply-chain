export type UserRole = "company" | "supplier";
export type ReportStatus = "Draft" | "Submitted" | "Approved" | "Rejected" | "Needs Revision";
export type ReportVerificationStatus = "Pending" | "Anchored" | "Mismatch" | "Unavailable";

export interface SnapshotMetrics {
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
}

export interface EvidenceUpload {
  cid: string;
  url: string;
  fileName: string;
  fileType: string;
  size: number;
}

export interface Session {
  address: string;
  role: UserRole;
}

export interface SupplierAccess {
  id: string;
  walletAddress: string;
  supplierName: string;
  accessNote: string;
  createdAt: string;
}

export interface ReportSubmission {
  id: string;
  walletAddress: string;
  supplierName: string;
  reportingPeriod: string;
  supplierEmissions: string;
  supplierCertificate: string;
  manufacturerEmissions: string;
  manufacturerEnergy: string;
  manufacturerRenewable: string;
  logisticsFuel: string;
  logisticsDistance: string;
  logisticsWeight: string;
  reportHash?: string;
  reportCid?: string;
  reportUrl?: string;
  evidenceCid?: string;
  evidenceUrl?: string;
  evidenceFileName?: string;
  evidenceFileType?: string;
  evidenceSize?: number;
  txHash?: string;
  chainSubmittedAt?: string;
  anchoredBy?: string;
  snapshotMetrics?: SnapshotMetrics;
  verificationStatus?: ReportVerificationStatus;
  dataSource?: "supabase" | "pinata";
  status: ReportStatus;
  createdAt: string;
}

export interface AppData {
  companyWallets: string[];
  suppliers: SupplierAccess[];
  reports: ReportSubmission[];
}

export interface SupplierAccessInput {
  walletAddress: string;
  supplierName: string;
  accessNote: string;
}

export interface ReportSubmissionInput {
  walletAddress: string;
  supplierName: string;
  reportingPeriod: string;
  supplierEmissions: string;
  supplierCertificate: string;
  manufacturerEmissions: string;
  manufacturerEnergy: string;
  manufacturerRenewable: string;
  logisticsFuel: string;
  logisticsDistance: string;
  logisticsWeight: string;
  reportHash?: string;
  reportCid?: string;
  reportUrl?: string;
  evidenceCid?: string;
  evidenceUrl?: string;
  evidenceFileName?: string;
  evidenceFileType?: string;
  evidenceSize?: number;
  txHash?: string;
  chainSubmittedAt?: string;
  status?: ReportStatus;
}
