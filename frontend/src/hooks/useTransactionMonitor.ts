import { useState, useEffect, useCallback } from "react";
import { useWeb3 } from "./useWeb3";

export interface TransactionMonitorState {
  hash: string;
  status: "pending" | "confirmed" | "failed";
  confirmations: number;
  blockNumber?: number;
  gasUsed?: number;
  error?: string;
}

export interface UseTransactionMonitorReturn {
  monitorTransaction: (hash: string) => Promise<TransactionMonitorState>;
  stopMonitoring: () => void;
  isMonitoring: boolean;
  currentTransaction: TransactionMonitorState | null;
}

export const useTransactionMonitor = (): UseTransactionMonitorReturn => {
  const { web3 } = useWeb3();
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [currentTransaction, setCurrentTransaction] =
    useState<TransactionMonitorState | null>(null);
  const [monitoringInterval, setMonitoringInterval] =
    useState<NodeJS.Timeout | null>(null);

  const stopMonitoring = useCallback(() => {
    if (monitoringInterval) {
      clearInterval(monitoringInterval);
      setMonitoringInterval(null);
    }
    setIsMonitoring(false);
  }, [monitoringInterval]);

  const monitorTransaction = useCallback(
    async (hash: string): Promise<TransactionMonitorState> => {
      if (!web3) {
        throw new Error("Web3 not available");
      }

      setIsMonitoring(true);
      setCurrentTransaction({
        hash,
        status: "pending",
        confirmations: 0,
      });

      return new Promise((resolve, reject) => {
        const checkTransaction = async () => {
          try {
            const receipt = await web3.eth.getTransactionReceipt(hash);

            if (receipt) {
              // Transaction is mined
              const currentBlock = await web3.eth.getBlockNumber();
              const confirmations =
                Number(currentBlock) - Number(receipt.blockNumber);

              const finalState: TransactionMonitorState = {
                hash,
                status: receipt.status ? "confirmed" : "failed",
                confirmations,
                blockNumber: Number(receipt.blockNumber),
                gasUsed: Number(receipt.gasUsed),
                error: receipt.status ? undefined : "Transaction failed",
              };

              setCurrentTransaction(finalState);

              // Consider transaction confirmed after 1 confirmation
              if (confirmations >= 1) {
                stopMonitoring();
                resolve(finalState);
              }
            } else {
              // Transaction still pending
              setCurrentTransaction((prev) =>
                prev
                  ? {
                      ...prev,
                      confirmations: 0,
                    }
                  : null
              );
            }
          } catch (error: any) {
            console.error("Error monitoring transaction:", error);
            const errorState: TransactionMonitorState = {
              hash,
              status: "failed",
              confirmations: 0,
              error: error.message || "Failed to monitor transaction",
            };

            setCurrentTransaction(errorState);
            stopMonitoring();
            reject(error);
          }
        };

        // Check immediately
        checkTransaction();

        // Then check every 2 seconds
        const interval = setInterval(checkTransaction, 2000);
        setMonitoringInterval(interval);

        // Timeout after 5 minutes
        setTimeout(() => {
          if (isMonitoring) {
            stopMonitoring();
            const timeoutState: TransactionMonitorState = {
              hash,
              status: "failed",
              confirmations: 0,
              error: "Transaction monitoring timeout",
            };
            setCurrentTransaction(timeoutState);
            reject(new Error("Transaction monitoring timeout"));
          }
        }, 300000); // 5 minutes
      });
    },
    [web3, isMonitoring, stopMonitoring]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMonitoring();
    };
  }, [stopMonitoring]);

  return {
    monitorTransaction,
    stopMonitoring,
    isMonitoring,
    currentTransaction,
  };
};
