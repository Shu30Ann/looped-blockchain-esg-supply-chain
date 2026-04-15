import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import DashboardPage from "./pages/DashboardPage";
import ReportPage from "./pages/ReportPage";
import SupplierSubmissionPage from "./pages/SupplierSubmissionPage";
import WorkspaceAssistant from "./components/WorkspaceAssistant";
import {
  createReportSubmission,
  createSupplierAccess,
  getLastSupabaseError,
  getAppData,
} from "./services/esgApi";
import {
  approveSupplierOnChain,
  formatBlockchainError,
  getCurrentChainInfo,
  getContractOwner,
  isSupplierApprovedOnChain,
  submitReportHashOnChain,
} from "./lib/blockchain";
import { getReportAnchorPublic, isReportHashAnchoredPublic } from "./lib/dcai";
import { buildReportCarbonSummary, calculateReportScore, formatTonnes } from "./lib/carbon";
import { hashReportPayload } from "./lib/reportHash";
import { uploadEvidenceAsset, uploadReportSnapshot } from "./services/pinataApi";
import logoTaglineImage from "./assets/logo_tagline.png";
import type {
  AppData,
  ReportSubmission,
  ReportSubmissionInput,
  Session,
  SupplierAccessInput,
  UserRole,
} from "./types";

type CompanyView = "dashboard" | "add-supplier" | "reports";
type SupplierView = "submission" | "reports";

const COMPANY_NAME = "NorthStar";

function isUnsupportedReportAnchoringError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return (
    error.message.includes("does not appear to support isReportHashAnchored(bytes32)") ||
    error.message.includes("does not appear to support getReportAnchor(bytes32)") ||
    error.message.includes("does not appear to support submitReportHash(bytes32)")
  );
}

