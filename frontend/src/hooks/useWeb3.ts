import { useState, useEffect, useCallback } from "react";
import Web3 from "web3";
import { NETWORKS } from "../utils/constants";

interface Web3State {
  web3: Web3 | null;
  account: string | null;
  networkId: number | null;
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
}

interface UseWeb3Return extends Web3State {
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  switchNetwork: (chainId: number) => Promise<void>;
  getBalance: () => Promise<string>;
}

declare global {
  interface Window {
    ethereum?: any;
  }
}

export const useWeb3 = (): UseWeb3Return => {
  const [state, setState] = useState<Web3State>({
    web3: null,
    account: null,
    networkId: null,
    isConnected: false,
    isLoading: false,
    error: null,
  });

  // Check if MetaMask is installed
  const isMetaMaskInstalled = useCallback(() => {
    return (
      typeof window !== "undefined" && typeof window.ethereum !== "undefined"
    );
  }, []);

  // Initialize Web3 instance
  const initializeWeb3 = useCallback(async () => {
    if (!isMetaMaskInstalled()) {
      setState((prev) => ({
        ...prev,
        error:
          "MetaMask is not installed. Please install MetaMask to continue.",
      }));
      return null;
    }

    try {
      const web3Instance = new Web3(window.ethereum);
      return web3Instance;
    } catch (error) {
      console.error("Failed to initialize Web3:", error);
      setState((prev) => ({
        ...prev,
        error: "Failed to initialize Web3 connection",
      }));
      return null;
    }
  }, [isMetaMaskInstalled]);

  // Connect wallet
  const connectWallet = useCallback(async () => {
    if (!isMetaMaskInstalled()) {
      // Redirect to MetaMask installation
      window.open("https://metamask.io/download/", "_blank");
      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // Request account access
      await window.ethereum.request({ method: "eth_requestAccounts" });

      const web3Instance = await initializeWeb3();
      if (!web3Instance) return;

      const accounts = await web3Instance.eth.getAccounts();
      const networkId = await web3Instance.eth.net.getId();

      if (accounts.length === 0) {
        throw new Error(
          "No accounts found. Please check your MetaMask connection."
        );
      }

      setState((prev) => ({
        ...prev,
        web3: web3Instance,
        account: accounts[0],
        networkId: Number(networkId),
        isConnected: true,
        isLoading: false,
        error: null,
      }));

      // Store connection state
      localStorage.setItem("walletConnected", "true");
    } catch (error: any) {
      console.error("Failed to connect wallet:", error);
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: error.message || "Failed to connect wallet",
      }));
    }
  }, [isMetaMaskInstalled, initializeWeb3]);

  // Disconnect wallet
  const disconnectWallet = useCallback(() => {
    setState({
      web3: null,
      account: null,
      networkId: null,
      isConnected: false,
      isLoading: false,
      error: null,
    });

    localStorage.removeItem("walletConnected");
  }, []);

  // Switch network
  const switchNetwork = useCallback(async (chainId: number) => {
    if (!window.ethereum) return;

    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: `0x${chainId.toString(16)}` }],
      });
    } catch (error: any) {
      // If network doesn't exist, add it
      if (error.code === 4902) {
        const network = Object.values(NETWORKS).find(
          (n) => n.chainId === chainId
        );
        if (network) {
          try {
            await window.ethereum.request({
              method: "wallet_addEthereumChain",
              params: [
                {
                  chainId: `0x${chainId.toString(16)}`,
                  chainName: network.name,
                  rpcUrls: [network.rpcUrl],
                  nativeCurrency: {
                    name: "ETH",
                    symbol: "ETH",
                    decimals: 18,
                  },
                },
              ],
            });
          } catch (addError) {
            console.error("Failed to add network:", addError);
            throw addError;
          }
        }
      } else {
        console.error("Failed to switch network:", error);
        throw error;
      }
    }
  }, []);

  // Get account balance
  const getBalance = useCallback(async (): Promise<string> => {
    if (!state.web3 || !state.account) {
      return "0";
    }

    try {
      const balance = await state.web3.eth.getBalance(state.account);
      return state.web3.utils.fromWei(balance, "ether");
    } catch (error) {
      console.error("Failed to get balance:", error);
      return "0";
    }
  }, [state.web3, state.account]);

  // Handle account changes
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts: string[]) => {
      if (accounts.length === 0) {
        disconnectWallet();
      } else if (accounts[0] !== state.account) {
        setState((prev) => ({ ...prev, account: accounts[0] }));
      }
    };

    const handleChainChanged = (chainId: string) => {
      const networkId = parseInt(chainId, 16);
      setState((prev) => ({ ...prev, networkId }));
    };

    const handleDisconnect = () => {
      disconnectWallet();
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);
    window.ethereum.on("disconnect", handleDisconnect);

    return () => {
      if (window.ethereum.removeListener) {
        window.ethereum.removeListener(
          "accountsChanged",
          handleAccountsChanged
        );
        window.ethereum.removeListener("chainChanged", handleChainChanged);
        window.ethereum.removeListener("disconnect", handleDisconnect);
      }
    };
  }, [state.account, disconnectWallet]);

  // Check for existing connection on mount
  useEffect(() => {
    const checkConnection = async () => {
      const wasConnected = localStorage.getItem("walletConnected");
      if (wasConnected && isMetaMaskInstalled()) {
        try {
          const accounts = await window.ethereum.request({
            method: "eth_accounts",
          });
          if (accounts.length > 0) {
            await connectWallet();
          }
        } catch (error) {
          console.error("Failed to check existing connection:", error);
        }
      }
    };

    checkConnection();
  }, [isMetaMaskInstalled, connectWallet]);

  return {
    ...state,
    connectWallet,
    disconnectWallet,
    switchNetwork,
    getBalance,
  };
};
