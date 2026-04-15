import { keccak256, toUtf8Bytes } from "ethers";
import type { ReportSubmissionInput } from "../types";

export interface CanonicalReportPayload {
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
}

function normalizeText(value: string) {
  return value.trim();
}

function normalizeWallet(address: string) {
  return address.trim().toLowerCase();
}

export function buildCanonicalReportPayload(input: ReportSubmissionInput): CanonicalReportPayload {
  return {
    walletAddress: normalizeWallet(input.walletAddress),
    supplierName: normalizeText(input.supplierName),
    reportingPeriod: normalizeText(input.reportingPeriod),
    supplierEmissions: normalizeText(input.supplierEmissions),
    supplierCertificate: normalizeText(input.supplierCertificate),
    manufacturerEmissions: normalizeText(input.manufacturerEmissions),
    manufacturerEnergy: normalizeText(input.manufacturerEnergy),
    manufacturerRenewable: normalizeText(input.manufacturerRenewable),
    logisticsFuel: normalizeText(input.logisticsFuel),
    logisticsDistance: normalizeText(input.logisticsDistance),
    logisticsWeight: normalizeText(input.logisticsWeight),
  };
}

export function hashReportPayload(input: ReportSubmissionInput) {
  const payload = buildCanonicalReportPayload(input);
  return keccak256(toUtf8Bytes(JSON.stringify(payload)));
}
