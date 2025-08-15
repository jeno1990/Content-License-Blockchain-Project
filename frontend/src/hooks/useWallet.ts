import { useState, useEffect, useCallback } from "react";
import { useWeb3 } from "./useWeb3";
import { NETWORKS } from "../utils/constants";

interface WalletState {
  balance: string;
  isCorrectNetwork: boolean;
  networkName: string;
}

interface UseWalletReturn extends WalletState {
  account: string | null;
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchToCorrectNetwork: () => Promise<void>;
  refreshBalance: () => Promise<void>;
}

export const useWallet = (): UseWalletReturn => {
  const {
    account,
    networkId,
    isConnected,
    isLoading,
    error,
    connectWallet,
    disconnectWallet,
    switchNetwork,
    getBalance,
  } = useWeb3();

  const [walletState, setWalletState] = useState<WalletState>({
    balance: "0",
    isCorrectNetwork: false,
    networkName: "Unknown",
  });

  // Get expected network from environment
  const expectedNetworkId = parseInt(
    process.env.REACT_APP_NETWORK_ID || "1337"
  );
  const expectedNetwork =
    Object.values(NETWORKS).find((n) => n.chainId === expectedNetworkId) ||
    NETWORKS.LOCALHOST;

  // Check if on correct network
  const checkNetwork = useCallback(() => {
    const isCorrect = networkId === expectedNetworkId;
    const currentNetwork = Object.values(NETWORKS).find(
      (n) => n.chainId === networkId
    );

    setWalletState((prev) => ({
      ...prev,
      isCorrectNetwork: isCorrect,
      networkName: currentNetwork?.name || "Unknown Network",
    }));

    return isCorrect;
  }, [networkId, expectedNetworkId]);

  // Refresh balance
  const refreshBalance = useCallback(async () => {
    if (!isConnected) return;

    try {
      const balance = await getBalance();
      setWalletState((prev) => ({ ...prev, balance }));
    } catch (error) {
      console.error("Failed to refresh balance:", error);
    }
  }, [isConnected, getBalance]);

  // Switch to correct network
  const switchToCorrectNetwork = useCallback(async () => {
    try {
      await switchNetwork(expectedNetworkId);
    } catch (error) {
      console.error("Failed to switch network:", error);
      throw error;
    }
  }, [switchNetwork, expectedNetworkId]);

  // Connect wallet with network check
  const connect = useCallback(async () => {
    try {
      await connectWallet();
    } catch (error) {
      console.error("Failed to connect wallet:", error);
      throw error;
    }
  }, [connectWallet]);

  // Disconnect wallet
  const disconnect = useCallback(() => {
    disconnectWallet();
    setWalletState({
      balance: "0",
      isCorrectNetwork: false,
      networkName: "Unknown",
    });
  }, [disconnectWallet]);

  // Update network status when networkId changes
  useEffect(() => {
    if (networkId) {
      checkNetwork();
    }
  }, [networkId, checkNetwork]);

  // Refresh balance when account or network changes
  useEffect(() => {
    if (isConnected && account) {
      refreshBalance();
    }
  }, [isConnected, account, networkId, refreshBalance]);

  // Auto-refresh balance every 30 seconds
  useEffect(() => {
    if (!isConnected) return;

    const interval = setInterval(() => {
      refreshBalance();
    }, 30000);

    return () => clearInterval(interval);
  }, [isConnected, refreshBalance]);

  return {
    account,
    isConnected,
    isLoading,
    error,
    balance: walletState.balance,
    isCorrectNetwork: walletState.isCorrectNetwork,
    networkName: walletState.networkName,
    connect,
    disconnect,
    switchToCorrectNetwork,
    refreshBalance,
  };
};
