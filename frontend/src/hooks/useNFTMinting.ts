import { useState, useCallback, useMemo } from "react";
import { useIPFS } from "./useIPFS";
import { useContract } from "./useContract";
import { LicenseTerms, TransactionResult } from "../services/contractService";
import {
  NFTMintingService,
  createNFTMintingService,
  MintNFTParams as ServiceMintParams,
  MintNFTResult as ServiceMintResult,
  MintingProgressCallback,
} from "../services/nftMintingService";

export interface MintingProgress {
  stage:
    | "idle"
    | "validating"
    | "uploading"
    | "minting"
    | "confirming"
    | "completed"
    | "failed";
  message: string;
  uploadProgress?: number;
  transactionHash?: string;
  tokenId?: number;
  error?: string;
}

export interface MintNFTParams {
  file: File;
  title: string;
  description: string;
  licenseTerms: LicenseTerms;
}

export interface MintNFTResult {
  tokenId: number;
  transactionHash: string;
  ipfsHash: string;
  transactionResult: TransactionResult;
}

export interface UseNFTMintingReturn {
  mintingProgress: MintingProgress;
  isLoading: boolean;
  mintNFT: (params: MintNFTParams) => Promise<MintNFTResult>;
  resetMinting: () => void;
  retryMinting: () => Promise<MintNFTResult | null>;
  mintingService: NFTMintingService | null;
}

export const useNFTMinting = (): UseNFTMintingReturn => {
  const { uploadToIPFS } = useIPFS();
  const { contractService } = useContract();

  const [mintingProgress, setMintingProgress] = useState<MintingProgress>({
    stage: "idle",
    message: "Ready to mint NFT",
  });

  const [lastMintParams, setLastMintParams] = useState<MintNFTParams | null>(
    null
  );

  // Create minting service instance
  const mintingService = useMemo(() => {
    if (!contractService) {
      return null;
    }

    return createNFTMintingService(contractService, uploadToIPFS);
  }, [contractService, uploadToIPFS]);

  // Reset minting state
  const resetMinting = useCallback(() => {
    setMintingProgress({
      stage: "idle",
      message: "Ready to mint NFT",
    });
    setLastMintParams(null);
  }, []);

  // Create progress callback
  const createProgressCallback = useCallback((): MintingProgressCallback => {
    return {
      onValidating: () => {
        setMintingProgress({
          stage: "validating",
          message: "Validating file and parameters...",
        });
      },
      onUploading: (progress: number) => {
        setMintingProgress({
          stage: "uploading",
          message: `Uploading to IPFS... ${progress}%`,
          uploadProgress: progress,
        });
      },
      onMinting: () => {
        setMintingProgress({
          stage: "minting",
          message: "Minting NFT on blockchain...",
        });
      },
      onConfirming: (transactionHash: string) => {
        setMintingProgress({
          stage: "confirming",
          message: "Confirming transaction...",
          transactionHash,
        });
      },
      onCompleted: (result: ServiceMintResult) => {
        setMintingProgress({
          stage: "completed",
          message: "NFT minted successfully!",
          transactionHash: result.transactionHash,
          tokenId: result.tokenId,
        });
      },
      onError: (error: Error) => {
        setMintingProgress({
          stage: "failed",
          message: "Minting failed",
          error: error.message || "Unknown error occurred",
        });
      },
    };
  }, []);

  // Main minting function
  const mintNFT = useCallback(
    async (params: MintNFTParams): Promise<MintNFTResult> => {
      if (!mintingService) {
        throw new Error(
          "Minting service not available. Please connect your wallet."
        );
      }

      // Store params for retry functionality
      setLastMintParams(params);

      try {
        const progressCallback = createProgressCallback();
        const result = await mintingService.mintNFT(params, progressCallback);
        return result;
      } catch (error: any) {
        console.error("NFT minting failed:", error);
        throw error;
      }
    },
    [mintingService, createProgressCallback]
  );

  // Retry last minting attempt
  const retryMinting = useCallback(async (): Promise<MintNFTResult | null> => {
    if (!lastMintParams) {
      return null;
    }

    return mintNFT(lastMintParams);
  }, [lastMintParams, mintNFT]);

  // Computed loading state
  const isLoading = [
    "validating",
    "uploading",
    "minting",
    "confirming",
  ].includes(mintingProgress.stage);

  return {
    mintingProgress,
    isLoading,
    mintNFT,
    resetMinting,
    retryMinting,
    mintingService,
  };
};
