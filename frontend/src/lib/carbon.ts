import type { ReportSubmissionInput } from "../types";

export const REPORT_SCORE_MODEL = "score-v1(completeness:35,emissions:35,renewables:20,dataQuality:10)";

function parseNumber(value: string) {
  const normalized = value.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return normalized ? Number(normalized[0]) : 0;
}

export function calculateEnergyCO2(energyKwh: number, renewableSharePercent = 0) {
  const gridFactor = 0.82;
  const renewableMultiplier = Math.max(0, 1 - renewableSharePercent / 100);
  return energyKwh * gridFactor * renewableMultiplier;
}

export function calculateLogisticsCO2(weightKg: number, distanceKm: number, vehicleType = "truck") {
  let emissionFactor = 0.12;

  switch (vehicleType) {
    case "ship":
      emissionFactor = 0.015;
      break;
    case "plane":
      emissionFactor = 0.5;
      break;
    case "truck":
    default:
      emissionFactor = 0.12;
      break;
  }

  return (weightKg * distanceKm * emissionFactor) / 1000;
}

export function buildReportCarbonSummary(report: Pick<
  ReportSubmissionInput,
  | "supplierEmissions"
  | "manufacturerEmissions"
  | "manufacturerEnergy"
  | "manufacturerRenewable"
  | "logisticsWeight"
  | "logisticsDistance"
>) {
  const supplierEmissions = parseNumber(report.supplierEmissions);
  const manufacturerProcessEmissions = parseNumber(report.manufacturerEmissions);
  const manufacturerEnergy = parseNumber(report.manufacturerEnergy);
  const renewableShare = parseNumber(report.manufacturerRenewable);
  const logisticsWeight = parseNumber(report.logisticsWeight);
  const logisticsDistance = parseNumber(report.logisticsDistance);

  const energyCo2Kg = calculateEnergyCO2(manufacturerEnergy, renewableShare);
  const energyCo2Tonnes = energyCo2Kg / 1000;
  const logisticsCo2Tonnes = calculateLogisticsCO2(logisticsWeight, logisticsDistance);
  const totalTonnes =
    supplierEmissions + manufacturerProcessEmissions + energyCo2Tonnes + logisticsCo2Tonnes;

  return {
    supplierEmissions,
    manufacturerProcessEmissions,
    energyCo2Tonnes,
    logisticsCo2Tonnes,
    totalTonnes,
  };
}

export function formatTonnes(value: number) {
  return `${value.toFixed(2)} tCO2e`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function calculateReportScore(report: Pick<
  ReportSubmissionInput,
  | "supplierName"
  | "supplierCertificate"
  | "reportingPeriod"
  | "supplierEmissions"
  | "manufacturerEmissions"
  | "manufacturerEnergy"
  | "manufacturerRenewable"
  | "logisticsFuel"
  | "logisticsDistance"
  | "logisticsWeight"
>) {
  const summary = buildReportCarbonSummary(report);
  const renewableShare = clamp(parseNumber(report.manufacturerRenewable), 0, 100);

  const coreFields = [
    report.reportingPeriod,
    report.supplierName,
    report.supplierEmissions,
    report.manufacturerEmissions,
    report.manufacturerEnergy,
    report.logisticsDistance,
    report.logisticsWeight,
  ];
  const completenessRatio = coreFields.filter((field) => field.trim().length > 0).length / coreFields.length;
  const completeness = Math.round(completenessRatio * 35);

  // Lower total emissions gets a higher score, with a soft floor at 0 beyond 500 tCO2e.
  const emissions = Math.round(clamp((1 - summary.totalTonnes / 500) * 35, 0, 35));
  const renewables = Math.round((renewableShare / 100) * 20);

  const hasCertificate = report.supplierCertificate.trim().length > 0;
  const hasLogisticsFuel = report.logisticsFuel.trim().length > 0;
  const dataQuality = (hasCertificate ? 6 : 0) + (hasLogisticsFuel ? 4 : 0);

  const score = clamp(completeness + emissions + renewables + dataQuality, 0, 100);

  return {
    score,
    breakdown: {
      completeness,
      emissions,
      renewables,
      dataQuality,
    },
    totalTonnes: summary.totalTonnes,
    summary,
    scoringModel: REPORT_SCORE_MODEL,
  };
}
