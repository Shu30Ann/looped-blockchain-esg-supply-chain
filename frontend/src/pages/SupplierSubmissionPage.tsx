import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { ReportSubmissionInput } from "../types";
import { buildReportCarbonSummary, formatTonnes } from "../lib/carbon";

const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EVIDENCE_TYPES = new Set(["application/pdf", "image/jpeg", "image/jpg"]);

function formatEvidenceSize(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function SupplierSubmissionPage({
  walletAddress,
  initialSupplierName = "",
  onSubmit,
}: {
  walletAddress: string;
  initialSupplierName?: string;
  onSubmit: (input: ReportSubmissionInput, evidenceFile?: File | null) => Promise<void>;
}) {
  const [form, setForm] = useState<ReportSubmissionInput>({
    walletAddress,
    supplierName: initialSupplierName,
    reportingPeriod: "2026-04",
    supplierEmissions: "",
    supplierCertificate: "",
    manufacturerEmissions: "",
    manufacturerEnergy: "",
    manufacturerRenewable: "",
    logisticsFuel: "",
    logisticsDistance: "",
    logisticsWeight: "",
    status: "Submitted",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isAttested, setIsAttested] = useState(false);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidencePreviewUrl, setEvidencePreviewUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const carbonSummary = buildReportCarbonSummary(form);
  const hasCoreData = Boolean(
    form.reportingPeriod &&
      form.supplierName.trim() &&
      (form.supplierEmissions.trim() ||
        form.manufacturerEmissions.trim() ||
        form.logisticsFuel.trim()),
  );
  const readinessLabel = isAttested
    ? "Ready to submit"
    : hasCoreData
      ? "Pending attestation"
      : "Draft in progress";

  useEffect(() => {
    if (!evidenceFile) {
      setEvidencePreviewUrl("");
      return;
    }

    const nextPreviewUrl = URL.createObjectURL(evidenceFile);
    setEvidencePreviewUrl(nextPreviewUrl);

    return () => {
      URL.revokeObjectURL(nextPreviewUrl);
    };
  }, [evidenceFile]);

  const updateField = (field: keyof ReportSubmissionInput, value: string) => {
    if (message) {
      setMessage("");
    }

    setForm((current) => ({
      ...current,
      walletAddress,
      [field]: value,
    }));
  };

  const handleSubmit = async () => {
    setMessage("");

    if (!form.supplierName.trim()) {
      setMessage("Supplier name cannot be empty.");
      return;
    }

    if (!form.reportingPeriod.trim()) {
      setMessage("Reporting period cannot be empty.");
      return;
    }

    if (!isAttested) {
      setMessage("Please confirm the attestation before recording to blockchain.");
      return;
    }

    setIsSaving(true);

    try {
      await onSubmit({ ...form, walletAddress }, evidenceFile);
      setMessage("Report saved successfully.");
    } catch (error) {
      const submitError = error as Error;
      setMessage(submitError.message || "Unable to save report.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleEvidenceChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;

    if (!nextFile) {
      setEvidenceFile(null);
      return;
    }

    if (!ALLOWED_EVIDENCE_TYPES.has(nextFile.type)) {
      setMessage("Verification evidence must be a PDF or JPG file.");
      event.target.value = "";
      return;
    }

    if (nextFile.size > MAX_EVIDENCE_BYTES) {
      setMessage("Verification evidence must be 10MB or smaller.");
      event.target.value = "";
      return;
    }

    setMessage("");
    setEvidenceFile(nextFile);
  };

  const clearEvidenceFile = () => {
    setEvidenceFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const openEvidencePreview = () => {
    if (!evidencePreviewUrl) {
      return;
    }

    window.open(evidencePreviewUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <section className="supplier-report-page">
      <div className="supplier-report-layout">
        <div className="content-card supplier-report-main">
          <div className="card-heading supplier-report-heading">
            <div>
              <p className="eyebrow">Disclosure draft</p>
              <h3>Supplier ESG report</h3>
            </div>
            <span className="badge">Step 01 Active</span>
          </div>
          <p className="body-copy supplier-wallet-note">
            Wallet {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
          </p>

          <div className="supplier-overview-grid">
            <div className="disclosure-field">
              <span>Supplier entity</span>
              <div>{form.supplierName.trim() || "Add supplier name"}</div>
            </div>
            <div className="disclosure-field">
              <span>Energy CO2</span>
              <div>{formatTonnes(carbonSummary.energyCo2Tonnes)}</div>
            </div>
            <div className="disclosure-field">
              <span>Logistics CO2</span>
              <div>{formatTonnes(carbonSummary.logisticsCo2Tonnes)}</div>
            </div>
          </div>

          <form className="form-stack supplier-form-shell" onSubmit={(event) => event.preventDefault()}>
            <div className="form-section supplier-form-section">
              <div className="section-header">
                <p className="eyebrow">Core details</p>
                <h4>Reporting identity</h4>
              </div>
              <div className="form-grid supplier-form-grid">
                <label className="field">
                  <span>Reporting period</span>
                  <input
                    type="month"
                    value={form.reportingPeriod}
                    onChange={(event) => updateField("reportingPeriod", event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Supplier name</span>
                  <input
                    type="text"
                    value={form.supplierName}
                    onChange={(event) => updateField("supplierName", event.target.value)}
                    placeholder="EcoSteel Components"
                  />
                </label>
              </div>
            </div>

            <div className="form-section supplier-form-section">
              <div className="section-header">
                <p className="eyebrow">Environmental impact</p>
                <h4>Supplier emissions and certificates</h4>
              </div>
              <div className="form-grid supplier-form-grid">
                <label className="field">
                  <span>Supplier emissions</span>
                  <input
                    type="text"
                    value={form.supplierEmissions}
                    onChange={(event) => updateField("supplierEmissions", event.target.value)}
                    placeholder="125.40 tCO2e"
                  />
                </label>
                <label className="field">
                  <span>Supplier certificate</span>
                  <input
                    type="text"
                    value={form.supplierCertificate}
                    onChange={(event) => updateField("supplierCertificate", event.target.value)}
                    placeholder="ISO 14064 / Verified carbon report"
                  />
                </label>
              </div>
            </div>

            <div className="form-section supplier-form-section">
              <div className="section-header">
                <p className="eyebrow">Operations</p>
                <h4>Manufacturer footprint</h4>
              </div>
              <div className="form-grid supplier-form-grid">
                <label className="field">
                  <span>Manufacturing emissions</span>
                  <input
                    type="text"
                    value={form.manufacturerEmissions}
                    onChange={(event) => updateField("manufacturerEmissions", event.target.value)}
                    placeholder="84.10 tCO2e"
                  />
                </label>
                <label className="field">
                  <span>Manufacturing energy</span>
                  <input
                    type="text"
                    value={form.manufacturerEnergy}
                    onChange={(event) => updateField("manufacturerEnergy", event.target.value)}
                    placeholder="12400 kWh"
                  />
                </label>
                <label className="field">
                  <span>Renewable energy share</span>
                  <input
                    type="text"
                    value={form.manufacturerRenewable}
                    onChange={(event) => updateField("manufacturerRenewable", event.target.value)}
                    placeholder="38%"
                  />
                </label>
              </div>
            </div>

            <div className="form-section supplier-form-section">
              <div className="section-header">
                <p className="eyebrow">Logistics</p>
                <h4>Transport footprint</h4>
              </div>
              <div className="form-grid supplier-form-grid">
                <label className="field">
                  <span>Fuel used</span>
                  <input
                    type="text"
                    value={form.logisticsFuel}
                    onChange={(event) => updateField("logisticsFuel", event.target.value)}
                    placeholder="320 L diesel"
                  />
                </label>
                <label className="field">
                  <span>Distance travelled</span>
                  <input
                    type="text"
                    value={form.logisticsDistance}
                    onChange={(event) => updateField("logisticsDistance", event.target.value)}
                    placeholder="845 km"
                  />
                </label>
                <label className="field">
                  <span>Shipment weight</span>
                  <input
                    type="text"
                    value={form.logisticsWeight}
                    onChange={(event) => updateField("logisticsWeight", event.target.value)}
                    placeholder="12.5 tons"
                  />
                </label>
              </div>
            </div>

            <div className="supplier-evidence-row">
              <div className="upload-dropzone supplier-upload-dropzone">
                <input
                  ref={fileInputRef}
                  id="supplier-evidence-upload"
                  className="supplier-evidence-input"
                  type="file"
                  accept=".pdf,image/jpeg,.jpg"
                  onChange={handleEvidenceChange}
                />
                <strong>Upload verification evidence</strong>
                {evidenceFile ? (
                  <p className="supplier-evidence-meta">
                    <button
                      type="button"
                      className="supplier-evidence-link"
                      onClick={openEvidencePreview}
                    >
                      {evidenceFile.name}
                    </button>
                    <span>- {formatEvidenceSize(evidenceFile.size)}</span>
                  </p>
                ) : (
                  <p>PDF, JPG up to 10MB</p>
                )}
                <div className="supplier-evidence-actions">
                  <button
                    type="button"
                    className="ghost-button supplier-evidence-button"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {evidenceFile ? "Replace evidence" : "Choose evidence file"}
                  </button>
                  {evidenceFile ? (
                    <button
                      type="button"
                      className="ghost-button supplier-evidence-button"
                      onClick={(event) => {
                        event.preventDefault();
                        clearEvidenceFile();
                      }}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
              <div className="security-tile compact supplier-security-tile">
                <p className="eyebrow">Security</p>
                <strong>Every disclosure artifact is prepared for immutable review routing.</strong>
              </div>
            </div>

            <div className="action-footer supplier-action-footer">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={isAttested}
                  onChange={(event) => setIsAttested(event.target.checked)}
                />
                <span>I attest that the data provided is accurate for this reporting period.</span>
              </label>
              <button
                className="primary-button action-button"
                type="button"
                onClick={handleSubmit}
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Submit ESG Report"}
              </button>
            </div>
            {message ? <p className="inline-message">{message}</p> : null}
          </form>
        </div>

        <div className="supplier-side-stack">
          <div className="content-card supplier-side-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Progress</p>
                <h3>Submission checklist</h3>
              </div>
            </div>

            <div className="step-list">
              <div className="step-item complete">
                <span className="step-index">01</span>
                <div>
                  <strong>Connect wallet</strong>
                  <p>Authenticated with MetaMask.</p>
                </div>
              </div>
              <div className={hasCoreData ? "step-item active" : "step-item"}>
                <span className="step-index">02</span>
                <div>
                  <strong>Fill disclosure</strong>
                  <p>{hasCoreData ? "Core data fields are present." : "Add emissions and logistics details."}</p>
                </div>
              </div>
              <div className={isAttested ? "step-item active" : "step-item"}>
                <span className="step-index">03</span>
                <div>
                  <strong>Attest and submit</strong>
                  <p>{isAttested ? "Ready for blockchain recording." : "Complete the declaration first."}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="content-card supplier-side-card supplier-side-card-dark">
            <p className="eyebrow">Review snapshot</p>
            <h3>Current disclosure status</h3>
            <div className="supplier-status-grid">
              <div className="status-strip-item">
                <span>Draft quality</span>
                <strong>{hasCoreData ? "Structured" : "Needs input"}</strong>
              </div>
              <div className="status-strip-item">
                <span>Attestation</span>
                <strong>{isAttested ? "Confirmed" : "Pending"}</strong>
              </div>
            </div>
            <p className="body-copy">
              Submit monthly values in a consistent format so the company owner can compare supplier disclosures cleanly.
            </p>
          </div>

          <div className="content-card supplier-side-card">
            <p className="eyebrow">Verifier</p>
            <h3>Assigned review contact</h3>
            <div className="timeline-item">
              <strong>Elena Rossi, Lead Auditor</strong>
              <p>Support queue opens after your evidence package is ready for company review.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
