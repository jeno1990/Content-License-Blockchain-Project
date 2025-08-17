import { useState, useEffect, useCallback, useMemo } from "react";
import { useWeb3 } from "./useWeb3";
import {
  ContractService,
  LicenseTerms,
  ContentMetadata,
  TransactionResult,
  GasEstimate,
  Listing,
} from "../services/contractService";

// Transaction status types
export type TransactionStatus =
  | "idle"
  | "estimating"
  | "pending"
  | "confirming"
  | "confirmed"
  | "failed";

export interface TransactionState {
  status: TransactionStatus;
  hash?: string;
  error?: string;
  gasEstimate?: GasEstimate;
  result?: TransactionResult;
}

export interface UseContractReturn {
  // Contract service instance
  contractService: ContractService | null;

  // Transaction state
  transactionState: TransactionState;

  // Content NFT methods
  mintContent: (
    ipfsHash: string,
    contentType: string,
    title: string,
    description: string,
    licenseTerms: LicenseTerms
  ) => Promise<{ result: TransactionResult; tokenId: number }>;

  purchaseLicense: (
    tokenId: number,
    price: string
  ) => Promise<TransactionResult>;
  withdrawRoyalties: () => Promise<TransactionResult>;

  // Marketplace methods
  createListing: (tokenId: number, price: string) => Promise<TransactionResult>;
  purchaseFromMarketplace: (
    tokenId: number,
    price: string
  ) => Promise<TransactionResult>;
  cancelListing: (tokenId: number) => Promise<TransactionResult>;
  withdrawFromMarketplace: () => Promise<TransactionResult>;

  // View methods
  getContentMetadata: (tokenId: number) => Promise<ContentMetadata>;
  getLicenseTerms: (tokenId: number) => Promise<LicenseTerms>;
  hasValidLicense: (tokenId: number, user: string) => Promise<boolean>;
  getPendingWithdrawal: (address: string) => Promise<string>;
  getTotalSupply: () => Promise<number>;
  getActiveListings: () => Promise<{ tokenIds: number[]; listings: Listing[] }>;
  getListing: (tokenId: number) => Promise<Listing>;

  // Gas estimation methods
  estimateMintGas: (
    ipfsHash: string,
    contentType: string,
    title: string,
    description: string,
    licenseTerms: LicenseTerms
  ) => Promise<GasEstimate>;

  estimatePurchaseGas: (tokenId: number, price: string) => Promise<GasEstimate>;

  // Utility methods
  resetTransaction: () => void;
  isTransactionPending: boolean;
}

