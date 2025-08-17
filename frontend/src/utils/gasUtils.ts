import Web3 from "web3";

export interface GasPrice {
  slow: string;
  standard: string;
  fast: string;
  instant: string;
}

export interface GasEstimateWithPrice {
  gasLimit: number;
  gasPrice: string;
  totalCost: string;
  totalCostUSD?: string;
}

export interface GasRecommendation {
  recommended: GasEstimateWithPrice;
  options: {
    slow: GasEstimateWithPrice;
    standard: GasEstimateWithPrice;
    fast: GasEstimateWithPrice;
  };
}

/**
 * Gas utility class for better gas management
 */
export class GasUtils {
  private web3: Web3;
  private ethPriceUSD: number = 0;

  constructor(web3: Web3) {
    this.web3 = web3;
    this.updateETHPrice();
  }

  /**
   * Update ETH price from a public API (optional for USD estimates)
   */
  private async updateETHPrice(): Promise<void> {
    try {
      const response = await fetch(
        "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd"
      );
      const data = await response.json();
      this.ethPriceUSD = data.ethereum?.usd || 0;
    } catch (error) {
      console.warn("Failed to fetch ETH price:", error);
      this.ethPriceUSD = 0;
    }
  }

  /**
   * Get current gas prices from the network
   */
  async getCurrentGasPrices(): Promise<GasPrice> {
    try {
      const gasPrice = await this.web3.eth.getGasPrice();
      const gasPriceGwei = this.web3.utils.fromWei(gasPrice, "gwei");
      const gasPriceNum = parseFloat(gasPriceGwei);

      // Create different speed options based on current gas price
      return {
        slow: this.web3.utils.toWei((gasPriceNum * 0.8).toString(), "gwei"),
        standard: gasPrice.toString(),
        fast: this.web3.utils.toWei((gasPriceNum * 1.2).toString(), "gwei"),
        instant: this.web3.utils.toWei((gasPriceNum * 1.5).toString(), "gwei"),
      };
    } catch (error) {
      console.error("Failed to get gas prices:", error);
      // Fallback gas prices (in gwei)
      return {
        slow: this.web3.utils.toWei("10", "gwei"),
        standard: this.web3.utils.toWei("15", "gwei"),
        fast: this.web3.utils.toWei("20", "gwei"),
        instant: this.web3.utils.toWei("25", "gwei"),
      };
    }
  }

  /**
   * Calculate gas cost in ETH and USD
   */
  calculateGasCost(gasLimit: number, gasPrice: string): GasEstimateWithPrice {
    const totalCostWei = (BigInt(gasLimit) * BigInt(gasPrice)).toString();
    const totalCostETH = this.web3.utils.fromWei(totalCostWei, "ether");
    const totalCostUSD =
      this.ethPriceUSD > 0
        ? (parseFloat(totalCostETH) * this.ethPriceUSD).toFixed(2)
        : undefined;

    return {
      gasLimit,
      gasPrice,
      totalCost: totalCostETH,
      totalCostUSD,
    };
  }

  /**
   * Get gas recommendations for a transaction
   */
  async getGasRecommendations(gasLimit: number): Promise<GasRecommendation> {
    const gasPrices = await this.getCurrentGasPrices();

    const slow = this.calculateGasCost(gasLimit, gasPrices.slow);
    const standard = this.calculateGasCost(gasLimit, gasPrices.standard);
    const fast = this.calculateGasCost(gasLimit, gasPrices.fast);

    return {
      recommended: standard, // Standard is usually the best balance
      options: {
        slow,
        standard,
        fast,
      },
    };
  }

  /**
   * Estimate gas for a contract method with buffer
   */
  async estimateGasWithBuffer(
    contractMethod: any,
    from: string,
    value: string = "0",
    bufferPercent: number = 20
  ): Promise<number> {
    try {
      const gasEstimate = await contractMethod.estimateGas({
        from,
        value,
      });

      // Add buffer to prevent out-of-gas errors
      const buffer = Math.ceil(gasEstimate * (bufferPercent / 100));
      return gasEstimate + buffer;
    } catch (error) {
      console.error("Gas estimation failed:", error);
      throw new Error(
        "Failed to estimate gas. Please check transaction parameters."
      );
    }
  }

