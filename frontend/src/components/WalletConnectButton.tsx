export function WalletConnectButton({
  label = "Connect with MetaMask",
  onClick,
  disabled = false,
}: {
  label?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button className="wallet-button" type="button" onClick={onClick} disabled={disabled}>
      <span className="wallet-button-icon" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <rect width="40" height="40" rx="12" fill="#F6851B" />
          <path d="M31.2 9 21.5 16.2l1.8-4.4L31.2 9Z" fill="#E2761B" />
          <path d="M8.8 9 18.4 16.3l-1.7-4.5L8.8 9Z" fill="#E2761B" />
          <path d="M27.7 25.8 25.2 30l5.4 1.5 1.6-5.3-4.5-.4Z" fill="#E2761B" />
          <path d="m7.9 26.2 1.5 5.3L14.8 30l-2.5-4.2-4.4.4Z" fill="#E2761B" />
          <path d="m14.5 20.6-1.5 2.3 5.5.2-.2-5.9-3.8 3.4Z" fill="#763E1A" />
          <path d="m25.5 20.6-3.8-3.4-.2 5.9 5.5-.2-1.5-2.3Z" fill="#763E1A" />
        </svg>
      </span>
      <span>{label}</span>
    </button>
  );
}
