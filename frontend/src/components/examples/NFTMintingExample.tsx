import React, { useState } from "react";
import { useNFTMinting } from "../../hooks/useNFTMinting";
import { useWallet } from "../../hooks/useWallet";
import { LicenseTerms } from "../../services/contractService";
import { formatErrorForUser } from "../../utils/errorHandling";

/**
 * Simple example component demonstrating NFT minting functionality
 */
export const NFTMintingExample: React.FC = () => {
  const { isConnected, connect } = useWallet();
  const { mintNFT, mintingProgress, isLoading, resetMinting } = useNFTMinting();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    title: "Example NFT",
    description: "This is an example NFT created for testing",
  });

  const [licenseTerms, setLicenseTerms] = useState<LicenseTerms>({
    price: "0.1",
    royaltyPercent: 1000, // 10%
    duration: 86400 * 30, // 30 days
    licenseType: "single-use",
    transferable: false,
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleMintNFT = async () => {
    if (!selectedFile) {
      alert("Please select a file first");
      return;
    }

    try {
      const result = await mintNFT({
        file: selectedFile,
        title: formData.title,
        description: formData.description,
        licenseTerms,
      });

      console.log("NFT minted successfully:", result);
    } catch (error) {
      console.error("Failed to mint NFT:", error);
    }
  };

  const getProgressColor = () => {
    switch (mintingProgress.stage) {
      case "failed":
        return "bg-red-500";
      case "completed":
        return "bg-green-500";
      default:
        return "bg-blue-500";
    }
  };

  const getProgressPercentage = () => {
    switch (mintingProgress.stage) {
      case "idle":
        return 0;
      case "validating":
        return 10;
      case "uploading":
        return 20 + (mintingProgress.uploadProgress || 0) * 0.4;
      case "minting":
        return 70;
      case "confirming":
        return 90;
      case "completed":
        return 100;
      case "failed":
        return 0;
      default:
        return 0;
    }
  };

  if (!isConnected) {
    return (
      <div className="p-6 bg-white rounded-lg shadow-md">
        <h2 className="text-2xl font-bold mb-4">NFT Minting Example</h2>
        <p className="mb-4 text-gray-600">
          Please connect your wallet to mint NFTs.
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
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6">NFT Minting Example</h2>

      {/* Progress Display */}
      {mintingProgress.stage !== "idle" && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-lg font-semibold">Minting Progress</h3>
            <span className="text-sm text-gray-600">
              {Math.round(getProgressPercentage())}%
            </span>
          </div>

          <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
            <div
              className={`h-2 rounded-full transition-all duration-300 ${getProgressColor()}`}
              style={{ width: `${getProgressPercentage()}%` }}
            />
          </div>

          <p className="text-sm text-gray-700">{mintingProgress.message}</p>

          {mintingProgress.transactionHash && (
            <p className="text-xs text-gray-500 mt-1 break-all">
              Transaction: {mintingProgress.transactionHash}
            </p>
          )}
        </div>
      )}

      {/* Success Message */}
      {mintingProgress.stage === "completed" && mintingProgress.tokenId && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <h3 className="text-lg font-semibold text-green-800 mb-2">
            NFT Minted Successfully!
          </h3>
          <p className="text-green-700">
            Token ID:{" "}
            <span className="font-mono">{mintingProgress.tokenId}</span>
          </p>
          {mintingProgress.transactionHash && (
            <p className="text-green-600 text-sm mt-1">
              Transaction Hash:{" "}
              <span className="font-mono break-all">
                {mintingProgress.transactionHash}
              </span>
            </p>
          )}
        </div>
      )}

      {/* Error Message */}
      {mintingProgress.stage === "failed" && mintingProgress.error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <h3 className="text-lg font-semibold text-red-800 mb-2">
            Minting Failed
          </h3>
          <p className="text-red-700">
            {formatErrorForUser(mintingProgress.error)}
          </p>
        </div>
      )}

      {/* File Upload */}
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">Select File</label>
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

      {/* Content Information */}
      <div className="mb-6 grid grid-cols-1 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Title</label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Description</label>
          <textarea
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md"
            rows={3}
          />
        </div>
      </div>

      {/* License Terms */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-3">License Terms</h3>
        <div className="grid grid-cols-2 gap-4">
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
                  royaltyPercent: parseFloat(e.target.value || "0") * 100,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={handleMintNFT}
          disabled={isLoading || !selectedFile}
          className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? "Minting..." : "Mint NFT"}
        </button>
        <button
          onClick={resetMinting}
          disabled={isLoading}
          className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Reset
        </button>
      </div>
    </div>
  );
};
