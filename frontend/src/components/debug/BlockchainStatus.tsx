import React, { useState, useEffect } from "react";
import { useWallet } from "../../hooks/useWallet";
import { useContract } from "../../hooks/useContract";
import { useWeb3 } from "../../hooks/useWeb3";

export const BlockchainStatus: React.FC = () => {
  const { web3 } = useWeb3();
  const { isConnected, account } = useWallet();
  const { contractService, getTotalSupply } = useContract();

  const [status, setStatus] = useState({
    networkId: null as number | null,
    blockNumber: null as number | null,
    totalSupply: 0,
    contractsDeployed: false,
    balance: "0",
  });

  const [isLoading, setIsLoading] = useState(false);

  const checkStatus = async () => {
    if (!web3 || !isConnected) return;

    setIsLoading(true);
    try {
      const [networkId, blockNumber, balance] = await Promise.all([
        web3.eth.net.getId(),
        web3.eth.getBlockNumber(),
        web3.eth.getBalance(account || ""),
      ]);

      let totalSupply = 0;
      let contractsDeployed = false;

      if (contractService) {
        try {
          totalSupply = await getTotalSupply();
          contractsDeployed = true;
        } catch (error) {
          console.warn("Contracts not available:", error);
        }
      }

      setStatus({
        networkId: Number(networkId),
        blockNumber: Number(blockNumber),
        totalSupply,
        contractsDeployed,
        balance: web3.utils.fromWei(balance, "ether"),
      });
    } catch (error) {
      console.error("Failed to check status:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isConnected) {
      checkStatus();
    }
  }, [isConnected, account]);

  if (!isConnected) {
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-yellow-800">
          Wallet Not Connected
        </h3>
        <p className="text-yellow-700 text-sm">
          Connect your wallet to see blockchain status
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border rounded-lg p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-medium text-gray-900">Blockchain Status</h3>
        <button
          onClick={checkStatus}
          disabled={isLoading}
          className="px-3 py-1 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded disabled:opacity-50"
        >
          {isLoading ? "Checking..." : "Refresh"}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-gray-600">Network ID:</span>
          <span className="ml-2 font-mono">
            {status.networkId || "Unknown"}
          </span>
        </div>

        <div>
          <span className="text-gray-600">Block Number:</span>
          <span className="ml-2 font-mono">
            {status.blockNumber || "Unknown"}
          </span>
        </div>

        <div>
          <span className="text-gray-600">Account:</span>
          <span className="ml-2 font-mono text-xs">{account}</span>
        </div>

        <div>
          <span className="text-gray-600">Balance:</span>
          <span className="ml-2 font-mono">
            {parseFloat(status.balance).toFixed(4)} ETH
          </span>
        </div>

        <div>
          <span className="text-gray-600">Contracts:</span>
          <span
            className={`ml-2 ${
              status.contractsDeployed ? "text-green-600" : "text-red-600"
            }`}
          >
            {status.contractsDeployed ? "✅ Deployed" : "❌ Not Available"}
          </span>
        </div>

        <div>
          <span className="text-gray-600">Total NFTs:</span>
          <span className="ml-2 font-mono">{status.totalSupply}</span>
        </div>
      </div>

      {status.networkId === 31337 && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded">
          <p className="text-blue-800 text-sm">
            ✅ Connected to Hardhat local network (Chain ID: 31337)
          </p>
        </div>
      )}

      {status.networkId && status.networkId !== 31337 && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-yellow-800 text-sm">
            ⚠️ Not connected to Hardhat local network. Switch to localhost:8545
            in MetaMask.
          </p>
        </div>
      )}
    </div>
  );
};
