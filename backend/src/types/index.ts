export type BackendStatus = {
  message: string;
};

export type ReportSnapshotPayload = {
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
  reportHash: string;
  evidence?: PinataEvidenceUploadResult;
  snapshotMetrics?: {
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
};

export type PinataUploadResult = {
  cid: string;
  url: string;
  size?: number;
};

export type EvidenceUploadPayload = {
  fileName: string;
  fileType: string;
  size: number;
  contentBase64: string;
  walletAddress?: string;
  supplierName?: string;
  reportingPeriod?: string;
};

export type PinataEvidenceUploadResult = {
  cid: string;
  url: string;
  fileName: string;
  fileType: string;
  size: number;
};