export const useContract = (): UseContractReturn => {
  const { web3, account, isConnected } = useWeb3();

  const [transactionState, setTransactionState] = useState<TransactionState>({
    status: "idle",
  });

  // Create contract service instance
  const contractService = useMemo(() => {
    if (!web3 || !account || !isConnected) {
      return null;
    }

    try {
      return new ContractService(web3, account);
    } catch (error) {
      console.error("Failed to create contract service:", error);
      return null;
    }
  }, [web3, account, isConnected]);

  // Reset transaction state
  const resetTransaction = useCallback(() => {
    setTransactionState({ status: "idle" });
  }, []);

  // Transaction wrapper with state management
  const executeTransaction = useCallback(
    async <T extends TransactionResult>(
      operation: () => Promise<T>,
      operationName: string
    ): Promise<T> => {
      if (!contractService) {
        throw new Error(
          "Contract service not available. Please connect your wallet."
        );
      }

      try {
        setTransactionState({ status: "pending" });

        const result = await operation();

        setTransactionState({
          status: "confirming",
          hash: result.transactionHash,
          result,
        });

        // Wait for confirmation (transaction is already mined when we get the result)
        setTransactionState({
          status: "confirmed",
          hash: result.transactionHash,
          result,
        });

        return result;
      } catch (error: any) {
        console.error(`${operationName} failed:`, error);
        setTransactionState({
          status: "failed",
          error: error.message || `${operationName} failed`,
        });
        throw error;
      }
    },
    [contractService]
  );

  // Transaction wrapper with gas estimation
  const executeTransactionWithGasEstimate = useCallback(
    async <T extends TransactionResult>(
      operation: () => Promise<T>,
      gasEstimation: () => Promise<GasEstimate>,
      operationName: string
    ): Promise<T> => {
      if (!contractService) {
        throw new Error(
          "Contract service not available. Please connect your wallet."
        );
      }

      try {
        // First estimate gas
        setTransactionState({ status: "estimating" });
        const gasEstimate = await gasEstimation();

        setTransactionState({
          status: "pending",
          gasEstimate,
        });

        const result = await operation();

        setTransactionState({
          status: "confirming",
          hash: result.transactionHash,
          gasEstimate,
          result,
        });

        setTransactionState({
          status: "confirmed",
          hash: result.transactionHash,
          gasEstimate,
          result,
        });

        return result;
      } catch (error: any) {
        console.error(`${operationName} failed:`, error);
        setTransactionState({
          status: "failed",
          error: error.message || `${operationName} failed`,
        });
        throw error;
      }
    },
    [contractService]
  );

  // Content NFT methods
  const mintContent = useCallback(
    async (
      ipfsHash: string,
      contentType: string,
      title: string,
      description: string,
      licenseTerms: LicenseTerms
    ): Promise<{ result: TransactionResult; tokenId: number }> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }

      try {
        // First estimate gas
        setTransactionState({ status: "estimating" });
        const gasEstimate = await contractService.estimateMintGas(
          ipfsHash,
          contentType,
          title,
          description,
          licenseTerms
        );

        setTransactionState({
          status: "pending",
          gasEstimate,
        });

        const result = await contractService.mintContent(
          ipfsHash,
          contentType,
          title,
          description,
          licenseTerms
        );

        setTransactionState({
          status: "confirming",
          hash: result.result.transactionHash,
          gasEstimate,
          result: result.result,
        });

        setTransactionState({
          status: "confirmed",
          hash: result.result.transactionHash,
          gasEstimate,
          result: result.result,
        });

        return result;
      } catch (error: any) {
        console.error("Mint Content failed:", error);
        setTransactionState({
          status: "failed",
          error: error.message || "Mint Content failed",
        });
        throw error;
      }
    },
    [contractService]
  );

  const purchaseLicense = useCallback(
    async (tokenId: number, price: string) => {
      return executeTransactionWithGasEstimate(
        () => contractService!.purchaseLicense(tokenId, price),
        () => contractService!.estimatePurchaseGas(tokenId, price),
        "Purchase License"
      );
    },
    [contractService, executeTransactionWithGasEstimate]
  );

  const withdrawRoyalties = useCallback(async () => {
    return executeTransaction(
      () => contractService!.withdrawRoyalties(),
      "Withdraw Royalties"
    );
  }, [contractService, executeTransaction]);

  // Marketplace methods
  const createListing = useCallback(
    async (tokenId: number, price: string) => {
      return executeTransaction(
        () => contractService!.createListing(tokenId, price),
        "Create Listing"
      );
    },
    [contractService, executeTransaction]
  );

  const purchaseFromMarketplace = useCallback(
    async (tokenId: number, price: string) => {
      return executeTransaction(
        () => contractService!.purchaseFromMarketplace(tokenId, price),
        "Purchase from Marketplace"
      );
    },
    [contractService, executeTransaction]
  );

  const cancelListing = useCallback(
    async (tokenId: number) => {
      return executeTransaction(
        () => contractService!.cancelListing(tokenId),
        "Cancel Listing"
      );
    },
    [contractService, executeTransaction]
  );

  const withdrawFromMarketplace = useCallback(async () => {
    return executeTransaction(
      () => contractService!.withdrawFromMarketplace(),
      "Withdraw from Marketplace"
    );
  }, [contractService, executeTransaction]);

  // View methods (no transaction state needed)
  const getContentMetadata = useCallback(
    async (tokenId: number): Promise<ContentMetadata> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }
      return contractService.getContentMetadata(tokenId);
    },
    [contractService]
  );

  const getLicenseTerms = useCallback(
    async (tokenId: number): Promise<LicenseTerms> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }
      return contractService.getLicenseTerms(tokenId);
    },
    [contractService]
  );

  const hasValidLicense = useCallback(
    async (tokenId: number, user: string): Promise<boolean> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }
      return contractService.hasValidLicense(tokenId, user);
    },
    [contractService]
  );

  const getPendingWithdrawal = useCallback(
    async (address: string): Promise<string> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }
      return contractService.getPendingWithdrawal(address);
    },
    [contractService]
  );

  const getTotalSupply = useCallback(async (): Promise<number> => {
    if (!contractService) {
      throw new Error("Contract service not available");
    }
    return contractService.getTotalSupply();
  }, [contractService]);

  const getActiveListings = useCallback(async (): Promise<{
    tokenIds: number[];
    listings: Listing[];
  }> => {
    if (!contractService) {
      throw new Error("Contract service not available");
    }
    return contractService.getActiveListings();
  }, [contractService]);

  const getListing = useCallback(
    async (tokenId: number): Promise<Listing> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }
      return contractService.getListing(tokenId);
    },
    [contractService]
  );

  // Gas estimation methods
  const estimateMintGas = useCallback(
    async (
      ipfsHash: string,
      contentType: string,
      title: string,
      description: string,
      licenseTerms: LicenseTerms
    ): Promise<GasEstimate> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }
      return contractService.estimateMintGas(
        ipfsHash,
        contentType,
        title,
        description,
        licenseTerms
      );
    },
    [contractService]
  );

  const estimatePurchaseGas = useCallback(
    async (tokenId: number, price: string): Promise<GasEstimate> => {
      if (!contractService) {
        throw new Error("Contract service not available");
      }
      return contractService.estimatePurchaseGas(tokenId, price);
    },
    [contractService]
  );

  // Reset transaction state when account changes
  useEffect(() => {
    resetTransaction();
  }, [account, resetTransaction]);

  // Computed properties
  const isTransactionPending = useMemo(() => {
    return ["estimating", "pending", "confirming"].includes(
      transactionState.status
    );
  }, [transactionState.status]);

  return {
    contractService,
    transactionState,
    mintContent,
    purchaseLicense,
    withdrawRoyalties,
    createListing,
    purchaseFromMarketplace,
    cancelListing,
    withdrawFromMarketplace,
    getContentMetadata,
    getLicenseTerms,
    hasValidLicense,
    getPendingWithdrawal,
    getTotalSupply,
    getActiveListings,
    getListing,
    estimateMintGas,
    estimatePurchaseGas,
    resetTransaction,
    isTransactionPending,
  };
};
