import {
  ContractService,
  LicenseTerms,
  TransactionResult,
} from "./contractService";
import { validateFile, getContentType } from "../utils/helpers";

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

export interface MintingProgressCallback {
  onValidating?: () => void;
  onUploading?: (progress: number) => void;
  onMinting?: () => void;
  onConfirming?: (transactionHash: string) => void;
  onCompleted?: (result: MintNFTResult) => void;
  onError?: (error: Error) => void;
}

/**
 * Service class for NFT minting operations that combines IPFS upload with contract minting
 */
export class NFTMintingService {
  private contractService: ContractService;
  private ipfsUploadFunction: (
    file: File,
    onProgress?: (progress: { percentage: number }) => void
  ) => Promise<{ hash: string; size: number; url: string }>;

  constructor(
    contractService: ContractService,
    ipfsUploadFunction: (
      file: File,
      onProgress?: (progress: { percentage: number }) => void
    ) => Promise<{ hash: string; size: number; url: string }>
  ) {
    this.contractService = contractService;
    this.ipfsUploadFunction = ipfsUploadFunction;
  }

  /**
   * Mint NFT by uploading content to IPFS and then minting on blockchain
   */
  async mintNFT(
    params: MintNFTParams,
    progressCallback?: MintingProgressCallback
  ): Promise<MintNFTResult> {
    const { file, title, description, licenseTerms } = params;

    try {
      // Stage 1: Validation
      progressCallback?.onValidating?.();

      // Validate file
      const fileValidation = validateFile(file);
      if (!fileValidation.isValid) {
        throw new Error(fileValidation.error || "Invalid file");
      }

      // Validate required fields
      if (!title.trim()) {
        throw new Error("Title is required");
      }
      if (!description.trim()) {
        throw new Error("Description is required");
      }
      if (!licenseTerms.price || parseFloat(licenseTerms.price) <= 0) {
        throw new Error("Valid price is required");
      }
      if (
        licenseTerms.royaltyPercent < 0 ||
        licenseTerms.royaltyPercent > 5000
      ) {
        throw new Error("Royalty percentage must be between 0% and 50%");
      }

      // Stage 2: Upload to IPFS
      const uploadResult = await this.ipfsUploadFunction(file, (progress) => {
        progressCallback?.onUploading?.(progress.percentage);
      });

      // Stage 3: Mint NFT on blockchain
      progressCallback?.onMinting?.();

      const contentType = getContentType(file);
      const mintResult = await this.contractService.mintContent(
        uploadResult.hash,
        contentType,
        title,
        description,
        licenseTerms
      );

      // Stage 4: Confirming
      progressCallback?.onConfirming?.(mintResult.result.transactionHash);

      // Stage 5: Completed
      const result: MintNFTResult = {
        tokenId: mintResult.tokenId,
        transactionHash: mintResult.result.transactionHash,
        ipfsHash: uploadResult.hash,
        transactionResult: mintResult.result,
      };

      progressCallback?.onCompleted?.(result);
      return result;
    } catch (error: any) {
      console.error("NFT minting failed:", error);
      progressCallback?.onError?.(error);
      throw error;
    }
  }

  /**
   * Estimate gas costs for minting
   */
  async estimateMintingCosts(
    ipfsHash: string,
    contentType: string,
    title: string,
    description: string,
    licenseTerms: LicenseTerms
  ) {
    return this.contractService.estimateMintGas(
      ipfsHash,
      contentType,
      title,
      description,
      licenseTerms
    );
  }
}

/**
 * Factory function to create NFT minting service
 */
export const createNFTMintingService = (
  contractService: ContractService,
  ipfsUploadFunction: (
    file: File,
    onProgress?: (progress: { percentage: number }) => void
  ) => Promise<{ hash: string; size: number; url: string }>
): NFTMintingService => {
  return new NFTMintingService(contractService, ipfsUploadFunction);
};
