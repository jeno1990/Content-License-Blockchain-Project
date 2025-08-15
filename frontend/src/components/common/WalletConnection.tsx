import React, { useState } from "react";
import { useWallet } from "../../hooks/useWallet";
import LoadingSpinner from "./LoadingSpinner";
import ErrorMessage from "./ErrorMessage";

const WalletConnection: React.FC = () => {
  const {
    account,
    isConnected,
    isLoading,
    error,
    balance,
    isCorrectNetwork,
    networkName,
    connect,
    disconnect,
    switchToCorrectNetwork,
  } = useWallet();

  const [isConnecting, setIsConnecting] = useState(false);
  const [isSwitchingNetwork, setIsSwitchingNetwork] = useState(false);

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      await connect();
    } catch (error) {
      console.error("Connection failed:", error);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSwitchNetwork = async () => {
    setIsSwitchingNetwork(true);
    try {
      await switchToCorrectNetwork();
    } catch (error) {
      console.error("Network switch failed:", error);
    } finally {
      setIsSwitchingNetwork(false);
    }
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const formatBalance = (balance: string) => {
    const num = parseFloat(balance);
    return num.toFixed(4);
  };

  if (isLoading || isConnecting) {
    return (
      <div className="flex items-center space-x-2">
        <LoadingSpinner size="sm" />
        <span className="text-sm text-gray-600">
          {isConnecting ? "Connecting..." : "Loading..."}
        </span>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="flex flex-col items-end space-y-2">
        <button
          onClick={handleConnect}
          className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
        >
          Connect Wallet
        </button>
        {error && (
          <div className="text-xs text-red-600 max-w-xs text-right">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end space-y-2">
      {/* Network Warning */}
      {!isCorrectNetwork && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-2">
          <div className="flex items-center space-x-2">
            <svg
              className="w-4 h-4 text-yellow-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
            <div className="flex-1">
              <p className="text-sm text-yellow-800">
                Wrong network: {networkName}
              </p>
              <p className="text-xs text-yellow-600">
                Please switch to{" "}
                {process.env.REACT_APP_NETWORK_NAME || "Localhost"}
              </p>
            </div>
            <button
              onClick={handleSwitchNetwork}
              disabled={isSwitchingNetwork}
              className="px-3 py-1 bg-yellow-100 hover:bg-yellow-200 text-yellow-800 text-xs font-medium rounded transition-colors disabled:opacity-50"
            >
              {isSwitchingNetwork ? <LoadingSpinner size="sm" /> : "Switch"}
            </button>
          </div>
        </div>
      )}

      {/* Wallet Info */}
      <div className="flex items-center space-x-3">
        <div className="text-right">
          <div className="flex items-center space-x-2 bg-green-50 px-3 py-2 rounded-lg">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <div className="text-sm">
              <div className="font-medium text-green-700">
                {formatAddress(account || "")}
              </div>
              <div className="text-xs text-green-600">
                {formatBalance(balance)} ETH
              </div>
            </div>
          </div>
        </div>

        <button
          onClick={disconnect}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
        >
          Disconnect
        </button>
      </div>

      {/* Network Info */}
      <div className="text-xs text-gray-500">Network: {networkName}</div>
    </div>
  );
};

export default WalletConnection;