  /**
   * Check if user has enough balance for transaction
   */
  async checkSufficientBalance(
    userAddress: string,
    gasLimit: number,
    gasPrice: string,
    transactionValue: string = "0"
  ): Promise<{
    sufficient: boolean;
    required: string;
    available: string;
    shortfall?: string;
  }> {
    try {
      const balance = await this.web3.eth.getBalance(userAddress);
      const gasCost = (BigInt(gasLimit) * BigInt(gasPrice)).toString();
      const totalRequired = (
        BigInt(gasCost) + BigInt(transactionValue)
      ).toString();

      const sufficient = BigInt(balance) >= BigInt(totalRequired);
      const shortfall = sufficient
        ? undefined
        : this.web3.utils.fromWei(
            (BigInt(totalRequired) - BigInt(balance)).toString(),
            "ether"
          );

      return {
        sufficient,
        required: this.web3.utils.fromWei(totalRequired, "ether"),
        available: this.web3.utils.fromWei(balance, "ether"),
        shortfall,
      };
    } catch (error) {
      console.error("Failed to check balance:", error);
      throw new Error("Failed to check account balance");
    }
  }

  /**
   * Format gas price for display
   */
  formatGasPrice(gasPrice: string): string {
    const gwei = this.web3.utils.fromWei(gasPrice, "gwei");
    return `${parseFloat(gwei).toFixed(1)} Gwei`;
  }

  /**
   * Format gas cost for display
   */
  formatGasCost(gasEstimate: GasEstimateWithPrice): string {
    const ethCost = parseFloat(gasEstimate.totalCost).toFixed(6);
    const usdCost = gasEstimate.totalCostUSD
      ? ` (~$${gasEstimate.totalCostUSD})`
      : "";

    return `${ethCost} ETH${usdCost}`;
  }

  /**
   * Get network-specific gas recommendations
   */
  getNetworkGasRecommendations(networkId: number): Partial<GasPrice> {
    switch (networkId) {
      case 1: // Mainnet
        return {
          slow: this.web3.utils.toWei("10", "gwei"),
          standard: this.web3.utils.toWei("15", "gwei"),
          fast: this.web3.utils.toWei("25", "gwei"),
        };
      case 11155111: // Sepolia
        return {
          slow: this.web3.utils.toWei("1", "gwei"),
          standard: this.web3.utils.toWei("2", "gwei"),
          fast: this.web3.utils.toWei("5", "gwei"),
        };
      case 1337: // Local/Hardhat
        return {
          slow: this.web3.utils.toWei("1", "gwei"),
          standard: this.web3.utils.toWei("1", "gwei"),
          fast: this.web3.utils.toWei("1", "gwei"),
        };
      default:
        return {
          slow: this.web3.utils.toWei("1", "gwei"),
          standard: this.web3.utils.toWei("2", "gwei"),
          fast: this.web3.utils.toWei("5", "gwei"),
        };
    }
  }

  /**
   * Monitor gas price trends (for advanced users)
   */
  async monitorGasPrices(
    callback: (prices: GasPrice) => void,
    intervalMs: number = 30000
  ): Promise<() => void> {
    const updatePrices = async () => {
      try {
        const prices = await this.getCurrentGasPrices();
        callback(prices);
      } catch (error) {
        console.error("Failed to update gas prices:", error);
      }
    };

    // Initial update
    await updatePrices();

    // Set up interval
    const interval = setInterval(updatePrices, intervalMs);

    // Return cleanup function
    return () => clearInterval(interval);
  }
}

/**
 * Hook for using gas utilities
 */
export const createGasUtils = (web3: Web3): GasUtils => {
  return new GasUtils(web3);
};

/**
 * Common gas limits for different operations (estimates)
 */
export const COMMON_GAS_LIMITS = {
  MINT_NFT: 200000,
  PURCHASE_LICENSE: 150000,
  CREATE_LISTING: 100000,
  CANCEL_LISTING: 50000,
  WITHDRAW: 50000,
  TRANSFER: 21000,
  APPROVE: 50000,
} as const;

/**
 * Get estimated gas limit for common operations
 */
export function getEstimatedGasLimit(
  operation: keyof typeof COMMON_GAS_LIMITS
): number {
  return COMMON_GAS_LIMITS[operation];
}
