import React, { useState } from "react";
import { useContract } from "../../hooks/useContract";
import { useWallet } from "../../hooks/useWallet";
import { useNFTMinting } from "../../hooks/useNFTMinting";
import { LicenseTerms } from "../../services/contractService";
import { formatErrorForUser } from "../../utils/errorHandling";

/**
 * Example component demonstrating contract interaction usage
 */
export const ContractInteractionExample: React.FC = () => {
  const { isConnected, connect } = useWallet();
  const {
    purchaseLicense,
    getContentMetadata,
    transactionState,
    resetTransaction,
    isTransactionPending,
  } = useContract();

  const {
    mintNFT,
    mintingProgress,
    isLoading: isMinting,
    resetMinting,
  } = useNFTMinting();

  const [contentData, setContentData] = useState({
    title: "Example NFT",
    description: "This is an example NFT for testing",
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [licenseTerms, setLicenseTerms] = useState<LicenseTerms>({
    price: "0.1",
    royaltyPercent: 1000, // 10%
    duration: 86400, // 1 day
    licenseType: "single-use",
    transferable: false,
  });

  const [tokenId, setTokenId] = useState<number>(0);
  const [metadata, setMetadata] = useState<any>(null);

  const handleMintContent = async () => {
    if (!selectedFile) {
      alert("Please select a file first");
      return;
    }

    try {
      resetMinting();
      const result = await mintNFT({
        file: selectedFile,
        title: contentData.title,
        description: contentData.description,
        licenseTerms,
      });

      setTokenId(result.tokenId);
      console.log("Content minted successfully:", result);
    } catch (error) {
      console.error("Failed to mint content:", error);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handlePurchaseLicense = async () => {
    if (tokenId === 0) {
      alert("Please mint content first");
      return;
    }

    try {
      resetTransaction();
      const result = await purchaseLicense(tokenId, licenseTerms.price);
      console.log("License purchased successfully:", result);
    } catch (error) {
      console.error("Failed to purchase license:", error);
    }
  };

  const handleGetMetadata = async () => {
    if (tokenId === 0) {
      alert("Please mint content first");
      return;
    }

    try {
      const result = await getContentMetadata(tokenId);
      setMetadata(result);
      console.log("Metadata retrieved:", result);
    } catch (error) {
      console.error("Failed to get metadata:", error);
    }
  };

  const getTransactionStatusColor = () => {
    // Use minting progress for minting operations
    if (isMinting) {
      switch (mintingProgress.stage) {
        case "validating":
        case "uploading":
          return "text-blue-600";
        case "minting":
        case "confirming":
          return "text-yellow-600";
        case "completed":
          return "text-green-600";
        case "failed":
          return "text-red-600";
        default:
          return "text-gray-600";
      }
    }

    // Use transaction state for other operations
    switch (transactionState.status) {
      case "estimating":
        return "text-blue-600";
      case "pending":
        return "text-yellow-600";
      case "confirming":
        return "text-orange-600";
      case "confirmed":
        return "text-green-600";
      case "failed":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  const getTransactionStatusText = () => {
    // Use minting progress for minting operations
    if (isMinting) {
      return mintingProgress.message;
    }

    // Use transaction state for other operations
    switch (transactionState.status) {
      case "estimating":
        return "Estimating gas...";
      case "pending":
        return "Transaction pending...";
      case "confirming":
        return "Confirming transaction...";
      case "confirmed":
        return "Transaction confirmed!";
      case "failed":
        return `Transaction failed: ${transactionState.error}`;
      default:
        return "Ready";
    }
  };

  if (!isConnected) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-md">
        <h2 className="text-2xl font-bold mb-4">
          Contract Interaction Example
        </h2>
        <p className="mb-4 text-gray-600">
          Please connect your wallet to interact with smart contracts.
        </p>
        <button
          onClick={connect}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Connect Wallet
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-lg shadow-md max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">Contract Interaction Example</h2>

      {/* Transaction Status */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">Transaction Status</h3>
        <p className={`font-medium ${getTransactionStatusColor()}`}>
          {getTransactionStatusText()}
        </p>

        {/* Show minting progress */}
        {isMinting && (
          <>
            {mintingProgress.transactionHash && (
              <p className="text-sm text-gray-600 mt-1">
                Hash: {mintingProgress.transactionHash}
              </p>
            )}
            {mintingProgress.uploadProgress !== undefined && (
              <div className="mt-2">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${mintingProgress.uploadProgress}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Upload Progress: {mintingProgress.uploadProgress}%
                </p>
              </div>
            )}
          </>
        )}

        {/* Show transaction state for other operations */}
        {!isMinting && (
          <>
            {transactionState.hash && (
              <p className="text-sm text-gray-600 mt-1">
                Hash: {transactionState.hash}
              </p>
            )}
            {transactionState.gasEstimate && (
              <p className="text-sm text-gray-600 mt-1">
                Estimated Gas: {transactionState.gasEstimate.gasLimit} units
                (Cost: {transactionState.gasEstimate.estimatedCost} ETH)
              </p>
            )}
          </>
        )}
      </div>

      {/* Content Data Form */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3">Content Data</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">
              Content File
            </label>
            <input
              type="file"
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
              onChange={handleFileSelect}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
            {selectedFile && (
              <p className="text-sm text-gray-600 mt-1">
                Selected: {selectedFile.name} (
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Title</label>
            <input
              type="text"
              value={contentData.title}
              onChange={(e) =>
                setContentData({ ...contentData, title: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Description
            </label>
            <textarea
              value={contentData.description}
              onChange={(e) =>
                setContentData({ ...contentData, description: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              rows={2}
            />
          </div>
        </div>
      </div>

      {/* License Terms Form */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3">License Terms</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              Price (ETH)
            </label>
            <input
              type="number"
              step="0.001"
              value={licenseTerms.price}
              onChange={(e) =>
                setLicenseTerms({ ...licenseTerms, price: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Royalty (%)
            </label>
            <input
              type="number"
              min="0"
              max="50"
              value={licenseTerms.royaltyPercent / 100}
              onChange={(e) =>
                setLicenseTerms({
                  ...licenseTerms,
                  royaltyPercent: parseFloat(e.target.value) * 100,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              Duration (seconds)
            </label>
            <input
              type="number"
              value={licenseTerms.duration}
              onChange={(e) =>
                setLicenseTerms({
                  ...licenseTerms,
                  duration: parseInt(e.target.value),
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">
              License Type
            </label>
            <select
              value={licenseTerms.licenseType}
              onChange={(e) =>
                setLicenseTerms({
                  ...licenseTerms,
                  licenseType: e.target.value,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="single-use">Single Use</option>
              <option value="unlimited">Unlimited</option>
              <option value="time-based">Time Based</option>
            </select>
          </div>
          <div className="flex items-center">
            <input
              type="checkbox"
              id="transferable"
              checked={licenseTerms.transferable}
              onChange={(e) =>
                setLicenseTerms({
                  ...licenseTerms,
                  transferable: e.target.checked,
                })
              }
              className="mr-2"
            />
            <label htmlFor="transferable" className="text-sm font-medium">
              Transferable
            </label>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3">Actions</h3>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleMintContent}
            disabled={isMinting || isTransactionPending || !selectedFile}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isMinting ? "Minting..." : "Mint Content"}
          </button>
          <button
            onClick={handlePurchaseLicense}
            disabled={isTransactionPending || tokenId === 0}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isTransactionPending ? "Processing..." : "Purchase License"}
          </button>
          <button
            onClick={handleGetMetadata}
            disabled={tokenId === 0}
            className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Get Metadata
          </button>
          <button
            onClick={() => {
              resetTransaction();
              resetMinting();
            }}
            className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Results */}
      {tokenId > 0 && (
        <div className="mb-4">
          <h3 className="text-lg font-semibold mb-2">Minted Token ID</h3>
          <p className="text-2xl font-bold text-green-600">{tokenId}</p>
        </div>
      )}

      {metadata && (
        <div className="mb-4">
          <h3 className="text-lg font-semibold mb-2">Content Metadata</h3>
          <div className="bg-gray-50 p-4 rounded-lg">
            <pre className="text-sm overflow-x-auto">
              {JSON.stringify(metadata, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* Error Display */}
      {((mintingProgress.stage === "failed" && mintingProgress.error) ||
        (transactionState.status === "failed" && transactionState.error)) && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <h3 className="text-lg font-semibold text-red-800 mb-2">Error</h3>
          <p className="text-red-700">
            {formatErrorForUser(
              mintingProgress.error || transactionState.error || "Unknown error"
            )}
          </p>
        </div>
      )}
    </div>
  );
};
