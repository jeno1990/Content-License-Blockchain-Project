import Web3 from "web3";
import { ContractService, LicenseTerms } from "../services/contractService";
import {
  NFTMintingService,
  createNFTMintingService,
  MintNFTParams,
  MintNFTResult,
} from "../services/nftMintingService";

/**
 * Simple utility function to mint NFT with IPFS upload and contract minting
 * This is a standalone function that doesn't require React hooks
 */
export interface MintNFTUtilityParams extends MintNFTParams {
  web3: Web3;
  account: string;
  ipfsUploadFunction: (
    file: File,
    onProgress?: (progress: { percentage: number }) => void
  ) => Promise<{ hash: string; size: number; url: string }>;
  onProgress?: (
    stage: string,
    progress?: number,
    transactionHash?: string
  ) => void;
}

/**
 * Mint NFT utility function that combines IPFS upload with contract minting
 *
 * @param params - Minting parameters including web3 instance, account, and file data
 * @returns Promise<MintNFTResult> - Result containing token ID, transaction hash, and IPFS hash
 */
export async function mintNFT(
  params: MintNFTUtilityParams
): Promise<MintNFTResult> {
  const {
    web3,
    account,
    ipfsUploadFunction,
    onProgress,
    file,
    title,
    description,
    licenseTerms,
  } = params;

  try {
    // Create contract service
    onProgress?.("Initializing contract service...");
    const contractService = new ContractService(web3, account);

    // Create minting service
    const mintingService = createNFTMintingService(
      contractService,
      ipfsUploadFunction
    );

    // Execute minting with progress callbacks
    const result = await mintingService.mintNFT(
      { file, title, description, licenseTerms },
      {
        onValidating: () => onProgress?.("Validating file and parameters..."),
        onUploading: (progress) =>
          onProgress?.("Uploading to IPFS...", progress),
        onMinting: () => onProgress?.("Minting NFT on blockchain..."),
        onConfirming: (hash) =>
          onProgress?.("Confirming transaction...", undefined, hash),
        onCompleted: () => onProgress?.("NFT minted successfully!"),
        onError: (error) => {
          console.error("Minting error:", error);
          throw error;
        },
      }
    );

    return result;
  } catch (error: any) {
    console.error("mintNFT utility function failed:", error);
    throw new Error(error.message || "Failed to mint NFT");
  }
}

/**
 * Estimate gas costs for minting NFT
 */
export async function estimateMintNFTGas(
  web3: Web3,
  account: string,
  ipfsHash: string,
  contentType: string,
  title: string,
  description: string,
  licenseTerms: LicenseTerms
) {
  try {
    const contractService = new ContractService(web3, account);
    return await contractService.estimateMintGas(
      ipfsHash,
      contentType,
      title,
      description,
      licenseTerms
    );
  } catch (error: any) {
    console.error("Gas estimation failed:", error);
    throw new Error(error.message || "Failed to estimate gas costs");
  }
}

/**
 * Validate minting parameters
 */
export function validateMintNFTParams(
  params: Omit<MintNFTParams, "file"> & { file?: File }
): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!params.file) {
    errors.push("File is required");
  }

  if (!params.title?.trim()) {
    errors.push("Title is required");
  }

  if (!params.description?.trim()) {
    errors.push("Description is required");
  }

  if (
    !params.licenseTerms.price ||
    parseFloat(params.licenseTerms.price) <= 0
  ) {
    errors.push("Valid price is required");
  }

  if (
    params.licenseTerms.royaltyPercent < 0 ||
    params.licenseTerms.royaltyPercent > 5000
  ) {
    errors.push("Royalty percentage must be between 0% and 50%");
  }

  if (params.licenseTerms.duration <= 0) {
    errors.push("License duration must be positive");
  }

  if (
    !["single-use", "unlimited", "time-based"].includes(
      params.licenseTerms.licenseType
    )
  ) {
    errors.push("Invalid license type");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
