import { JsonRpcProvider, Contract } from "ethers";

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS ?? "";

const SUPPLIER_ABI = [
  "function isApprovedSupplier(address) view returns (bool)",
];

export function getDCAIProvider() {
  const rpcUrl =
    import.meta.env.VITE_DCAI_RPC_URL ?? "https://rpc.dcai-testnet.io";

  return new JsonRpcProvider(rpcUrl);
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
  const provider = getDCAIProvider();
  const contract = new Contract(CONTRACT_ADDRESS, SUPPLIER_ABI, provider);
  return Boolean(await contract.isApprovedSupplier(walletAddress));
}

// Look up a transaction receipt by hash — show tx proof on UI
export async function getTxReceipt(txHash: string) {
  const provider = getDCAIProvider();
  return await provider.getTransactionReceipt(txHash);
}