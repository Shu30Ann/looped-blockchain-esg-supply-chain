import { useEffect, useState } from "react";
import { WalletConnectButton } from "../components/WalletConnectButton";
import type { UserRole } from "../types";
import { formatBlockchainError, isSupplierApprovedOnChain } from "../lib/blockchain";
import logoImage from "../assets/logoped.png";
import logoTaglineImage from "../assets/logo_tagline.png";
import backgroundImage from "../assets/background.png";

export interface DashboardPageProps {
  onLogin?: (address: string, role: Exclude<UserRole, null>) => void;
  companyWallets?: string[];
}

function getRoleFromAddress(
  address: string,
  companyWallets: string[]
): "company" | "pending-supplier-check" {
  return companyWallets.includes(address.toLowerCase())
    ? "company"
    : "pending-supplier-check";
}

function truncate(address: string) {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

type Status = "idle" | "connecting" | "connected" | "error" | "unauthorized";

export default function WalletLoginPage(props: DashboardPageProps) {
  const { onLogin, companyWallets = [] } = props;

  const [status, setStatus] = useState<Status>("idle");
  const [address, setAddress] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [dots, setDots] = useState("");
  const [networkLabel, setNetworkLabel] = useState("DCAI L3 Testnet");
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    if (status !== "connecting") return;
    const id = window.setInterval(
      () => setDots((d) => (d.length >= 3 ? "" : d + ".")),
      400
    );
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (status === "connected" && address && role) onLogin?.(address, role);
  }, [address, onLogin, role, status]);

  useEffect(() => {
    const splashTimer = window.setTimeout(() => {
      setShowSplash(false);
    }, 1900);

    return () => window.clearTimeout(splashTimer);
  }, []);

  const handleConnect = async () => {
    if (!window.ethereum) {
      setStatus("error");
      setErrorMsg("MetaMask not detected. Please install it first.");
      return;
    }

    setStatus("connecting");
    setErrorMsg("");

    try {
      const accounts = (await window.ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];
      const walletAddress = accounts[0];

      const chainId = (await window.ethereum.request({
        method: "eth_chainId",
      })) as string;
      setNetworkLabel(
        chainId === "0x4809" ? "DCAI L3 Testnet" : `Chain ${chainId}`
      );
      setAddress(walletAddress);

      const detectedRole = getRoleFromAddress(walletAddress, companyWallets);

      if (detectedRole === "company") {
        setRole("company");
        setStatus("connected");
        return;
      }

      const approved = await isSupplierApprovedOnChain(walletAddress);
      if (!approved) {
        setRole(null);
        setStatus("unauthorized");
        setErrorMsg("This wallet is not approved in the ESG supplier registry.");
        return;
      }

      setRole("supplier");
      setStatus("connected");
    } catch (error) {
      setStatus("error");
      setErrorMsg(formatBlockchainError(error));
    }
  };

  const stepDone = (n: 1 | 2 | 3) => {
    if (n === 1) return status === "connected";
    if (n === 2) return status === "connected" && !!role;
    return false;
  };

  return (
    <>
      <style>{`
        .wallet-shell {
          min-height: 100vh;
          background-image: url('${backgroundImage}');
          background-size: cover;
          background-position: center;
          background-attachment: fixed;
          background-color: rgba(237, 233, 223, 0.85);
          background-blend-mode: overlay;
          font-family: "Space Grotesk", sans-serif;
          position: relative;
          overflow: hidden;
        }

        .wallet-splash {
          position: fixed;
          inset: 0;
          z-index: 20;
          display: grid;
          place-items: center;
          background:
            radial-gradient(circle at top, rgba(255, 255, 255, 0.98), rgba(247, 242, 231, 0.95) 56%, rgba(237, 233, 223, 0.98)),
            linear-gradient(180deg, #f7f2e7 0%, #ede9df 100%);
          animation: splashFade 1.9s ease forwards;
          pointer-events: none;
        }

        .wallet-splash-card {
          display: grid;
          justify-items: center;
          gap: 18px;
          padding: 28px 32px;
        }

        .wallet-splash-logo {
          width: min(560px, 78vw);
          height: auto;
          object-fit: contain;
          animation: splashLogoRise 1.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          transform-origin: center;
          filter: drop-shadow(0 22px 36px rgba(17, 40, 74, 0.08));
        }

        .wallet-splash-tag {
          font-size: 0.82rem;
          letter-spacing: 0.26em;
          text-transform: uppercase;
          color: rgba(23, 33, 61, 0.52);
          opacity: 0;
          animation: splashTagIn 0.6s ease 0.35s forwards;
        }

        .wallet-topbar {
          background: rgba(251, 248, 242, 0.94);
          border-bottom: 1px solid rgba(26, 50, 90, 0.1);
          padding: 4px 12px;
          min-height: 46px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          box-shadow: 0 12px 34px rgba(26, 50, 90, 0.07);
          backdrop-filter: blur(10px);
          overflow: hidden;
          animation: headerPanIn 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
        }

        .wallet-brand {
          display: flex;
          align-items: center;
          flex-shrink: 0;
          will-change: transform, opacity;
          animation: headerPanLeft 1s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both;
        }

        .wallet-brand img {
          display: block;
          width: auto;
          height: clamp(72px, 7vw, 92px);
          object-fit: contain;
          will-change: transform, opacity;
          animation: headerPanLeft 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.14s both;
        }

        .wallet-topbar-copy {
          width: min(100%, 360px);
          margin-left: auto;
          display: grid;
          gap: 2px;
          text-align: right;
          justify-items: end;
          will-change: transform, opacity;
          animation: headerPanRight 1.05s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both;
        }

        .wallet-topbar-copy p {
          margin: 0;
          font-size: 0.82rem;
          line-height: 1.26;
          color: rgba(23, 33, 61, 0.82);
          text-wrap: balance;
          max-width: 35ch;
          will-change: transform, opacity;
          animation: headerPanRight 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.28s both;
        }

        .wallet-stage {
          display: flex;
          align-items: center;
          justify-content: center;
          padding-top: 20px;
          padding: 28px 18px;
          min-height: calc(80vh - 74px);
          flex-direction: column;
          gap: 18px;
        }

        .wallet-slogan {
          text-align: center;
          display: grid;
          gap: 14px;
          justify-items: center;
        }

        .wallet-slogan-logo {
          width: min(360px, 72vw);
          height: auto;
          object-fit: contain;
          filter: drop-shadow(0 18px 30px rgba(17, 40, 74, 0.08));
        }

        .wallet-slogan h3 {
          font-size: clamp(1.35rem, 2.3vw, 2.1rem);
          font-weight: 600;
          color: var(--navy);
          margin: 0;
          letter-spacing: -0.02em;
          line-height: 1.08;
          max-width: 26ch;
        }

        .wallet-panel {
          max-width: 520px;
          width: 100%;
          background: rgba(251, 248, 242, 0.96);
          border-radius: 24px;
          box-shadow: 0 18px 40px rgba(26, 50, 90, 0.08);
          overflow: hidden;
          border: 1px solid rgba(26, 50, 90, 0.1);
        }

        .wallet-panel-head {
          padding: 20px 22px 0 22px;
        }

        .wallet-panel-logo {
          width: min(220px, 48vw);
          height: auto;
          display: block;
          margin-bottom: 14px;
          object-fit: contain;
        }

        .wallet-eyebrow {
          font-size: 0.74rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: rgba(23, 33, 61, 0.68);
          margin-bottom: 8px;
        }

        .wallet-panel-head h2 {
          font-size: 1.46rem;
          font-weight: 600;
          color: #1a325a;
          margin: 0 0 8px 0;
          letter-spacing: -0.02em;
        }

        .wallet-panel-head p {
          color: #17213d;
          line-height: 1.35;
          font-size: 0.88rem;
          margin: 0;
        }

        .wallet-panel-body {
          padding: 20px 22px;
        }

        .wallet-steps {
          list-style: none;
          margin: 0 0 14px 0;
          padding: 0;
        }

        .wallet-step {
          display: flex;
          gap: 12px;
          margin-bottom: 12px;
        }

        .wallet-step-num {
          width: 26px;
          height: 26px;
          background: #e2dbcf;
          border-radius: 999px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 0.76rem;
          color: #1a325a;
          flex-shrink: 0;
        }

        .wallet-step-num.done {
          background: #1a325a;
          color: #fff;
          font-size: 0.75rem;
          font-weight: 500;
        }

        .wallet-step-text {
          flex: 1;
          font-size: 0.75rem;
          color: rgba(23, 33, 61, 0.68);
          line-height: 1.3;
        }

        .wallet-step-text strong {
          display: block;
          font-size: 0.87rem;
          color: #1a325a;
          margin-bottom: 2px;
        }

        .wallet-divider {
          margin: 12px 0;
          border: none;
          border-top: 1px solid rgba(26, 50, 90, 0.1);
        }

        .wallet-status {
          padding: 9px 12px;
          border-radius: 12px;
          margin-bottom: 12px;
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 0.8rem;
        }

        .wallet-status.connecting {
          background: #ede9df;
          color: #964b36;
        }

        .wallet-status.success {
          background: #e8f5e9;
          color: #1b5e20;
        }

        .wallet-status.error {
          background: #ffebee;
          color: #b71c1c;
        }

        .wallet-spinner {
          width: 18px;
          height: 18px;
          border: 2px solid #964b36;
          border-top-color: transparent;
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
        }

        .wallet-dot {
          width: 8px;
          height: 8px;
          border-radius: 999px;
          display: inline-block;
        }

        .wallet-dot.success {
          background: #4caf50;
          box-shadow: 0 0 0 2px #c8e6c9;
        }

        .wallet-dot.error {
          background: #f44336;
          box-shadow: 0 0 0 2px #ffcdd2;
        }

        .wallet-chip {
          display: inline-block;
          margin-left: 10px;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 0.7rem;
          font-weight: 500;
        }

        .wallet-chip.company {
          background: #e8eaf6;
          color: #1a325a;
        }

        .wallet-chip.supplier {
          background: #c8e6c9;
          color: #1b5e20;
        }

        .wallet-install-link {
          display: block;
          text-align: center;
          margin-top: 10px;
          font-size: 0.76rem;
          color: rgba(23, 33, 61, 0.68);
          text-decoration: none;
        }

        .wallet-install-link:hover {
          color: #1a325a;
          text-decoration: underline;
        }

        .wallet-network-row {
          margin-top: 12px;
          padding-top: 10px;
          border-top: 1px solid rgba(26, 50, 90, 0.1);
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.7rem;
        }

        .wallet-panel .wallet-button {
          padding: 12px 16px;
          border-radius: 14px;
          font-size: 0.88rem;
        }

        .wallet-panel .wallet-button-icon {
          width: 22px;
          height: 22px;
        }

        .wallet-network-label {
          display: flex;
          align-items: center;
          gap: 8px;
          color: rgba(23, 33, 61, 0.68);
          font-weight: 500;
        }

        .wallet-pulse {
          width: 8px;
          height: 8px;
          background: #4caf50;
          border-radius: 999px;
          animation: pulse 1.5s ease-in-out infinite;
        }

        .wallet-network-val {
          color: #1a325a;
          font-family: "Space Grotesk", sans-serif;
          font-weight: 500;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.2); }
        }

        @keyframes splashLogoRise {
          0% {
            opacity: 0;
            transform: translateY(22px) scale(0.9);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes splashTagIn {
          to {
            opacity: 1;
          }
        }

        @keyframes splashFade {
          0%, 72% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            visibility: hidden;
          }
        }

        @keyframes headerPanIn {
          from {
            opacity: 0;
            transform: translateY(-16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes headerPanLeft {
          from {
            opacity: 0;
            transform: translateX(-96px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes headerPanRight {
          from {
            opacity: 0;
            transform: translateX(110px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @media (max-width: 640px) {
          .wallet-topbar {
            padding: 6px 12px;
            min-height: auto;
            flex-direction: column;
            align-items: flex-start;
          }

          .wallet-brand img {
            height: auto;
            width: min(280px, 72vw);
          }

          .wallet-topbar-copy {
            text-align: left;
            margin-left: 0;
            width: 100%;
            justify-items: start;
          }

          .wallet-panel-body {
            padding: 24px;
          }

          .wallet-panel-head {
            padding: 24px 24px 0 24px;
          }

          .wallet-panel-head h2 {
            font-size: 1.5rem;
          }
        }
      `}</style>

      <div className="wallet-shell">
        {showSplash ? (
          <div className="wallet-splash" aria-hidden="true">
            <div className="wallet-splash-card">
              <img className="wallet-splash-logo" src={logoTaglineImage} alt="Logoped" />
              <span className="wallet-splash-tag">ESG reporting portal</span>
            </div>
          </div>
        ) : null}

        <header className="wallet-topbar">
          <div className="wallet-brand">
            <img src={logoTaglineImage} alt="Logoped" />
          </div>
          <div className="wallet-topbar-copy">
            <p>
              A blockchain-based system where ESG data is recorded across every stage of the
              supply chain and automatically transformed into verifiable corporate reports.
            </p>
          </div>
        </header>

        <main className="wallet-stage">
          <div className="wallet-slogan">
            <h3
              style={{
                color: "#000000",
                backgroundColor: "rgba(255, 255, 255, 0.35)",
                padding: "10px 18px",
                borderRadius: "12px",
              }}
            >
              Connect Your Wallet
            </h3>
          </div>

          <div className="wallet-panel">
            <div className="wallet-panel-head">
              <p className="wallet-eyebrow">Partner portal</p>
              <p>Verify your identity on-chain to access your ESG workspace.</p>
            </div>

            <div className="wallet-panel-body">
              <ol className="wallet-steps">
                {[
                  { label: "Connect MetaMask", sub: "Approve the request in your wallet extension." },
                  { label: "Role detection", sub: "Company or supplier access granted automatically." },
                  { label: "Enter workspace", sub: "Upload ESG data and submit to the ledger." },
                ].map(({ label, sub }, i) => (
                  <li key={i} className="wallet-step">
                    <div className={`wallet-step-num${stepDone((i + 1) as 1 | 2 | 3) ? " done" : ""}`}>
                      {stepDone((i + 1) as 1 | 2 | 3) ? "✓" : i + 1}
                    </div>
                    <div className="wallet-step-text">
                      <strong>{label}</strong>
                      {sub}
                    </div>
                  </li>
                ))}
              </ol>

              <hr className="wallet-divider" />

              {status === "connecting" && (
                <div className="wallet-status connecting">
                  <span className="wallet-spinner" />
                  <span>Connecting{dots}</span>
                </div>
              )}

              {status === "connected" && address && role && (
                <div className="wallet-status success">
                  <span className="wallet-dot success" />
                  <span>
                    {truncate(address)} verified
                    <span className={`wallet-chip ${role}`}>
                      {role === "company" ? "Company access" : "Supplier access"}
                    </span>
                  </span>
                </div>
              )}

              {(status === "error" || status === "unauthorized") && (
                <div className="wallet-status error">
                  <span className="wallet-dot error" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <WalletConnectButton
                onClick={handleConnect}
                label={status === "connected" ? "Enter workspace" : "Connect with MetaMask"}
                disabled={status === "connecting"}
              />

              <a
                className="wallet-install-link"
                href="https://metamask.io/download/"
                target="_blank"
                rel="noreferrer"
              >
                Don't have MetaMask? Install it →
              </a>

              <div className="wallet-network-row">
                <span className="wallet-network-label">
                  <span className="wallet-pulse" />
                  Network
                </span>
                <span className="wallet-network-val">{networkLabel}</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
