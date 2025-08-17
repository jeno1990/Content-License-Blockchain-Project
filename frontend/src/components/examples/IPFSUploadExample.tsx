import React, { useState } from "react";
import { useIPFS } from "../../hooks/useIPFS";
import { IPFSService } from "../../services/ipfsService";

interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

/**
 * Example component demonstrating useIPFS hook usage
 * This is for development/testing purposes
 */
export const IPFSUploadExample: React.FC = () => {
  const {
    isUploading,
    uploadProgress,
    error,
    uploadToIPFS,
    getFromIPFS,
    validateIPFSFile,
    clearError,
    retryUpload,
  } = useIPFS();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadResult, setUploadResult] = useState<{
    hash: string;
    size: number;
    url: string;
  } | null>(null);
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setUploadResult(null);
      clearError();

      // Validate file immediately
      const validation = validateIPFSFile(file);
      if (!validation.isValid) {
        alert(`Invalid file: ${validation.error}`);
        setSelectedFile(null);
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      const result = await uploadToIPFS(selectedFile, (progressData) => {
        setProgress(progressData);
      });

      setUploadResult(result);
      setProgress(null);

      console.log("Upload successful:", result);
    } catch (error: any) {
      console.error("Upload failed:", error);
      setProgress(null);
    }
  };

  const handleRetry = async () => {
    try {
      const result = await retryUpload();
      if (result) {
        setUploadResult(result);
        setProgress(null);
      }
    } catch (error: any) {
      console.error("Retry failed:", error);
    }
  };

  const handleDownload = async () => {
    if (!uploadResult) return;

    try {
      await IPFSService.downloadIPFSContent(
        uploadResult.hash,
        selectedFile?.name
      );
    } catch (error) {
      console.error("Download failed:", error);
      alert("Failed to download file");
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-4">IPFS Upload Example</h2>

      {/* File Selection */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select File
        </label>
        <input
          type="file"
          onChange={handleFileSelect}
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          accept="image/*,video/*,audio/*,.pdf,.txt"
        />
      </div>

      {/* File Info */}
      {selectedFile && (
        <div className="mb-4 p-3 bg-gray-50 rounded">
          <p className="text-sm">
            <strong>Name:</strong> {selectedFile.name}
          </p>
          <p className="text-sm">
            <strong>Type:</strong> {selectedFile.type}
          </p>
          <p className="text-sm">
            <strong>Size:</strong>{" "}
            {IPFSService.formatFileSize(selectedFile.size)}
          </p>
        </div>
      )}

      {/* Upload Button */}
      <button
        onClick={handleUpload}
        disabled={!selectedFile || isUploading}
        className="w-full bg-blue-500 text-white py-2 px-4 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed mb-4"
      >
        {isUploading ? "Uploading..." : "Upload to IPFS"}
      </button>

      {/* Progress Bar */}
      {(isUploading || progress) && (
        <div className="mb-4">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>Upload Progress</span>
            <span>{progress?.percentage || 0}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress?.percentage || 0}%` }}
            />
          </div>
          {progress && (
            <div className="text-xs text-gray-500 mt-1">
              {IPFSService.formatFileSize(progress.loaded)} /{" "}
              {IPFSService.formatFileSize(progress.total)}
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-red-800 font-medium">Upload Error</p>
              <p className="text-red-600 text-sm">{error.message}</p>
              <p className="text-red-500 text-xs">Code: {error.code}</p>
            </div>
            <button
              onClick={clearError}
              className="text-red-400 hover:text-red-600"
            >
              ×
            </button>
          </div>
          <button
            onClick={handleRetry}
            className="mt-2 text-sm bg-red-100 text-red-700 px-3 py-1 rounded hover:bg-red-200"
          >
            Retry Upload
          </button>
        </div>
      )}

      {/* Upload Result */}
      {uploadResult && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded">
          <p className="text-green-800 font-medium mb-2">Upload Successful!</p>
          <div className="text-sm space-y-1">
            <p>
              <strong>Hash:</strong>{" "}
              <code className="bg-gray-100 px-1 rounded">
                {uploadResult.hash}
              </code>
            </p>
            <p>
              <strong>Size:</strong>{" "}
              {IPFSService.formatFileSize(uploadResult.size)}
            </p>
            <p>
              <strong>URL:</strong>
              <a
                href={uploadResult.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-800 ml-1 break-all"
              >
                {uploadResult.url}
              </a>
            </p>
          </div>

          <div className="mt-3 space-x-2">
            <button
              onClick={handleDownload}
              className="text-sm bg-green-100 text-green-700 px-3 py-1 rounded hover:bg-green-200"
            >
              Download
            </button>
            <button
              onClick={() => window.open(uploadResult.url, "_blank")}
              className="text-sm bg-blue-100 text-blue-700 px-3 py-1 rounded hover:bg-blue-200"
            >
              View
            </button>
          </div>
        </div>
      )}

      {/* Usage Instructions */}
      <div className="text-xs text-gray-500 mt-4">
        <p>
          <strong>Supported formats:</strong> Images (JPEG, PNG, GIF, WebP),
          Videos (MP4, WebM, OGG), Audio (MP3, WAV, OGG), Documents (PDF, TXT)
        </p>
        <p>
          <strong>Max file size:</strong> 10MB
        </p>
      </div>
    </div>
  );
};
