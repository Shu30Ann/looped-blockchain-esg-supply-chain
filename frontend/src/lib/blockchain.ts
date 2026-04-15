import {
  BrowserProvider,
  Contract,
  getAddress,
  isAddress,
} from "ethers";

declare global {
  interface Window {
    ethereum?: {
      request: (args: {
        method: string;
        params?: unknown[] | object;
      }) => Promise<unknown>;
      on?: (event: string, handler: (...args: unknown[]) => void) => void;
      removeListener?: (
        event: string,
        handler: (...args: unknown[]) => void
      ) => void;
    };
  }
}

const DCAI_NETWORK = {
  chainId: "0x4809",
  chainName: "DCAI L3 Testnet",
  nativeCurrency: {
    name: "ETH",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: [import.meta.env.VITE_DCAI_RPC_URL || "http://139.180.188.61:8545"],
  blockExplorerUrls: ["http://139.180.140.143:3002"],
} as const;

const CONTRACT_ABI = [
  "function owner() view returns (address)",
  "function approveSupplier(address supplier)",
  "function revokeSupplier(address supplier)",
  "function isApprovedSupplier(address supplier) view returns (bool)",
  "function submitReportHash(bytes32 reportHash)",
] as const;

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS ?? "";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getEthereumProvider() {
  if (!window.ethereum) {
    throw new Error("MetaMask is not installed.");
  }
  return window.ethereum;
}

async function getBrowserProvider() {
  return new BrowserProvider(getEthereumProvider());
}

function getResolvedContractAddress() {
  const address = CONTRACT_ADDRESS.trim();

  if (!address) {
    throw new Error("VITE_CONTRACT_ADDRESS is not configured.");
  }
  if (!isAddress(address)) {
    throw new Error("VITE_CONTRACT_ADDRESS is not a valid contract address.");
  }

  return getAddress(address);
}

function toReadableWriteError(error: unknown, functionName: string) {
  const contractError = error as { code?: string; shortMessage?: string; message?: string };

  if (contractError.code === "CALL_EXCEPTION") {
    return new Error(
      `The deployed contract at ${getResolvedContractAddress()} does not appear to support ${functionName}. Update VITE_CONTRACT_ADDRESS to the latest ESGRegistry deployment.`
    );
  }

  return error instanceof Error ? error : new Error(`Unable to call ${functionName} on the configured contract.`);
}

// All reads go through MetaMask (BrowserProvider) — no separate RPC URL needed.
async function getReadContract() {
  const provider = await getBrowserProvider();
  return new Contract(getResolvedContractAddress(), CONTRACT_ABI, provider);
}

async function getWriteContract() {
  const provider = await getBrowserProvider();
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  return new Contract(getResolvedContractAddress(), CONTRACT_ABI, signer);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function approveSupplierOnChain(walletAddress: string) {
  if (!isAddress(walletAddress)) {
    throw new Error("Supplier wallet address is invalid.");
  }

  await ensureDCAINetwork();

  const normalizedAddress = getAddress(walletAddress);
  const alreadyApproved = await isSupplierApprovedOnChain(normalizedAddress);

  if (alreadyApproved) {
    throw new Error("Supplier is already approved.");
  }

  const contract = await getWriteContract();
  const tx = await contract.approveSupplier(normalizedAddress);
  const receipt = await tx.wait();

  return { txHash: receipt?.hash ?? tx.hash };
}

export async function revokeSupplierOnChain(walletAddress: string) {
  if (!isAddress(walletAddress)) {
    throw new Error("Supplier wallet address is invalid.");
  }

  await ensureDCAINetwork();

  const normalizedAddress = getAddress(walletAddress);
  const contract = await getWriteContract();
  const tx = await contract.revokeSupplier(normalizedAddress);
  const receipt = await tx.wait();

  return { txHash: receipt?.hash ?? tx.hash };
}

export async function isSupplierApprovedOnChain(walletAddress: string) {
  if (!isAddress(walletAddress)) return false;

  const contract = await getReadContract();
  return Boolean(await contract.isApprovedSupplier(getAddress(walletAddress)));
}

export async function getContractOwner() {
  const contract = await getReadContract();
  return String(await contract.owner());
}

export async function getCurrentBlockNumber() {
  const provider = await getBrowserProvider();
  return await provider.getBlockNumber();
}

export async function getCurrentChainInfo() {
  const provider = await getBrowserProvider();
  const network = await provider.getNetwork();

  return {
    chainId: Number(network.chainId),
    name: network.name,
  };
}

export async function getConnectedWalletAddress() {
  const provider = await getBrowserProvider();
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  return await signer.getAddress();
}

export async function submitReportHashOnChain(reportHash: string) {
  if (!reportHash.trim()) {
    throw new Error("Report hash is required before anchoring on-chain.");
  }

  await ensureDCAINetwork();

  const connectedWallet = await getConnectedWalletAddress();
  const approved = await isSupplierApprovedOnChain(connectedWallet);

  if (!approved) {
    throw new Error("The connected wallet is not approved on-chain for supplier submissions.");
  }

  const contract = await getWriteContract();
  let tx;

  try {
    tx = await contract.submitReportHash(reportHash);
  } catch (error) {
    throw toReadableWriteError(error, "submitReportHash(bytes32)");
  }

  const receipt = await tx.wait();

  return { txHash: receipt?.hash ?? tx.hash };
}

export async function ensureDCAINetwork(expectedChainId = 18441) {
  const provider = await getBrowserProvider();
  const network = await provider.getNetwork();

  if (Number(network.chainId) !== expectedChainId) {
    try {
      await getEthereumProvider().request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: DCAI_NETWORK.chainId }],
      });
    } catch (error) {
      const switchError = error as { code?: number; message?: string };

      if (switchError.code === 4902) {
        await getEthereumProvider().request({
          method: "wallet_addEthereumChain",
          params: [DCAI_NETWORK],
        });
      } else {
        throw new Error(
          `Wrong network detected. Please switch MetaMask to DCAI L3 Testnet (Chain ID ${expectedChainId}).`
        );
      }
    }

    const refreshedNetwork = await provider.getNetwork();

    if (Number(refreshedNetwork.chainId) !== expectedChainId) {
      throw new Error(
        `Wrong network detected. Please switch MetaMask to DCAI L3 Testnet (Chain ID ${expectedChainId}).`
      );
    }
  }

  return true;
}

export function getBlockchainStatus() {
  if (!CONTRACT_ADDRESS.trim()) {
    return "DCAI smart contract not configured";
  }
  return "DCAI smart contract configured";
}

export function formatBlockchainError(error: unknown) {
  const candidate = error as {
    code?: number;
    message?: string;
    reason?: string;
    info?: {
      error?: {
        code?: number;
        message?: string;
      };
    };
  };

  const nestedCode = candidate?.info?.error?.code;
  const nestedMessage = candidate?.info?.error?.message ?? "";
  const topMessage = candidate?.message ?? "";

  if (
    candidate?.code === 4001 ||
    nestedCode === 4001 ||
    candidate?.reason === "rejected" ||
    topMessage.includes("ACTION_REJECTED") ||
    topMessage.includes("user rejected action") ||
    topMessage.includes("User denied transaction signature") ||
    nestedMessage.includes("User denied transaction signature")
  ) {
    return "Transaction was cancelled in MetaMask.";
  }

  return topMessage || "Unable to complete the blockchain action.";
}
