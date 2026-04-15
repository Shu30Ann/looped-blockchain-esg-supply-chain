import { Contract, JsonRpcProvider, getAddress, isAddress } from "ethers";

const DCAI_RPC = import.meta.env.DEV
  ? "http://localhost:5173/rpc"
  : import.meta.env.VITE_DCAI_RPC_URL;

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS ?? "";

const CONTRACT_ABI = [
  "function isApprovedSupplier(address) view returns (bool)",
  "function isReportHashAnchored(bytes32 reportHash) view returns (bool)",
  "function getReportAnchor(bytes32 reportHash) view returns (address supplier, uint256 submittedAt, bool exists)",
];

export function getDCAIProvider() {
  const rpcUrl = import.meta.env.DEV
    ? new URL("/rpc/", window.location.origin).toString()
    : import.meta.env.VITE_DCAI_RPC_URL;

  if (!rpcUrl) {
    throw new Error("DCAI RPC URL is not configured.");
  }

  return new JsonRpcProvider(rpcUrl);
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

function getReadContract() {
  return new Contract(getResolvedContractAddress(), CONTRACT_ABI, getDCAIProvider());
}

function toReadableContractError(error: unknown, functionName: string) {
  const contractError = error as { code?: string; shortMessage?: string; message?: string };

  if (contractError.code === "CALL_EXCEPTION") {
    return new Error(
      `The deployed contract at ${getResolvedContractAddress()} does not appear to support ${functionName}. Update VITE_CONTRACT_ADDRESS to the latest ESGRegistry deployment.`
    );
  }

  return error instanceof Error ? error : new Error(`Unable to call ${functionName} on the configured contract.`);
}

// Live block number + chain ID — good for showing on dashboard
export async function getChainStats() {
  const provider = getDCAIProvider();
  const [blockNumber, network] = await Promise.all([
    provider.getBlockNumber(),
    provider.getNetwork(),
  ]);
  return {
    blockNumber,
    chainId: Number(network.chainId),
  };
}

// Check supplier approval without needing MetaMask connected
export async function verifySupplierPublic(walletAddress: string) {
  const contract = getReadContract();
  return Boolean(await contract.isApprovedSupplier(walletAddress));
}

// Look up a transaction receipt by hash — show tx proof on UI
export async function getTxReceipt(txHash: string) {
  const provider = getDCAIProvider();
  return await provider.getTransactionReceipt(txHash);
}

export async function getReportAnchorPublic(reportHash: string) {
  const contract = getReadContract();
  let result;

  try {
    result = await contract.getReportAnchor(reportHash);
  } catch (error) {
    throw toReadableContractError(error, "getReportAnchor(bytes32)");
  }

  const [supplier, submittedAt, exists] = result;

  return {
    supplier: String(supplier).toLowerCase(),
    submittedAt: Number(submittedAt),
    exists: Boolean(exists),
  };
}

export async function isReportHashAnchoredPublic(reportHash: string) {
  const contract = getReadContract();

  try {
    return Boolean(await contract.isReportHashAnchored(reportHash));
  } catch (error) {
    throw toReadableContractError(error, "isReportHashAnchored(bytes32)");
  }
}