function truncate(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function calculateCompanyIntegrityScore(
  suppliers: AppData["suppliers"],
  reports: ReportSubmission[]
) {
  const totalReports = reports.length;
  const anchoredReports = reports.filter(
    (report) => report.verificationStatus === "Anchored" || Boolean(report.txHash) || Boolean(report.chainSubmittedAt)
  ).length;
  const approvedReports = reports.filter((report) => report.status === "Approved").length;
  const cleanReports = reports.filter(
    (report) => report.status !== "Rejected" && report.status !== "Needs Revision"
  ).length;

  const supplierParticipationScore = Math.min(20, suppliers.length * 2);
  const reportVolumeScore = Math.min(20, totalReports * 2);
  const anchorScore = totalReports === 0 ? 0 : Math.round((anchoredReports / totalReports) * 30);
  const approvalScore = totalReports === 0 ? 0 : Math.round((approvedReports / totalReports) * 20);
  const hygieneScore = totalReports === 0 ? 0 : Math.round((cleanReports / totalReports) * 10);

  return Math.max(
    0,
    Math.min(100, supplierParticipationScore + reportVolumeScore + anchorScore + approvalScore + hygieneScore)
  );
}

function normalizeWallet(address: string) {
  return address.trim().toLowerCase();
}

function initials(value: string) {
  return value
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function TopNavigation({
  role,
  activeView,
  address,
  onNavigate,
  onLogout,
  menuOpen,
  onMenuToggle,
}: {
  role: UserRole;
  activeView: CompanyView | SupplierView;
  address: string;
  onNavigate: (view: CompanyView | SupplierView) => void;
  onLogout: () => void;
  menuOpen: boolean;
  onMenuToggle: () => void;
}) {
  const items =
    role === "company"
      ? [
          { id: "dashboard", label: "Dashboard" },
          { id: "reports", label: "Reports" },
          { id: "add-supplier", label: "Suppliers" },
        ]
      : [
          { id: "submission", label: "Onboarding" },
          { id: "reports", label: "Reports" },
        ];

  return (
    <header className="platform-topbar">
      <div className="topbar-main-row">
        <div className="brand-lockup">
          <img src={logoTaglineImage} alt="Logoped" />
        </div>
        <nav className="topbar-nav" aria-label="Workspace sections">
          {items.map((item) => (
            <button
              key={`${item.id}-${item.label}`}
              type="button"
              className={activeView === item.id ? "topbar-link active" : "topbar-link"}
              onClick={() => onNavigate(item.id as CompanyView | SupplierView)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="topbar-actions">
          <button
            type="button"
            className="topbar-menu-toggle"
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            onClick={onMenuToggle}
          >
            ☰
          </button>
        </div>
      </div>
    </header>
  );
}

function SideRail({
  role,
  activeView,
  address,
  onNavigate,
  onLogout,
}: {
  role: UserRole;
  activeView: CompanyView | SupplierView;
  address: string;
  onNavigate: (view: CompanyView | SupplierView) => void;
  onLogout: () => void;
}) {
  const navItems =
    role === "company"
      ? [
          { id: "dashboard", label: "Dashboard", short: "DB" },
          { id: "add-supplier", label: "Suppliers", short: "SP" },
          { id: "reports", label: "Reports", short: "RP" },
        ]
      : [
          { id: "submission", label: "Onboarding", short: "OB" },
          { id: "reports", label: "Reports", short: "RP" },
        ];

  return (
    <aside className="side-rail">
      <div className="side-rail-profile">
        <div className="profile-card">
          <span className="profile-avatar">{initials(role === "company" ? COMPANY_NAME : "Supplier")}</span>
          <div>
            <strong>{role === "company" ? COMPANY_NAME : "Supplier Wallet"}</strong>
            <p>{truncate(address)}</p>
          </div>
        </div>
      </div>

      <div className="side-rail-nav">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activeView === item.id ? "side-nav-item active" : "side-nav-item"}
            onClick={() => onNavigate(item.id as CompanyView | SupplierView)}
          >
            <span className="side-nav-icon">{item.short}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="side-rail-footer">
        <button type="button" className="disconnect-button" onClick={onLogout}>
          Disconnect Wallet
        </button>
      </div>
    </aside>
  );
}

function ShellHero({
  eyebrow,
  title,
  description,
  badge,
  metrics,
  variant = "default",
}: {
  eyebrow: string;
  title: string;
  description: string;
  badge: string;
  metrics: Array<{ label: string; value: string }>;
  variant?: "default" | "company" | "supplier-management";
}) {
  const aggregateMetric = metrics.find((metric) => metric.label === "Aggregate score");
  const supplierMetric = metrics.find((metric) => metric.label === "Active suppliers");
  const reportMetric =
    metrics.find((metric) => metric.label === "Emissions trend" || metric.label === "Reporting health") ??
    metrics[0];
  const currentMonthMetric = metrics.find((metric) => metric.label === "Current month CO2");
  const previousMonthMetric = metrics.find((metric) => metric.label === "Previous month CO2");
  const toTonnes = (value?: string) => {
    if (!value) return 0;
    const parsed = Number.parseFloat(value.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const currentMonthTonnes = toTonnes(currentMonthMetric?.value);
  const previousMonthTonnes = toTonnes(previousMonthMetric?.value);
  const maxMonthTonnes = Math.max(currentMonthTonnes, previousMonthTonnes, 1);
  const currentBarWidth = Math.max(14, (currentMonthTonnes / maxMonthTonnes) * 100);
  const previousBarWidth = Math.max(14, (previousMonthTonnes / maxMonthTonnes) * 100);

  return (
    <section
      className={
        variant === "company"
          ? "editorial-hero company-profile-hero"
          : variant === "supplier-management"
            ? "editorial-hero supplier-management-hero"
            : "editorial-hero"
      }
    >
      <div className="editorial-copy">
        <p className="eyebrow">{eyebrow}</p>
        <div className="hero-badge-row">
          <h1>{title}</h1>
          <span className="hero-audit-badge">{badge}</span>
        </div>
        <p className="hero-copy editorial-copy-text">{description}</p>
      </div>
      {variant === "company" && aggregateMetric && supplierMetric && reportMetric ? (
        <div className="hero-metric-stack company-profile-stack">
          <div className="hero-metric-card company-wallet-card">
            <span>{reportMetric.label}</span>
            <strong>{reportMetric.value}</strong>
            <div className="company-wallet-visual">
              <div className="company-wallet-identity">
                <div>
                  <strong>{title}</strong>
                  <p>Month-over-month portfolio emissions movement</p>
                </div>
              </div>
              <div className="trend-bars" aria-hidden="true">
                <div className="trend-row">
                  <span>Current</span>
                  <div className="trend-track">
                    <div className="trend-fill current" style={{ width: `${currentBarWidth}%` }} />
                  </div>
                </div>
                <div className="trend-row">
                  <span>Previous</span>
                  <div className="trend-track">
                    <div className="trend-fill previous" style={{ width: `${previousBarWidth}%` }} />
                  </div>
                </div>
              </div>
              <div className="company-wallet-tags">
                <span className="badge">{currentMonthMetric?.value ?? "0.00 tCO2e"} current</span>
                <span className="badge">{previousMonthMetric?.value ?? "0.00 tCO2e"} previous</span>
              </div>
            </div>
          </div>
          <div className="content-card score-card hero-chart-card">
            <p className="eyebrow">Real-time ESG integrity</p>
            <h3>Aggregate score</h3>
            <div className="score-ring compact">
              <div className="score-ring-inner">
                <strong>{aggregateMetric.value}</strong>
                <span>Sustainable</span>
              </div>
            </div>
          </div>
          <div className="content-card supplier-metric-card hero-chart-card">
            <p className="eyebrow">Network reach</p>
            <h3>Active suppliers</h3>
            <div className="metric-display compact">{supplierMetric.value}</div>
            <p className="body-copy">Live supplier participation across the company reporting network.</p>
          </div>
        </div>
      ) : (
        <div className="hero-metric-stack">
          {metrics.map((metric) => (
            <div key={metric.label} className="hero-metric-card">
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function SupplierApprovalDebugCard({
  walletAddress,
  variant = "page",
}: {
  walletAddress: string;
  variant?: "page" | "header";
}) {
  const contractAddress = import.meta.env.VITE_CONTRACT_ADDRESS || "Not configured";
  const [approvalState, setApprovalState] = useState<"loading" | "approved" | "not-approved" | "error">("loading");
  const [ownerAddress, setOwnerAddress] = useState<string>("Loading...");
  const [chainId, setChainId] = useState<string>("Loading...");
  const [chainName, setChainName] = useState<string>("Loading...");

  useEffect(() => {
    let cancelled = false;

    const loadStatus = async () => {
      try {
        const [approved, owner, chainInfo] = await Promise.all([
          isSupplierApprovedOnChain(walletAddress),
          getContractOwner(),
          getCurrentChainInfo(),
        ]);

        if (cancelled) {
          return;
        }

        setApprovalState(approved ? "approved" : "not-approved");
        setOwnerAddress(owner);
        setChainId(String(chainInfo.chainId));
        setChainName(chainInfo.name || "dcai");
      } catch {
        if (cancelled) {
          return;
        }

        setApprovalState("error");
        setOwnerAddress("Unavailable");
        setChainId("Unavailable");
        setChainName("Unavailable");
      }
    };

    void loadStatus();

    return () => {
      cancelled = true;
    };
  }, [walletAddress]);

  return (
    <section className={variant === "header" ? "status-strip status-strip-header" : "status-strip"}>
      <div className="status-strip-item">
        <span>Wallet</span>
        <strong>{truncate(walletAddress)}</strong>
      </div>
      <div className="status-strip-item">
        <span>Approval</span>
        <strong>{approvalState === "approved" ? "Verified" : approvalState === "loading" ? "Checking" : "Review needed"}</strong>
      </div>
      <div className="status-strip-item">
        <span>Chain</span>
        <strong>{chainName} / {chainId}</strong>
      </div>
    </section>
  );
}

function PlatformShell({
  role,
  activeView,
  address,
  onNavigate,
  onLogout,
  appData,
  menuOpen,
  onMenuToggle,
  hero,
  children,
}: {
  role: UserRole;
  activeView: CompanyView | SupplierView;
  address: string;
  onNavigate: (view: CompanyView | SupplierView) => void;
  onLogout: () => void;
  appData: AppData;
  menuOpen: boolean;
  onMenuToggle: () => void;
  hero?: {
    eyebrow: string;
    title: string;
    description: string;
    badge: string;
    metrics: Array<{ label: string; value: string }>;
    variant?: "default" | "company" | "supplier-management";
  };
  children: ReactNode;
}) {
  return (
    <div className="platform-shell">
      <TopNavigation role={role} activeView={activeView} address={address} onNavigate={onNavigate} onLogout={onLogout} menuOpen={menuOpen} onMenuToggle={onMenuToggle} />
      <div className={menuOpen ? "platform-layout menu-open" : "platform-layout"}>
        <SideRail role={role} activeView={activeView} address={address} onNavigate={onNavigate} onLogout={onLogout} />
        <main className="platform-main">
          {hero && hero.title ? <ShellHero {...hero} /> : null}
          {children}
        </main>
        <WorkspaceAssistant role={role} address={address} appData={appData} />
      </div>
    </div>
  );
}

function CompanyWorkspace({
  address,
  activeView,
  onNavigate,
  onLogout,
  suppliers,
  reports,
  appData,
  onAddSupplier,
  menuOpen,
  onMenuToggle,
}: {
  address: string;
  activeView: CompanyView;
  onNavigate: (view: CompanyView) => void;
  onLogout: () => void;
  suppliers: AppData["suppliers"];
  reports: ReportSubmission[];
  appData: AppData;
  onAddSupplier: (input: SupplierAccessInput) => Promise<void>;
  menuOpen: boolean;
  onMenuToggle: () => void;
}) {
  const [form, setForm] = useState<SupplierAccessInput>({
    walletAddress: "",
    supplierName: "",
    accessNote: "",
  });
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const aggregateScore = calculateCompanyIntegrityScore(suppliers, reports);
  const submittedReports = reports.filter((report) => report.status === "Submitted").length;
  const now = new Date();
  const currentMonthTotalTonnes = reports
    .filter((report) => {
      const createdAt = new Date(report.createdAt);
      return createdAt.getMonth() === now.getMonth() && createdAt.getFullYear() === now.getFullYear();
    })
    .reduce((sum, report) => sum + buildReportCarbonSummary(report).totalTonnes, 0);
  const previousMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousMonthTotalTonnes = reports
    .filter((report) => {
      const createdAt = new Date(report.createdAt);
      return (
        createdAt.getMonth() === previousMonthDate.getMonth() &&
        createdAt.getFullYear() === previousMonthDate.getFullYear()
      );
    })
    .reduce((sum, report) => sum + buildReportCarbonSummary(report).totalTonnes, 0);
  const emissionsTrendPercent =
    previousMonthTotalTonnes > 0
      ? ((currentMonthTotalTonnes - previousMonthTotalTonnes) / previousMonthTotalTonnes) * 100
      : currentMonthTotalTonnes > 0
        ? 100
        : 0;
  const emissionsTrendLabel = `${emissionsTrendPercent >= 0 ? "↑" : "↓"} ${Math.abs(emissionsTrendPercent).toFixed(1)}%`;
  const finalizedThisMonth = reports.filter((report) => {
    const createdAt = new Date(report.createdAt);
    return (
      report.status === "Approved" &&
      createdAt.getMonth() === now.getMonth() &&
      createdAt.getFullYear() === now.getFullYear()
    );
  }).length;

  const handleSave = async () => {
    setMessage("");

    if (!form.walletAddress.trim()) {
      setMessage("Supplier wallet address cannot be empty.");
      return;
    }

    if (!form.supplierName.trim()) {
      setMessage("Supplier company name cannot be empty.");
      return;
    }

    setIsSaving(true);

    try {
      await onAddSupplier(form);
      setForm({ walletAddress: "", supplierName: "", accessNote: "" });
      setMessage("Supplier saved and approved on-chain.");
    } catch (error) {
      setMessage(formatBlockchainError(error));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PlatformShell
      role="company"
      activeView={activeView}
      address={address}
      onNavigate={(view) => onNavigate(view as CompanyView)}
      onLogout={onLogout}
      appData={appData}
      menuOpen={menuOpen}
      onMenuToggle={onMenuToggle}
      hero={
        activeView === "reports"
          ? undefined
          : {
              eyebrow: activeView === "dashboard" ? "Company profile" : "Supplier management",
              title: activeView === "dashboard" ? COMPANY_NAME : "Supplier onboarding control",
              description:
                activeView === "dashboard"
                  ? "Monitor supplier activity, review incoming disclosures, and manage ESG reporting from one company control surface."
                  : "Approve supplier access, register partner wallets, and keep onboarding moving with a clean control surface.",
              badge: "COMPANY PROFILE",
              variant: activeView === "dashboard" ? "company" : "supplier-management",
              metrics:
                activeView === "dashboard"
                  ? [
                      { label: "Emissions trend", value: emissionsTrendLabel },
                      { label: "Current month CO2", value: formatTonnes(currentMonthTotalTonnes) },
                      { label: "Previous month CO2", value: formatTonnes(previousMonthTotalTonnes) },
                      { label: "Aggregate score", value: String(aggregateScore) },
                      { label: "Active suppliers", value: String(suppliers.length) },
                    ]
                  : [
                      { label: "Active suppliers", value: String(suppliers.length) },
                      { label: "Submitted reports", value: String(submittedReports) },
                    ],
            }
      }
    >
      {activeView === "dashboard" ? (
        <section className="company-dashboard-grid">
          <div className="content-card accountability-banner">
            <div className="accountability-copy">
              <p className="eyebrow">Blockchain connectivity</p>
              <h3>The immutable thread of accountability</h3>
              <p className="body-copy">
                Every node in your supply chain is recorded on a secure ledger, providing unmatched transparency from raw fiber to final garment.
              </p>
              <div className="audit-activity">
                <div className="audit-avatars">
                  <span className="avatar-dot navy" />
                  <span className="avatar-dot clay" />
                  <span className="avatar-dot lime" />
                </div>
                <span>Recent audit activity from 4 global regions</span>
              </div>
            </div>
            <div className="accountability-graphic">
              <span className="signal-dot navy" />
              <span className="signal-dot olive" />
              <span className="signal-dot blue" />
            </div>
          </div>
        </section>
      ) : activeView === "add-supplier" ? (
        <section className="workspace-grid onboarding-grid">
          <div className="content-card onboarding-panel">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Partner portal</p>
                <h3>Supplier onboarding control</h3>
              </div>
              <span className="badge">Step 02 Active</span>
            </div>

            <div className="step-list">
              <div className="step-item complete">
                <span className="step-index">01</span>
                <div>
                  <strong>Connect company wallet</strong>
                  <p>{truncate(address)}</p>
                </div>
              </div>
              <div className="step-item active">
                <span className="step-index">02</span>
                <div>
                  <strong>Approve supplier access</strong>
                  <p>Register supplier identity and grant on-chain submission rights.</p>
                </div>
              </div>
              <div className="step-item">
                <span className="step-index">03</span>
                <div>
                  <strong>Verification review</strong>
                  <p>Confirm traceability data before live reporting begins.</p>
                </div>
              </div>
            </div>

            <form className="form-stack" onSubmit={(event) => event.preventDefault()}>
              <div className="form-section">
                <div className="section-header">
                  <p className="eyebrow">Identity</p>
                  <h4>Supplier profile</h4>
                </div>
                <div className="form-grid">
                  <label className="field">
                    <span>Supplier wallet address</span>
                    <input
                      type="text"
                      placeholder="0x..."
                      value={form.walletAddress}
                      onChange={(event) => setForm((current) => ({ ...current, walletAddress: event.target.value }))}
                    />
                  </label>
                  <label className="field">
                    <span>Supplier company name</span>
                    <input
                      type="text"
                      placeholder="Green Freight Sdn. Bhd."
                      value={form.supplierName}
                      onChange={(event) => setForm((current) => ({ ...current, supplierName: event.target.value }))}
                    />
                  </label>
                  <label className="field">
                    <span>Access note</span>
                    <textarea
                      rows={5}
                      placeholder="Approved to upload emissions, supplier certification, and logistics records."
                      value={form.accessNote}
                      onChange={(event) => setForm((current) => ({ ...current, accessNote: event.target.value }))}
                    />
                  </label>
                </div>
              </div>

              <div className="action-footer">
                <label className="checkbox-row">
                  <input type="checkbox" checked readOnly />
                  <span>I attest that this supplier is approved for ESG onboarding.</span>
                </label>
                <button className="primary-button action-button" type="button" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? "Saving..." : "Record to Blockchain"}
                </button>
              </div>
              {message ? <p className="inline-message">{message}</p> : null}
            </form>
          </div>

          <div className="content-card support-panel">
            <div className="card-heading">
              <div>
                <p className="eyebrow">Approved suppliers</p>
                <h3>Access registry</h3>
              </div>
            </div>
            {suppliers.length === 0 ? (
              <div className="empty-state">
                <strong>No suppliers added yet</strong>
                <p>Add the first partner wallet to start the onboarding workflow.</p>
              </div>
            ) : (
              <div className="timeline-list access-registry-list">
                {suppliers.map((supplier, index) => (
                  <div className="timeline-item ledger-supplier-row" key={supplier.id}>
                    <span className="mini-pill">{String(index + 1).padStart(2, "0")}</span>
                    <div>
                      <strong>{supplier.supplierName}</strong>
                      <p>{truncate(supplier.walletAddress)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : (
        <ReportPage
          audience="company"
          title="Company reports review"
          description="Review supplier emissions, audit readiness, and network-wide carbon footprint records."
          reports={reports}
        />
      )}
    </PlatformShell>
  );
}

function SupplierWorkspace({
  address,
  activeView,
  onNavigate,
  onLogout,
  reports,
  initialSupplierName,
  appData,
  onSubmitReport,
  menuOpen,
  onMenuToggle,
}: {
  address: string;
  activeView: SupplierView;
  onNavigate: (view: SupplierView) => void;
  onLogout: () => void;
  reports: ReportSubmission[];
  initialSupplierName?: string;
  appData: AppData;
  onSubmitReport: (input: ReportSubmissionInput, evidenceFile?: File | null) => Promise<void>;
  menuOpen: boolean;
  onMenuToggle: () => void;
}) {
  const heroData = undefined;

  return (
    <PlatformShell
      role="supplier"
      activeView={activeView}
      address={address}
      onNavigate={(view) => onNavigate(view as SupplierView)}
      onLogout={onLogout}
      appData={appData}
      menuOpen={menuOpen}
      onMenuToggle={onMenuToggle}
      hero={heroData}
    >
      {activeView === "submission" ? (
        <SupplierSubmissionPage
          walletAddress={address}
          initialSupplierName={initialSupplierName}
          onSubmit={onSubmitReport}
        />
      ) : (
        <ReportPage
          audience="supplier"
          title="Supplier reports"
          description="Review your submitted ESG records, traceability anchors, and company-facing disclosures."
          reports={reports}
        />
      )}
    </PlatformShell>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [companyView, setCompanyView] = useState<CompanyView>("add-supplier");
  const [supplierView, setSupplierView] = useState<SupplierView>("submission");
  const [appData, setAppData] = useState<AppData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  const loadData = async () => {
    setIsRefreshing(true);

    try {
      const data = await getAppData();
      setAppData(data);
      setLoadError("");
    } catch (error) {
      const dataError = error as Error;
      setLoadError(dataError.message || "Unable to load ESG data.");
      setAppData({
        companyWallets: [],
        suppliers: [],
        reports: [],
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleLogin = (address: string, role: UserRole) => {
    setSession({ address, role });
    setMenuOpen(false);
    if (role === "company") {
      setCompanyView("dashboard");
    } else {
      setSupplierView("submission");
    }
  };

  const handleLogout = () => {
    setSession(null);
    setMenuOpen(false);
  };

  const refreshData = async () => {
    await loadData();
  };

  const handleAddSupplier = async (input: SupplierAccessInput) => {
    await approveSupplierOnChain(input.walletAddress);
    await createSupplierAccess(input);
    await refreshData();
  };

  const handleSubmitReport = async (input: Parameters<typeof createReportSubmission>[0], evidenceFile?: File | null) => {
    // Hybrid submission flow:
    // 1. Hash the full report client-side
    // 2. Upload the full report payload to Pinata
    // 3. Anchor only the hash on DCAI
    // 4. Save the resulting metadata to Supabase/local storage
    const reportHash = hashReportPayload(input);
    let shouldAttemptOnChainAnchor = true;
    const scoreSnapshot = calculateReportScore(input);

    try {
      if (await isReportHashAnchoredPublic(reportHash)) {
        throw new Error("This exact report payload was already anchored on-chain. Change a field or reporting period before resubmitting.");
      }
    } catch (error) {
      if (isUnsupportedReportAnchoringError(error)) {
        shouldAttemptOnChainAnchor = false;
      } else {
        throw error;
      }
    }

    const evidenceUpload = evidenceFile
      ? await uploadEvidenceAsset(evidenceFile, {
          walletAddress: input.walletAddress,
          supplierName: input.supplierName,
          reportingPeriod: input.reportingPeriod,
        })
      : undefined;

    const pinataUpload = await uploadReportSnapshot({
      ...input,
      reportHash,
      evidence: evidenceUpload,
      snapshotMetrics: {
        totalTonnes: scoreSnapshot.totalTonnes,
        score: scoreSnapshot.score,
        scoringModel: scoreSnapshot.scoringModel,
        breakdown: scoreSnapshot.breakdown,
        components: {
          supplierEmissions: scoreSnapshot.summary.supplierEmissions,
          manufacturerProcessEmissions: scoreSnapshot.summary.manufacturerProcessEmissions,
          energyCo2Tonnes: scoreSnapshot.summary.energyCo2Tonnes,
          logisticsCo2Tonnes: scoreSnapshot.summary.logisticsCo2Tonnes,
        },
      },
    });
    let chainSubmittedAt: string | undefined;
    let txHash: string | undefined;

    if (shouldAttemptOnChainAnchor) {
      const anchorResult = await submitReportHashOnChain(reportHash);
      txHash = anchorResult.txHash;

      try {
        const anchor = await getReportAnchorPublic(reportHash);
        if (anchor.exists) {
          chainSubmittedAt = new Date(anchor.submittedAt * 1000).toISOString();
        }
      } catch (error) {
        if (!isUnsupportedReportAnchoringError(error)) {
          // Keep local submission flow working even if the public RPC read is temporarily unavailable.
        }
      }
    }

    await createReportSubmission({
      ...input,
      reportHash,
      reportCid: pinataUpload.cid,
      reportUrl: pinataUpload.url,
      evidenceCid: evidenceUpload?.cid,
      evidenceUrl: evidenceUpload?.url,
      evidenceFileName: evidenceUpload?.fileName,
      evidenceFileType: evidenceUpload?.fileType,
      evidenceSize: evidenceUpload?.size,
      txHash,
      chainSubmittedAt,
    });

    const supabaseError = getLastSupabaseError();
    if (supabaseError) {
      throw new Error(
        txHash
          ? `Report anchored on-chain, but Supabase storage failed: ${supabaseError}`
          : `Report uploaded to Pinata, but Supabase storage failed: ${supabaseError}`
      );
    }

    await refreshData();
    setSupplierView("reports");
  };

  if (!appData || isRefreshing) {
    return (
      <div className="app-shell centered-shell">
        <div className="content-card">
          <p className="eyebrow">Loading</p>
          <h3>Preparing ESG workspace</h3>
          <p className="body-copy">{loadError || "Loading suppliers, reports, and access settings..."}</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <DashboardPage onLogin={handleLogin} companyWallets={appData.companyWallets} />;
  }

  if (session.role === "company") {
    return (
      <CompanyWorkspace
        address={session.address}
        activeView={companyView}
        onNavigate={setCompanyView}
        onLogout={handleLogout}
        suppliers={appData.suppliers}
        reports={appData.reports}
        appData={appData}
        onAddSupplier={handleAddSupplier}
        menuOpen={menuOpen}
        onMenuToggle={() => setMenuOpen(!menuOpen)}
      />
    );
  }

  const normalizedAddress = normalizeWallet(session.address);
  const supplierReports = appData.reports.filter((report) => report.walletAddress === normalizedAddress);
  const supplierProfile = appData.suppliers.find((supplier) => supplier.walletAddress === normalizedAddress);

  return (
    <SupplierWorkspace
      address={session.address}
      activeView={supplierView}
      onNavigate={setSupplierView}
      onLogout={handleLogout}
      reports={supplierReports}
      initialSupplierName={supplierProfile?.supplierName}
      appData={appData}
      onSubmitReport={handleSubmitReport}
      menuOpen={menuOpen}
      onMenuToggle={() => setMenuOpen(!menuOpen)}
    />
  );
}
