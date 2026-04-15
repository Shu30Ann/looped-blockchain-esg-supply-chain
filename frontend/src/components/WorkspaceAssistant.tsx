import { useEffect, useMemo, useRef, useState } from "react";
import type { AppData, ReportSubmission, SupplierAccess, UserRole } from "../types";

type AssistantMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
};

type WorkspaceAssistantProps = {
  role: UserRole;
  address: string;
  appData: AppData;
};

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function truncate(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getVerificationLabel(status?: ReportSubmission["verificationStatus"]) {
  switch (status) {
    case "Anchored":
      return "anchored on-chain";
    case "Mismatch":
      return "hash mismatch";
    case "Unavailable":
      return "verification unavailable";
    case "Pending":
      return "waiting for anchor";
    default:
      return "not yet verified";
  }
}

function describeReport(report: ReportSubmission) {
  const pieces = [
    `${report.supplierName} for ${report.reportingPeriod}`,
    `status ${report.status.toLowerCase()}`,
    getVerificationLabel(report.verificationStatus),
  ];

  if (report.txHash) {
    pieces.push(`tx ${report.txHash.slice(0, 10)}...`);
  }

  return pieces.join(", ");
}

function describeSupplier(supplier: SupplierAccess, reportCount: number) {
  return `${supplier.supplierName} at ${truncate(supplier.walletAddress)} with ${reportCount} report${reportCount === 1 ? "" : "s"} on record`;
}

function findSupplier(query: string, suppliers: SupplierAccess[]) {
  return suppliers.find((supplier) => {
    const normalizedName = normalizeText(supplier.supplierName);
    const normalizedWallet = normalizeText(supplier.walletAddress);
    return query.includes(normalizedName) || query.includes(normalizedWallet) || normalizedName.includes(query);
  });
}

function buildReply(query: string, role: UserRole, address: string, appData: AppData) {
  const normalizedQuery = normalizeText(query);
  const currentWallet = address.trim().toLowerCase();
  const roleReports = role === "supplier"
    ? appData.reports.filter((report) => report.walletAddress === currentWallet)
    : appData.reports;
  const latestReport = roleReports[0] ?? appData.reports[0];
  const supplierMatch = findSupplier(normalizedQuery, appData.suppliers);

  if (!normalizedQuery) {
    return "Type a question about suppliers, reports, approvals, or onboarding. I can summarize what is in the workspace right now.";
  }

  if (supplierMatch) {
    const supplierReports = appData.reports.filter((report) => report.walletAddress === supplierMatch.walletAddress);
    const latestSupplierReport = supplierReports[0];

    return [
      describeSupplier(supplierMatch, supplierReports.length),
      latestSupplierReport ? `Latest report: ${describeReport(latestSupplierReport)}.` : "No report has been submitted for this supplier yet.",
    ].join(" ");
  }

  if (normalizedQuery.includes("who is approved") || normalizedQuery.includes("approved suppliers") || normalizedQuery.includes("active suppliers")) {
    if (appData.suppliers.length === 0) {
      return "No suppliers are registered yet. Use the Supplier onboarding flow to add the first partner wallet.";
    }

    const summary = appData.suppliers.slice(0, 4).map((supplier) => supplier.supplierName).join(", ");
    const moreCount = Math.max(0, appData.suppliers.length - 4);
    return moreCount > 0
      ? `There are ${appData.suppliers.length} approved supplier${appData.suppliers.length === 1 ? "" : "s"}. Recent entries: ${summary}, and ${moreCount} more.`
      : `There are ${appData.suppliers.length} approved supplier${appData.suppliers.length === 1 ? "" : "s"}: ${summary}.`;
  }

  if (normalizedQuery.includes("latest report") || normalizedQuery.includes("most recent report") || normalizedQuery.includes("last report") || normalizedQuery.includes("recent report")) {
    if (!latestReport) {
      return role === "supplier"
        ? "You have not submitted a report yet. Open the ESG disclosure workspace to start a new submission."
        : "There are no reports in the workspace yet.";
    }

    return `Latest report: ${describeReport(latestReport)}.`;
  }

  if (normalizedQuery.includes("how do i submit") || normalizedQuery.includes("submit report") || normalizedQuery.includes("upload report") || normalizedQuery.includes("how to submit")) {
    return "Open the Onboarding tab, fill in the ESG fields, attach any evidence, confirm the attestation, and then submit. The app hashes the payload and stores the snapshot for verification.";
  }

  if (normalizedQuery.includes("how do i add supplier") || normalizedQuery.includes("approve supplier") || normalizedQuery.includes("supplier onboarding")) {
    return "Open the Suppliers tab, enter the wallet address, company name, and access note, then record the approval. That saves the supplier profile and grants submission access.";
  }

  if (normalizedQuery.includes("what is my status") || normalizedQuery.includes("my status") || normalizedQuery.includes("am i approved") || normalizedQuery.includes("approval status")) {
    if (role === "supplier") {
      return latestReport
        ? `Your supplier workspace is active. Latest submission: ${describeReport(latestReport)}.`
        : "Your wallet is approved for supplier access, but no report has been submitted yet.";
    }

    return `Company access is active. There are ${appData.suppliers.length} approved supplier${appData.suppliers.length === 1 ? "" : "s"} and ${appData.reports.length} report${appData.reports.length === 1 ? "" : "s"} in the workspace.`;
  }

  if (normalizedQuery.includes("carbon") || normalizedQuery.includes("footprint") || normalizedQuery.includes("emissions")) {
    if (!latestReport) {
      return "I do not see any submitted reports yet, so there is no footprint to summarize.";
    }

    return `The latest report is ${latestReport.reportingPeriod} for ${latestReport.supplierName}. It captures supplier emissions ${latestReport.supplierEmissions || "not set"}, manufacturing emissions ${latestReport.manufacturerEmissions || "not set"}, and logistics data ${latestReport.logisticsFuel || "not set"}.`;
  }

  if (normalizedQuery.includes("dashboard") || normalizedQuery.includes("reports") || normalizedQuery.includes("onboarding")) {
    return role === "company"
      ? `You are in the company workspace. Dashboard shows overview metrics, Reports shows submissions, and Suppliers lets you approve partner wallets. Current data: ${appData.suppliers.length} supplier${appData.suppliers.length === 1 ? "" : "s"}, ${appData.reports.length} report${appData.reports.length === 1 ? "" : "s"}.`
      : `You are in the supplier workspace. Onboarding is where you draft and submit ESG data, and Reports shows your saved submissions. Current wallet: ${truncate(currentWallet)}.`;
  }

  if (normalizedQuery.includes("help") || normalizedQuery.includes("what can you do") || normalizedQuery.includes("hello") || normalizedQuery.includes("hi")) {
    return role === "company"
      ? "I can summarize suppliers, report status, approval counts, and onboarding steps. Try asking: 'Who is approved?', 'What is the latest report?', or 'How do I add supplier?'."
      : "I can explain onboarding, report submission, your latest submission, and current status. Try asking: 'How do I submit a report?', 'What is my status?', or 'What is my latest report?'.";
  }

  if (role === "supplier") {
    return "I can help with supplier onboarding, ESG report submission, and your latest workspace status. Ask me about your report, approval state, or the next step in onboarding.";
  }

  return "I can help with supplier onboarding, report status, approval counts, and verification details. Ask me about the latest report or approved suppliers.";
}

export default function WorkspaceAssistant({ role, address, appData }: WorkspaceAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: crypto.randomUUID(),
      role: "assistant",
      text:
        role === "company"
          ? "I can summarize supplier approvals, report status, and onboarding steps. Ask me things like 'Who is approved?' or 'What is the latest report?'."
          : "I can help with report submission, approval status, and the latest ESG workspace data. Ask me things like 'How do I submit a report?' or 'What is my status?'.",
    },
  ]);
  const messageListRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(
    () =>
      role === "company"
        ? ["Who is approved?", "What is the latest report?", "How do I add supplier?"]
        : ["How do I submit a report?", "What is my status?", "My latest report?"],
    [role],
  );

  useEffect(() => {
    const element = messageListRef.current;
    if (!element) {
      return;
    }

    element.scrollTop = element.scrollHeight;
  }, [messages]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    const userMessage: AssistantMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmed,
    };

    const assistantMessage: AssistantMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      text: buildReply(trimmed, role, address, appData),
    };

    setMessages((current) => [...current, userMessage, assistantMessage]);
    setDraft("");
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        className="assistant-launcher"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-controls="workspace-assistant-panel"
      >
        <span className="assistant-launcher-mark">AI</span>
        <span>
          <strong>Workspace Assistant</strong>
          <small>{role === "company" ? "Company support" : "Supplier support"}</small>
        </span>
      </button>

      {isOpen ? (
        <section className="assistant-panel" id="workspace-assistant-panel" aria-label="Workspace assistant">
          <header className="assistant-header">
            <div>
              <p className="eyebrow">Local assistant</p>
              <strong>Workspace Assistant</strong>
              <p>{truncate(address)}</p>
            </div>
            <button type="button" className="assistant-close-button" onClick={() => setIsOpen(false)}>
              Close
            </button>
          </header>

          <div className="assistant-suggestions" aria-label="Suggested questions">
            {suggestions.map((suggestion) => (
              <button key={suggestion} type="button" className="assistant-chip" onClick={() => sendMessage(suggestion)}>
                {suggestion}
              </button>
            ))}
          </div>

          <div className="assistant-messages" ref={messageListRef} aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={message.role === "user" ? "assistant-message user" : "assistant-message"}>
                <span>{message.text}</span>
              </div>
            ))}
          </div>

          <form
            className="assistant-input-row"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage(draft);
            }}
          >
            <input
              type="text"
              className="assistant-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about suppliers, reports, or onboarding..."
            />
            <button type="submit" className="assistant-send-button">
              Send
            </button>
          </form>
        </section>
      ) : null}
    </>
  );
}