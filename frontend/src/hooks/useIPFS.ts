import { useState, useCallback } from "react";
import axios from "axios";
import {
  PINATA_CONFIG,
  SUPPORTED_FILE_TYPES,
  MAX_FILE_SIZE,
} from "../utils/constants";
import { validateFile, getContentType } from "../utils/helpers";

interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

interface UploadResult {
  hash: string;
  size: number;
  url: string;
}

interface IPFSError {
  code: string;
  message: string;
  details?: any;
}

interface UseIPFSReturn {
  isUploading: boolean;
  uploadProgress: UploadProgress | null;
  error: IPFSError | null;
  uploadToIPFS: (
    file: File,
    onProgress?: (progress: UploadProgress) => void
  ) => Promise<UploadResult>;
  getFromIPFS: (hash: string) => string;
  validateIPFSFile: (file: File) => { isValid: boolean; error?: string };
  clearError: () => void;
  retryUpload: () => Promise<UploadResult | null>;
}

// Retry configuration
const RETRY_CONFIG = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
};

export const useIPFS = (): UseIPFSReturn => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(
    null
  );
  const [error, setError] = useState<IPFSError | null>(null);
  const [lastUploadAttempt, setLastUploadAttempt] = useState<{
    file: File;
    onProgress?: (progress: UploadProgress) => void;
  } | null>(null);

  // Clear error state
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Validate file before upload
  const validateIPFSFile = useCallback(
    (file: File): { isValid: boolean; error?: string } => {
      return validateFile(file);
    },
    []
  );

  // Create IPFS client with error handling
  const createIPFSClient = useCallback(async () => {
    try {
      // Dynamically import IPFS client to avoid build issues
      const { create } = await import("ipfs-http-client");
      return create({
        host: "localhost",
        port: 5001,
        protocol: "http",
      });
    } catch (error) {
      console.warn("Local IPFS node not available, will use Pinata service");
      return null;
    }
  }, []);

  // Upload to Pinata service with retry logic
  const uploadToPinata = useCallback(
    async (
      file: File,
      onProgress?: (progress: UploadProgress) => void,
      retryCount = 0
    ): Promise<UploadResult> => {
      if (!PINATA_CONFIG.jwt && !PINATA_CONFIG.apiKey) {
        throw new Error(
          "Pinata configuration missing. Please set REACT_APP_PINATA_JWT or API credentials."
        );
      }

      const formData = new FormData();
      formData.append("file", file);

      // Add metadata
      const metadata = JSON.stringify({
        name: file.name,
        keyvalues: {
          contentType: getContentType(file),
          uploadedAt: new Date().toISOString(),
          fileSize: file.size.toString(),
        },
      });
      formData.append("pinataMetadata", metadata);

      // Add options
      const options = JSON.stringify({
        cidVersion: 1,
      });
      formData.append("pinataOptions", options);

      try {
        const response = await axios.post(
          "https://api.pinata.cloud/pinning/pinFileToIPFS",
          formData,
          {
            headers: {
              "Content-Type": "multipart/form-data",
              ...(PINATA_CONFIG.jwt
                ? { Authorization: `Bearer ${PINATA_CONFIG.jwt}` }
                : {
                    pinata_api_key: PINATA_CONFIG.apiKey,
                    pinata_secret_api_key: PINATA_CONFIG.apiSecret,
                  }),
            },
            onUploadProgress: (progressEvent) => {
              if (progressEvent.total && onProgress) {
                const progress: UploadProgress = {
                  loaded: progressEvent.loaded,
                  total: progressEvent.total,
                  percentage: Math.round(
                    (progressEvent.loaded * 100) / progressEvent.total
                  ),
                };
                onProgress(progress);
                setUploadProgress(progress);
              }
            },
          }
        );

        if (!response.data.IpfsHash) {
          throw new Error("Invalid response from Pinata service");
        }

        return {
          hash: response.data.IpfsHash,
          size: response.data.PinSize,
          url: `${PINATA_CONFIG.gateway}${response.data.IpfsHash}`,
        };
      } catch (error: any) {
        // Implement exponential backoff retry
        if (retryCount < RETRY_CONFIG.maxRetries) {
          const delay = Math.min(
            RETRY_CONFIG.baseDelay * Math.pow(2, retryCount),
            RETRY_CONFIG.maxDelay
          );

          console.warn(
            `Upload attempt ${retryCount + 1} failed, retrying in ${delay}ms...`
          );

          await new Promise((resolve) => setTimeout(resolve, delay));
          return uploadToPinata(file, onProgress, retryCount + 1);
        }

        // Format error for user
        let errorMessage = "Failed to upload to IPFS";
        let errorCode = "UPLOAD_FAILED";

        if (error.response) {
          errorCode = `HTTP_${error.response.status}`;
          if (error.response.status === 401) {
            errorMessage = "Invalid Pinata API credentials";
          } else if (error.response.status === 413) {
            errorMessage = "File too large for upload";
          } else if (error.response.data?.error) {
            errorMessage = error.response.data.error;
          }
        } else if (error.code === "NETWORK_ERROR") {
          errorMessage = "Network error. Please check your connection.";
          errorCode = "NETWORK_ERROR";
        }

        throw { code: errorCode, message: errorMessage, details: error };
      }
    },
    []
  );

  // Upload to local IPFS node
  const uploadToLocalIPFS = useCallback(
    async (
      file: File,
      onProgress?: (progress: UploadProgress) => void
    ): Promise<UploadResult> => {
      const client = await createIPFSClient();
      if (!client) {
        throw new Error("Local IPFS node not available");
      }

      try {
        // Convert file to buffer
        const buffer = await file.arrayBuffer();
        const uint8Array = new Uint8Array(buffer);

        // Simulate progress for local uploads
        if (onProgress) {
          const progress: UploadProgress = {
            loaded: 0,
            total: file.size,
            percentage: 0,
          };
          onProgress(progress);
          setUploadProgress(progress);
        }

        // Upload to IPFS
        const result = await client.add(uint8Array, {
          progress: (bytes: number) => {
            if (onProgress) {
              const progress: UploadProgress = {
                loaded: bytes,
                total: file.size,
                percentage: Math.round((bytes * 100) / file.size),
              };
              onProgress(progress);
              setUploadProgress(progress);
            }
          },
        });

        return {
          hash: result.cid.toString(),
          size: result.size,
          url: `http://localhost:8080/ipfs/${result.cid.toString()}`,
        };
      } catch (error: any) {
        throw {
          code: "LOCAL_IPFS_ERROR",
          message: "Failed to upload to local IPFS node",
          details: error,
        };
      }
    },
    [createIPFSClient]
  );

  // Main upload function with fallback strategy
  const uploadToIPFS = useCallback(
    async (
      file: File,
      onProgress?: (progress: UploadProgress) => void
    ): Promise<UploadResult> => {
      // Store for retry functionality
      setLastUploadAttempt({ file, onProgress });

      // Validate file first
      const validation = validateIPFSFile(file);
      if (!validation.isValid) {
        const error: IPFSError = {
          code: "VALIDATION_ERROR",
          message: validation.error || "Invalid file",
        };
        setError(error);
        throw error;
      }

      setIsUploading(true);
      setError(null);
      setUploadProgress(null);

      try {
        // Try Pinata service first (more reliable for production)
        try {
          const result = await uploadToPinata(file, onProgress);
          setIsUploading(false);
          setUploadProgress(null);
          return result;
        } catch (pinataError) {
          console.warn(
            "Pinata upload failed, trying local IPFS...",
            pinataError
          );

          // Fallback to local IPFS if Pinata fails
          try {
            const result = await uploadToLocalIPFS(file, onProgress);
            setIsUploading(false);
            setUploadProgress(null);
            return result;
          } catch (localError) {
            console.error("Local IPFS upload also failed:", localError);
            throw pinataError; // Throw original Pinata error as it's more informative
          }
        }
      } catch (error: any) {
        setIsUploading(false);
        setUploadProgress(null);

        const ipfsError: IPFSError = error.code
          ? error
          : {
              code: "UNKNOWN_ERROR",
              message: error.message || "Unknown error occurred during upload",
              details: error,
            };

        setError(ipfsError);
        throw ipfsError;
      }
    },
    [validateIPFSFile, uploadToPinata, uploadToLocalIPFS]
  );

  // Retry last upload attempt
  const retryUpload = useCallback(async (): Promise<UploadResult | null> => {
    if (!lastUploadAttempt) {
      return null;
    }

    const { file, onProgress } = lastUploadAttempt;
    return uploadToIPFS(file, onProgress);
  }, [lastUploadAttempt, uploadToIPFS]);

  // Get IPFS content URL
  const getFromIPFS = useCallback((hash: string): string => {
    if (!hash) {
      throw new Error("IPFS hash is required");
    }

    // Validate IPFS hash format
    if (
      !/^Qm[1-9A-HJ-NP-Za-km-z]{44}$/.test(hash) &&
      !/^bafy[a-z2-7]{55}$/.test(hash)
    ) {
      console.warn("Invalid IPFS hash format:", hash);
    }

    // Return Pinata gateway URL (more reliable)
    return `${PINATA_CONFIG.gateway}${hash}`;
  }, []);

  return {
    isUploading,
    uploadProgress,
    error,
    uploadToIPFS,
    getFromIPFS,
    validateIPFSFile,
    clearError,
    retryUpload,
  };
};
