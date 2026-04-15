import type { ReportStatus, ReportSubmission } from "../types";
import { buildReportCarbonSummary, calculateReportScore, formatTonnes } from "../lib/carbon";

function formatReportDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function openPrintWindow(printMarkup: string) {
  const printWindow = window.open("", "_blank", "width=960,height=1200");

  if (!printWindow) {
    window.alert("Please allow pop-ups to print the report.");
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>ESG Report</title>
        <style>
          @page { size: A4; margin: 10mm; }
          body { margin: 0; padding: 0; font-family: Arial, sans-serif; color: #202020; background: white; }
          .print-sheet { width: 100%; color: #202020; background: white; max-width: 190mm; margin: 0 auto; page-break-after: avoid; font-size: 12px; }
          .print-header { display: flex; justify-content: space-between; align-items: flex-start; padding: 18px 22px; border-radius: 18px; background: #232d8f; color: white; margin-bottom: 14px; }
          .print-header h2 { margin: 0 0 6px; font-size: 1.6rem; }
          .print-header p,.print-header span,.print-header strong { color: white; margin: 0; }
          .print-header-meta { display: grid; gap: 4px; justify-items: end; text-align: right; }
          .print-summary-card { width: 230px; padding: 18px 16px; border: 1px solid #d8d8d8; border-radius: 16px; margin-bottom: 14px; text-align: center; }
          .print-summary-card span { display: block; font-size: 0.9rem; color: #666; margin-bottom: 10px; }
          .print-summary-card strong { display: block; font-size: 2.6rem; line-height: 1; color: #ff7a00; margin-bottom: 8px; }
          .print-summary-card p { color: #ff7a00; font-weight: 700; margin: 0; font-size: 0.95rem; }
          .print-section { margin-top: 14px; }
          .print-section h3 { margin: 0 0 8px; color: #6a6a6a; font-size: 1rem; text-transform: uppercase; }
          .print-note { background: #f4f4f4; border-radius: 12px; padding: 12px 14px; line-height: 1.5; }
          .print-table { display: grid; grid-template-columns: 1.2fr 1fr; border: 1px solid #dadada; }
          .print-table > div { padding: 8px 10px; border-bottom: 1px solid #dadada; border-right: 1px solid #dadada; }
          .print-table > div:nth-child(2n) { border-right: none; }
          .print-table > div:nth-last-child(-n + 2) { border-bottom: none; }
          .print-mini-table { display: grid; grid-template-columns: 1fr 1fr; border: 1px solid #dadada; border-radius: 12px; overflow: hidden; }
          .print-mini-table > div { padding: 8px 10px; border-bottom: 1px solid #dadada; border-right: 1px solid #dadada; }
          .print-mini-table > div:nth-child(2n) { border-right: none; }
          .print-mini-table > div:nth-last-child(-n + 2) { border-bottom: none; }
        </style>
      </head>
      <body>${printMarkup}</body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.onload = () => {
    printWindow.print();
  };
}

function truncateHash(value: string) {
  return `${value.slice(0, 10)}...${value.slice(-8)}`;
}

function formatEvidenceSize(size?: number) {
  if (!size) {
    return "Unknown size";
  }

  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

function getVerificationCopy(report: ReportSubmission) {
  switch (report.verificationStatus) {
    case "Anchored":
      return "ESG Verified";
    case "Mismatch":
      return "Hash mismatch";
    case "Unavailable":
      return "RPC unavailable";
    default:
      return "Awaiting anchor";
  }
}

function getStatusClass(status: ReportStatus) {
  const normalized = status.toLowerCase();
  if (normalized === "approved") return "ok";
  if (normalized === "rejected") return "bad";
  if (normalized === "needs revision") return "warn";
  if (normalized === "submitted") return "info";
  return "muted";
}

function getScoreBand(score: number) {
  if (score >= 75) return "good";
  if (score >= 50) return "medium";
  return "low";
}

function buildPrintMarkup(report: ReportSubmission) {
  const summary = buildReportCarbonSummary(report);
  const scoreSnapshot = report.snapshotMetrics?.score ?? calculateReportScore(report).score;
  const scoreBreakdown = report.snapshotMetrics?.breakdown ?? calculateReportScore(report).breakdown;
  const scoreSource = report.snapshotMetrics ? "Pinned snapshot" : "Computed at export";

  return `
    <div class="print-sheet">
      <div class="print-header">
        <div>
          <h2>${report.supplierName}</h2>
          <p>Period: ${report.reportingPeriod}</p>
        </div>
        <div class="print-header-meta">
          <strong>ESG REPORT</strong>
          <span>${formatReportDate(report.createdAt)}</span>
        </div>
      </div>
      <div class="print-summary-card">
        <span>OVERALL FOOTPRINT</span>
        <strong>${formatTonnes(summary.totalTonnes)}</strong>
        <p>Submitted for company review</p>
      </div>
      <div class="print-summary-card" style="margin-top: 10px;">
        <span>REPORT SCORE</span>
        <strong>${scoreSnapshot}/100</strong>
        <p>${scoreSource}</p>
      </div>
      <div class="print-section">
        <h3>Blockchain Verification</h3>
        <div class="print-note">
          <strong>Verification:</strong> ${getVerificationCopy(report)}<br />
          <strong>Status:</strong> ${report.status}<br />
          <strong>Certificate:</strong> ${report.supplierCertificate || "Not provided"}
        </div>
      </div>
      <div class="print-section">
        <h3>Key Metrics</h3>
        <div class="print-mini-table">
          <div>Total Emissions</div>
          <div>${formatTonnes(summary.totalTonnes)}</div>
          <div>Supplier Name</div>
          <div>${report.supplierName}</div>
          <div>Reporting Period</div>
          <div>${report.reportingPeriod}</div>
          <div>Status</div>
          <div>${report.status}</div>
        </div>
      </div>
      <div class="print-section">
        <h3>Score Breakdown</h3>
        <div class="print-mini-table">
          <div>Completeness (35)</div>
          <div>${scoreBreakdown.completeness}</div>
          <div>Emissions (35)</div>
          <div>${scoreBreakdown.emissions}</div>
          <div>Renewables (20)</div>
          <div>${scoreBreakdown.renewables}</div>
          <div>Data Quality (10)</div>
          <div>${scoreBreakdown.dataQuality}</div>
        </div>
      </div>
      <div class="print-section">
        <h3>Operational Inputs</h3>
        <div class="print-table">
          <div>Manufacturing Energy</div>
          <div>${report.manufacturerEnergy || "-"}</div>
          <div>Renewable Share</div>
          <div>${report.manufacturerRenewable || "-"}</div>
          <div>Fuel Used</div>
          <div>${report.logisticsFuel || "-"}</div>
          <div>Distance Travelled</div>
          <div>${report.logisticsDistance || "-"}</div>
          <div>Shipment Weight</div>
          <div>${report.logisticsWeight || "-"}</div>
        </div>
      </div>
    </div>
  `;
}

function buildFinalPrintMarkup(reports: ReportSubmission[]) {
  if (reports.length === 0) {
    return `
      <div class="print-sheet">
        <div class="print-header">
          <div>
            <h2>Company ESG Final Report</h2>
            <p>No report data available</p>
          </div>
          <div class="print-header-meta">
            <strong>FINAL EXPORT</strong>
            <span>${formatReportDate(new Date().toISOString())}</span>
          </div>
        </div>
      </div>
    `;
  }

  const monthlyGroups = reports.reduce<Record<string, ReportSubmission[]>>((acc, report) => {
    const period = report.reportingPeriod || "Unknown";
    if (!acc[period]) {
      acc[period] = [];
    }
    acc[period].push(report);
    return acc;
  }, {});

  const sortedPeriods = Object.keys(monthlyGroups).sort((a, b) => b.localeCompare(a));

  const aggregate = reports.reduce(
    (acc, report) => {
      const summary = buildReportCarbonSummary(report);
      const anchored =
        report.verificationStatus === "Anchored" || Boolean(report.txHash) || Boolean(report.chainSubmittedAt);
      const reportScore = report.snapshotMetrics?.score ?? calculateReportScore(report).score;

      return {
        totalReports: acc.totalReports + 1,
        totalTonnes: acc.totalTonnes + summary.totalTonnes,
        energyTonnes: acc.energyTonnes + summary.energyCo2Tonnes,
        logisticsTonnes: acc.logisticsTonnes + summary.logisticsCo2Tonnes,
        anchoredReports: acc.anchoredReports + (anchored ? 1 : 0),
        totalScore: acc.totalScore + reportScore,
      };
    },
    {
      totalReports: 0,
      totalTonnes: 0,
      energyTonnes: 0,
      logisticsTonnes: 0,
      anchoredReports: 0,
      totalScore: 0,
    },
  );
  const averageScore = aggregate.totalReports > 0 ? Math.round(aggregate.totalScore / aggregate.totalReports) : 0;

  const monthlyRows = sortedPeriods
    .map((period) => {
      const items = monthlyGroups[period];
      const monthAggregate = items.reduce(
        (acc, report) => {
          const summary = buildReportCarbonSummary(report);
          const anchored =
            report.verificationStatus === "Anchored" || Boolean(report.txHash) || Boolean(report.chainSubmittedAt);

          return {
            totalTonnes: acc.totalTonnes + summary.totalTonnes,
            approved: acc.approved + (report.status === "Approved" ? 1 : 0),
            submitted: acc.submitted + (report.status === "Submitted" ? 1 : 0),
            anchored: acc.anchored + (anchored ? 1 : 0),
            suppliers: new Set([...acc.suppliers, report.supplierName]),
          };
        },
        {
          totalTonnes: 0,
          approved: 0,
          submitted: 0,
          anchored: 0,
          suppliers: new Set<string>(),
        },
      );

      return `
        <div>${period}</div>
        <div>${items.length}</div>
        <div>${monthlyRowsTonnes(monthAggregate.totalTonnes)}</div>
        <div>${monthAggregate.anchored}</div>
        <div>${monthAggregate.approved}</div>
      `;
    })
    .join("");

  const monthlySupplierRows = sortedPeriods
    .map((period) => {
      const items = monthlyGroups[period];
      const supplierGroups = items.reduce<Record<string, ReportSubmission[]>>((acc, report) => {
        const supplier = report.supplierName || "Unknown supplier";
        if (!acc[supplier]) {
          acc[supplier] = [];
        }
        acc[supplier].push(report);
        return acc;
      }, {});

      return Object.keys(supplierGroups)
        .sort((a, b) => a.localeCompare(b))
        .map((supplier) => {
          const supplierReports = supplierGroups[supplier];
          const supplierAggregate = supplierReports.reduce(
            (acc, report) => {
              const summary = buildReportCarbonSummary(report);
              const anchored =
                report.verificationStatus === "Anchored" || Boolean(report.txHash) || Boolean(report.chainSubmittedAt);

              return {
                totalTonnes: acc.totalTonnes + summary.totalTonnes,
                anchored: acc.anchored + (anchored ? 1 : 0),
                approved: acc.approved + (report.status === "Approved" ? 1 : 0),
              };
            },
            {
              totalTonnes: 0,
              anchored: 0,
              approved: 0,
            },
          );

          return `
            <div>${period}</div>
            <div>${supplier}</div>
            <div>${supplierReports.length}</div>
            <div>${monthlyRowsTonnes(supplierAggregate.totalTonnes)}</div>
            <div>${supplierAggregate.anchored}</div>
            <div>${supplierAggregate.approved}</div>
          `;
        })
        .join("");
    })
    .join("");

  return `
    <div class="print-sheet">
      <div class="print-header">
        <div>
          <h2>Company ESG Final Report</h2>
          <p>Monthly aggregated summary</p>
        </div>
        <div class="print-header-meta">
          <strong>FINAL EXPORT</strong>
          <span>${formatReportDate(new Date().toISOString())}</span>
        </div>
      </div>

      <div class="print-summary-card">
        <span>AGGREGATED FOOTPRINT</span>
        <strong>${formatTonnes(aggregate.totalTonnes)}</strong>
        <p>${aggregate.totalReports} total reports in this export</p>
      </div>

      <div class="print-section">
        <h3>Portfolio Summary</h3>
        <div class="print-mini-table">
          <div>Total Reports</div>
          <div>${aggregate.totalReports}</div>
          <div>Anchored Reports</div>
          <div>${aggregate.anchoredReports}</div>
          <div>Energy CO2</div>
          <div>${formatTonnes(aggregate.energyTonnes)}</div>
          <div>Logistics CO2</div>
          <div>${formatTonnes(aggregate.logisticsTonnes)}</div>
          <div>Average Report Score</div>
          <div>${averageScore}/100</div>
        </div>
      </div>

      <div class="print-section">
        <h3>Monthly Breakdown</h3>
        <div class="print-table" style="grid-template-columns: 1.1fr 0.8fr 1fr 0.8fr 0.8fr;">
          <div><strong>Reporting Period</strong></div>
          <div><strong>Reports</strong></div>
          <div><strong>Total CO2</strong></div>
          <div><strong>Anchored</strong></div>
          <div><strong>Approved</strong></div>
          ${monthlyRows}
        </div>
      </div>

      <div class="print-section">
        <h3>Supplier Breakdown by Month</h3>
        <div class="print-table" style="grid-template-columns: 1fr 1.1fr 0.7fr 1fr 0.7fr 0.7fr;">
          <div><strong>Period</strong></div>
          <div><strong>Supplier</strong></div>
          <div><strong>Reports</strong></div>
          <div><strong>Total CO2</strong></div>
          <div><strong>Anchored</strong></div>
          <div><strong>Approved</strong></div>
          ${monthlySupplierRows}
        </div>
      </div>
    </div>
  `;
}

function monthlyRowsTonnes(value: number) {
  return formatTonnes(value);
}

export default function ReportPage({
  audience,
  title,
  description,
  reports,
}: {
  audience: "company" | "supplier";
  title: string;
  description: string;
  reports: ReportSubmission[];
  onReviewAction?: (reportId: string, status: ReportStatus) => Promise<void>;
}) {
  const totalFootprint = reports.reduce((sum, report) => sum + buildReportCarbonSummary(report).totalTonnes, 0);
  const anchoredCount = reports.filter((report) => report.verificationStatus === "Anchored").length;
  const pendingCount = reports.filter((report) => report.status === "Submitted" || report.status === "Draft").length;
  const wholeScore =
    reports.length > 0
      ? Math.round(
          reports.reduce(
            (sum, report) => sum + (report.snapshotMetrics?.score ?? calculateReportScore(report).score),
            0,
          ) / reports.length,
        )
      : 0;
  const orderedReports = [...reports].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return (
    <section className="report-view-page">
      <section className="editorial-hero supplier-management-hero report-management-hero">
        <div className="editorial-copy">
          <p className="eyebrow">ESG report ledger</p>
          <div className="hero-badge-row">
            <h1>{title}</h1>
            <span className="hero-audit-badge">COMPANY PROFILE</span>
          </div>
          <p className="hero-copy editorial-copy-text">{description}</p>
        </div>
        <div className="hero-metric-stack report-hero-metrics">
          <div className={`hero-metric-card whole-score-card ${getScoreBand(wholeScore)}`}>
            <span>Whole score</span>
            <strong>{wholeScore}/100</strong>
          </div>
          <div className="hero-metric-card">
            <span>Total reports</span>
            <strong>{reports.length}</strong>
          </div>
          <div className="hero-metric-card">
            <span>Total footprint</span>
            <strong>{formatTonnes(totalFootprint)}</strong>
          </div>
          <div className="hero-metric-card">
            <span>Anchored on-chain</span>
            <strong>{anchoredCount}</strong>
          </div>
          <div className="hero-metric-card">
            <span>Pending review</span>
            <strong>{pendingCount}</strong>
          </div>
        </div>
      </section>

      {reports.length === 0 ? (
        <div className="content-card">
          <div className="empty-state">
            <strong>No reports yet</strong>
            <p>
              {audience === "company"
                ? "Supplier submissions will appear here after they are saved."
                : "Your submitted ESG records will appear here once you create them."}
            </p>
          </div>
        </div>
      ) : (
        <div className="report-view-list">
          {orderedReports.map((report) => {
            const summary = buildReportCarbonSummary(report);
            const score = report.snapshotMetrics?.score ?? calculateReportScore(report).score;
            const scoreSource = report.snapshotMetrics ? "Pinned" : "Computed";
            const printMarkup = buildPrintMarkup(report);

            return (
              <article className="report-view-card" key={report.id} data-report-id={report.id}>
                <div className="report-view-card-head">
                  <div>
                    <p className="eyebrow">{report.reportingPeriod}</p>
                    <h3>{report.supplierName}</h3>
                    <p className="body-copy">Submitted {formatReportDate(report.createdAt)}</p>
                  </div>
                  <div className="report-view-card-tags">
                    <span className={`report-chip ${getStatusClass(report.status)}`}>{report.status}</span>
                    <span className="report-chip muted">{getVerificationCopy(report)}</span>
                    <span className="report-chip score">Score {score}/100 {scoreSource}</span>
                  </div>
                </div>

                <div className="report-view-metrics">
                  <div>
                    <span>Total footprint</span>
                    <strong>{formatTonnes(summary.totalTonnes)}</strong>
                  </div>
                  <div>
                    <span>Energy CO2</span>
                    <strong>{formatTonnes(summary.energyCo2Tonnes)}</strong>
                  </div>
                  <div>
                    <span>Logistics CO2</span>
                    <strong>{formatTonnes(summary.logisticsCo2Tonnes)}</strong>
                  </div>
                  <div>
                    <span>Data source</span>
                    <strong>{report.dataSource === "pinata" ? "Pinata snapshot" : "Supabase record"}</strong>
                  </div>
                </div>

                <div className="report-detail-columns">
                  <section className="report-detail-block">
                    <h4>Disclosure inputs</h4>
                    <div className="report-kv-list">
                      <div className="report-kv-item"><span>Certificate</span><strong>{report.supplierCertificate || "Not provided"}</strong></div>
                      <div className="report-kv-item"><span>Supplier emissions</span><strong>{report.supplierEmissions || "-"}</strong></div>
                      <div className="report-kv-item"><span>Manufacturing process</span><strong>{report.manufacturerEmissions || "-"}</strong></div>
                      <div className="report-kv-item"><span>Manufacturing energy</span><strong>{report.manufacturerEnergy || "-"}</strong></div>
                      <div className="report-kv-item"><span>Renewable share</span><strong>{report.manufacturerRenewable || "-"}</strong></div>
                      <div className="report-kv-item"><span>Fuel / Distance / Weight</span><strong>{`${report.logisticsFuel || "-"} / ${report.logisticsDistance || "-"} / ${report.logisticsWeight || "-"}`}</strong></div>
                    </div>
                  </section>

                  <section className="report-detail-block">
                    <h4>Ledger references</h4>
                    <div className="report-kv-list">
                      <div className="report-kv-item"><span>Report hash</span><strong>{report.reportHash ? truncateHash(report.reportHash) : "Not generated"}</strong></div>
                      <div className="report-kv-item"><span>CID</span><strong>{report.reportCid ? truncateHash(report.reportCid) : "Not uploaded"}</strong></div>
                      <div className="report-kv-item">
                        <span>Evidence</span>
                        <strong>
                          {report.evidenceUrl ? (
                            <a href={report.evidenceUrl} target="_blank" rel="noreferrer">
                              {report.evidenceFileName || "Open evidence"} ({formatEvidenceSize(report.evidenceSize)})
                            </a>
                          ) : "Not uploaded"}
                        </strong>
                      </div>
                      <div className="report-kv-item"><span>Tx hash</span><strong>{report.txHash ? truncateHash(report.txHash) : "Not anchored"}</strong></div>
                      <div className="report-kv-item"><span>Chain time</span><strong>{report.chainSubmittedAt ? formatReportDate(report.chainSubmittedAt) : "Pending"}</strong></div>
                    </div>
                  </section>
                </div>

                <div className="report-view-actions">
                  <button
                    type="button"
                    className="ghost-button print-button"
                    onClick={() => openPrintWindow(printMarkup)}
                  >
                    Export Report
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {reports.length > 0 ? (
        <div className="report-finalizer-footer" role="region" aria-label="Final report generator">
          <div className="report-finalizer-inner">
            <div>
              <p className="eyebrow">Final package</p>
              <strong>Generate final report for audit and submission</strong>
            </div>
            <button
              type="button"
              className="completion-export-button report-finalizer-cta"
              onClick={() => openPrintWindow(buildFinalPrintMarkup(orderedReports))}
            >
              Generate Final Report
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
