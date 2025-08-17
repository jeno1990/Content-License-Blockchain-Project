import React, { useState, useCallback, useRef } from "react";
import { useNFTMinting, MintNFTParams } from "../../hooks/useNFTMinting";
import { useWallet } from "../../hooks/useWallet";
import { LicenseTerms } from "../../services/contractService";
import { formatErrorForUser } from "../../utils/errorHandling";
import LoadingSpinner from "../common/LoadingSpinner";
import ErrorMessage from "../common/ErrorMessage";

interface NFTMintingInterfaceProps {
  onMintSuccess?: (result: {
    tokenId: number;
    transactionHash: string;
    ipfsHash: string;
  }) => void;
  onMintError?: (error: string) => void;
}

export const NFTMintingInterface: React.FC<NFTMintingInterfaceProps> = ({
  onMintSuccess,
  onMintError,
}) => {
  const { isConnected, connect } = useWallet();
  const { mintingProgress, isLoading, mintNFT, resetMinting, retryMinting } =
    useNFTMinting();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
  });

  const [licenseTerms, setLicenseTerms] = useState<LicenseTerms>({
    price: "0.1",
    royaltyPercent: 1000, // 10%
    duration: 86400 * 30, // 30 days
    licenseType: "single-use",
    transferable: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Handle file selection
  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setSelectedFile(file);
      setErrors((prev) => ({ ...prev, file: "" }));

      // Create preview for images
      if (file.type.startsWith("image/")) {
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
      } else {
        setPreviewUrl(null);
      }
    },
    []
  );

  // Handle drag and drop
  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
  }, []);

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) {
      setSelectedFile(file);
      setErrors((prev) => ({ ...prev, file: "" }));

      if (file.type.startsWith("image/")) {
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
      } else {
        setPreviewUrl(null);
      }
    }
  }, []);

  // Validate form
  const validateForm = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};

    if (!selectedFile) {
      newErrors.file = "Please select a file to upload";
    }

    if (!formData.title.trim()) {
      newErrors.title = "Title is required";
    }

    if (!formData.description.trim()) {
      newErrors.description = "Description is required";
    }

    if (!licenseTerms.price || parseFloat(licenseTerms.price) <= 0) {
      newErrors.price = "Valid price is required";
    }

    if (licenseTerms.royaltyPercent < 0 || licenseTerms.royaltyPercent > 5000) {
      newErrors.royalty = "Royalty must be between 0% and 50%";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [selectedFile, formData, licenseTerms]);

  // Handle form submission
  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();

      if (!validateForm() || !selectedFile) {
        return;
      }

      try {
        const params: MintNFTParams = {
          file: selectedFile,
          title: formData.title,
          description: formData.description,
          licenseTerms,
        };

        const result = await mintNFT(params);

        if (onMintSuccess) {
          onMintSuccess({
            tokenId: result.tokenId,
            transactionHash: result.transactionHash,
            ipfsHash: result.ipfsHash,
          });
        }
      } catch (error: any) {
        const errorMessage = formatErrorForUser(error.message);
        if (onMintError) {
          onMintError(errorMessage);
        }
      }
    },
    [
      validateForm,
      selectedFile,
      formData,
      licenseTerms,
      mintNFT,
      onMintSuccess,
      onMintError,
    ]
  );

  // Handle retry
  const handleRetry = useCallback(async () => {
    try {
      const result = await retryMinting();
      if (result && onMintSuccess) {
        onMintSuccess({
          tokenId: result.tokenId,
          transactionHash: result.transactionHash,
          ipfsHash: result.ipfsHash,
        });
      }
    } catch (error: any) {
      const errorMessage = formatErrorForUser(error.message);
      if (onMintError) {
        onMintError(errorMessage);
      }
    }
  }, [retryMinting, onMintSuccess, onMintError]);

  // Reset form
  const handleReset = useCallback(() => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setFormData({ title: "", description: "" });
    setErrors({});
    resetMinting();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [resetMinting]);

  // Get progress bar color based on stage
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

  // Get progress percentage
  const getProgressPercentage = () => {
    switch (mintingProgress.stage) {
      case "idle":
        return 0;
      case "validating":
        return 10;
      case "uploading":
        return 20 + (mintingProgress.uploadProgress || 0) * 0.4; // 20-60%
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
        <h2 className="text-2xl font-bold mb-4">Mint NFT</h2>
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
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6">Mint NFT</h2>

      {/* Progress Indicator */}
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

          {mintingProgress.stage === "completed" && mintingProgress.tokenId && (
            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded">
              <p className="text-green-800 font-semibold">
                NFT Minted Successfully! Token ID: {mintingProgress.tokenId}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {mintingProgress.stage === "failed" && mintingProgress.error && (
        <div className="mb-6">
          <ErrorMessage message={mintingProgress.error} onRetry={handleRetry} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* File Upload Section */}
        <div>
          <label className="block text-sm font-medium mb-2">Content File</label>
          <div
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
              selectedFile
                ? "border-green-300 bg-green-50"
                : "border-gray-300 hover:border-gray-400"
            }`}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
              onChange={handleFileSelect}
              className="hidden"
            />

            {selectedFile ? (
              <div>
                <p className="text-green-600 font-medium">
                  {selectedFile.name}
                </p>
                <p className="text-sm text-gray-500">
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </p>
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="mt-3 max-w-xs max-h-48 mx-auto rounded"
                  />
                )}
              </div>
            ) : (
              <div>
                <p className="text-gray-600">
                  Drag and drop your file here, or click to select
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Supports images, videos, audio, and documents
                </p>
              </div>
            )}
          </div>
          {errors.file && (
            <p className="text-red-500 text-sm mt-1">{errors.file}</p>
          )}
        </div>

        {/* Content Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium mb-2">Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter content title"
            />
            {errors.title && (
              <p className="text-red-500 text-sm mt-1">{errors.title}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Describe your content"
            />
            {errors.description && (
              <p className="text-red-500 text-sm mt-1">{errors.description}</p>
            )}
          </div>
        </div>

        {/* License Terms */}
        <div>
          <h3 className="text-lg font-semibold mb-3">License Terms</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Price (ETH)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={licenseTerms.price}
                onChange={(e) =>
                  setLicenseTerms({ ...licenseTerms, price: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.price && (
                <p className="text-red-500 text-sm mt-1">{errors.price}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Royalty (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.1"
                value={licenseTerms.royaltyPercent / 100}
                onChange={(e) =>
                  setLicenseTerms({
                    ...licenseTerms,
                    royaltyPercent: parseFloat(e.target.value || "0") * 100,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.royalty && (
                <p className="text-red-500 text-sm mt-1">{errors.royalty}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Duration (days)
              </label>
              <input
                type="number"
                min="1"
                value={licenseTerms.duration / 86400}
                onChange={(e) =>
                  setLicenseTerms({
                    ...licenseTerms,
                    duration: parseInt(e.target.value || "1") * 86400,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="single-use">Single Use</option>
                <option value="unlimited">Unlimited</option>
                <option value="time-based">Time Based</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={licenseTerms.transferable}
                onChange={(e) =>
                  setLicenseTerms({
                    ...licenseTerms,
                    transferable: e.target.checked,
                  })
                }
                className="mr-2"
              />
              <span className="text-sm font-medium">
                Allow license transfers
              </span>
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={isLoading || mintingProgress.stage === "completed"}
            className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
          >
            {isLoading && <LoadingSpinner size="sm" className="mr-2" />}
            {isLoading ? "Minting..." : "Mint NFT"}
          </button>

          {mintingProgress.stage === "failed" && (
            <button
              type="button"
              onClick={handleRetry}
              className="px-6 py-2 bg-orange-600 text-white rounded hover:bg-orange-700"
            >
              Retry
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            disabled={isLoading}
            className="px-6 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Reset
          </button>
        </div>
      </form>
    </div>
  );
};
