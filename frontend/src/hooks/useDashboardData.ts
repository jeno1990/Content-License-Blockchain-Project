import { useState, useEffect, useCallback } from "react";
import { useContract } from "./useContract";
import { useWallet } from "./useWallet";
import { ContentMetadata, LicenseTerms } from "../services/contractService";

export interface CreatedContent {
  tokenId: number;
  metadata: ContentMetadata;
  licenseTerms: LicenseTerms;
  licensesSold: number;
  totalEarnings: string;
}

export interface PurchasedLicense {
  tokenId: number;
  metadata: ContentMetadata;
  licenseTerms: LicenseTerms;
  purchaseDate: number;
  expiryDate: number;
  isActive: boolean;
}

export interface DashboardStats {
  contentCreated: number;
  totalEarnings: string;
  licensesSold: number;
  licensesOwned: number;
}

export interface UseDashboardDataReturn {
  stats: DashboardStats;
  createdContent: CreatedContent[];
  purchasedLicenses: PurchasedLicense[];
  isLoading: boolean;
  error: string | null;
  refreshData: () => Promise<void>;
  pendingWithdrawal: string;
  withdrawRoyalties: () => Promise<void>;
  isWithdrawing: boolean;
}

export const useDashboardData = (): UseDashboardDataReturn => {
  const { account } = useWallet();
  const {
    contractService,
    getTotalSupply,
    getContentMetadata,
    getLicenseTerms,
    hasValidLicense,
    getPendingWithdrawal,
    withdrawRoyalties: contractWithdrawRoyalties,
  } = useContract();

  const [stats, setStats] = useState<DashboardStats>({
    contentCreated: 0,
    totalEarnings: "0",
    licensesSold: 0,
    licensesOwned: 0,
  });

  const [createdContent, setCreatedContent] = useState<CreatedContent[]>([]);
  const [purchasedLicenses, setPurchasedLicenses] = useState<
    PurchasedLicense[]
  >([]);
  const [pendingWithdrawal, setPendingWithdrawal] = useState<string>("0");
  const [isLoading, setIsLoading] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch created content (NFTs owned by the user)
  const fetchCreatedContent = useCallback(async (): Promise<
    CreatedContent[]
  > => {
    if (!contractService || !account) return [];

    try {
      const totalSupply = await getTotalSupply();
      const userContent: CreatedContent[] = [];

      // Check each token to see if user is the creator
      for (let tokenId = 0; tokenId < totalSupply; tokenId++) {
        try {
          const metadata = await getContentMetadata(tokenId);

          // Check if current user is the creator
          if (metadata.creator.toLowerCase() === account.toLowerCase()) {
            const licenseTerms = await getLicenseTerms(tokenId);

            // For now, we'll set licensesSold and totalEarnings to 0
            // In a full implementation, you'd track this via events or additional contract methods
            userContent.push({
              tokenId,
              metadata,
              licenseTerms,
              licensesSold: 0,
              totalEarnings: "0",
            });
          }
        } catch (error) {
          console.warn(`Failed to fetch data for token ${tokenId}:`, error);
        }
      }

      return userContent;
    } catch (error) {
      console.error("Failed to fetch created content:", error);
      return [];
    }
  }, [
    contractService,
    account,
    getTotalSupply,
    getContentMetadata,
    getLicenseTerms,
  ]);

  // Fetch purchased licenses
  const fetchPurchasedLicenses = useCallback(async (): Promise<
    PurchasedLicense[]
  > => {
    if (!contractService || !account) return [];

    try {
      const totalSupply = await getTotalSupply();
      const userLicenses: PurchasedLicense[] = [];

      // Check each token to see if user has a valid license
      for (let tokenId = 0; tokenId < totalSupply; tokenId++) {
        try {
          const hasLicense = await hasValidLicense(tokenId, account);

          if (hasLicense) {
            const metadata = await getContentMetadata(tokenId);
            const licenseTerms = await getLicenseTerms(tokenId);

            // For now, we'll use placeholder dates
            // In a full implementation, you'd get this from contract events or storage
            const purchaseDate = Date.now() - 86400000; // 1 day ago
            const expiryDate =
              licenseTerms.duration > 0
                ? purchaseDate + licenseTerms.duration * 1000
                : 0; // 0 means no expiration

            userLicenses.push({
              tokenId,
              metadata,
              licenseTerms,
              purchaseDate,
              expiryDate,
              isActive: true,
            });
          }
        } catch (error) {
          console.warn(`Failed to check license for token ${tokenId}:`, error);
        }
      }

      return userLicenses;
    } catch (error) {
      console.error("Failed to fetch purchased licenses:", error);
      return [];
    }
  }, [
    contractService,
    account,
    getTotalSupply,
    hasValidLicense,
    getContentMetadata,
    getLicenseTerms,
  ]);

  // Fetch pending withdrawal amount
  const fetchPendingWithdrawal = useCallback(async (): Promise<string> => {
    if (!account) return "0";

    try {
      return await getPendingWithdrawal(account);
    } catch (error) {
      console.error("Failed to fetch pending withdrawal:", error);
      return "0";
    }
  }, [account, getPendingWithdrawal]);

  // Refresh all dashboard data
  const refreshData = useCallback(async () => {
    if (!account) return;

    setIsLoading(true);
    setError(null);

    try {
      const [content, licenses, withdrawal] = await Promise.all([
        fetchCreatedContent(),
        fetchPurchasedLicenses(),
        fetchPendingWithdrawal(),
      ]);

      setCreatedContent(content);
      setPurchasedLicenses(licenses);
      setPendingWithdrawal(withdrawal);

      // Calculate stats
      const totalEarnings = content.reduce((sum, item) => {
        return sum + parseFloat(item.totalEarnings);
      }, 0);

      const totalLicensesSold = content.reduce((sum, item) => {
        return sum + item.licensesSold;
      }, 0);

      setStats({
        contentCreated: content.length,
        totalEarnings: totalEarnings.toString(),
        licensesSold: totalLicensesSold,
        licensesOwned: licenses.length,
      });
    } catch (error: any) {
      console.error("Failed to refresh dashboard data:", error);
      setError(error.message || "Failed to load dashboard data");
    } finally {
      setIsLoading(false);
    }
  }, [
    account,
    fetchCreatedContent,
    fetchPurchasedLicenses,
    fetchPendingWithdrawal,
  ]);

  // Withdraw royalties
  const withdrawRoyalties = useCallback(async () => {
    if (!contractService) {
      throw new Error("Contract service not available");
    }

    setIsWithdrawing(true);
    try {
      await contractWithdrawRoyalties();
      // Refresh pending withdrawal amount after successful withdrawal
      const newWithdrawal = await fetchPendingWithdrawal();
      setPendingWithdrawal(newWithdrawal);
    } catch (error) {
      console.error("Failed to withdraw royalties:", error);
      throw error;
    } finally {
      setIsWithdrawing(false);
    }
  }, [contractService, contractWithdrawRoyalties, fetchPendingWithdrawal]);

  // Load data when account changes
  useEffect(() => {
    if (account) {
      refreshData();
    } else {
      // Reset data when wallet disconnected
      setStats({
        contentCreated: 0,
        totalEarnings: "0",
        licensesSold: 0,
        licensesOwned: 0,
      });
      setCreatedContent([]);
      setPurchasedLicenses([]);
      setPendingWithdrawal("0");
    }
  }, [account, refreshData]);

  return {
    stats,
    createdContent,
    purchasedLicenses,
    isLoading,
    error,
    refreshData,
    pendingWithdrawal,
    withdrawRoyalties,
    isWithdrawing,
  };
};
