import Web3 from "web3";
import { Contract } from "web3-eth-contract";
import { AbiItem } from "web3-utils";

// Import contract ABIs
import ContentLicenseNFTABI from "../contracts/ContentLicenseNFT.json";
import LicenseMarketplaceABI from "../contracts/LicenseMarketplace.json";
import contractAddresses from "../contracts/contract-addresses.json";

// Types for contract interactions
export interface LicenseTerms {
  price: string;
  royaltyPercent: number;
  duration: number;
  licenseType: string;
  transferable: boolean;
}

export interface ContentMetadata {
  ipfsHash: string;
  contentType: string;
  title: string;
  description: string;
  creator: string;
  createdAt: number;
}

export interface LicensePurchase {
  licensee: string;
  purchaseDate: number;
  expiryDate: number;
  pricePaid: string;
  active: boolean;
}

export interface Listing {
  tokenId: number;
  seller: string;
  price: string;
  active: boolean;
  createdAt: number;
}

export interface TransactionResult {
  transactionHash: string;
  blockNumber: number;
  gasUsed: number;
  status: boolean;
}

export interface GasEstimate {
  gasLimit: number;
  gasPrice: string;
  estimatedCost: string;
}

// Contract service class
export class ContractService {
  private web3: Web3;
  private contentLicenseNFT: Contract<any> | null = null;
  private licenseMarketplace: Contract<any> | null = null;
  private account: string;

  constructor(web3: Web3, account: string) {
    this.web3 = web3;
    this.account = account;
    this.initializeContracts();
  }

  private initializeContracts(): void {
    try {
      // Initialize ContentLicenseNFT contract
      this.contentLicenseNFT = new this.web3.eth.Contract(
        ContentLicenseNFTABI.abi as AbiItem[],
        contractAddresses.ContentLicenseNFT
      );

      // Initialize LicenseMarketplace contract
      this.licenseMarketplace = new this.web3.eth.Contract(
        LicenseMarketplaceABI.abi as AbiItem[],
        contractAddresses.LicenseMarketplace
      );
    } catch (error) {
      console.error("Failed to initialize contracts:", error);
      throw new Error("Contract initialization failed");
    }
  }

  // Gas estimation helper
  private async estimateGas(
    contractMethod: any,
    value: string = "0"
  ): Promise<GasEstimate> {
    try {
      const gasLimit = await contractMethod.estimateGas({
        from: this.account,
        value,
      });

      const gasPrice = await this.web3.eth.getGasPrice();
      const estimatedCost = this.web3.utils.fromWei(
        (BigInt(gasLimit) * BigInt(gasPrice)).toString(),
        "ether"
      );

      return {
        gasLimit: Math.ceil(gasLimit * 1.2), // Add 20% buffer
        gasPrice: gasPrice.toString(),
        estimatedCost,
      };
    } catch (error) {
      console.error("Gas estimation failed, using fallback:", error);

      // Fallback gas limit for local networks
      const fallbackGasLimit = 500000;
      const gasPrice = await this.web3.eth.getGasPrice();
      const estimatedCost = this.web3.utils.fromWei(
        (BigInt(fallbackGasLimit) * BigInt(gasPrice)).toString(),
        "ether"
      );

      return {
        gasLimit: fallbackGasLimit,
        gasPrice: gasPrice.toString(),
        estimatedCost,
      };
    }
  }

  // Transaction execution helper with proper error handling
  private async executeTransaction(
    contractMethod: any,
    value: string = "0",
    gasEstimate?: GasEstimate
  ): Promise<TransactionResult> {
    try {
      let gas = gasEstimate?.gasLimit;
      let gasPrice = gasEstimate?.gasPrice;

      // If no gas estimate provided, estimate it
      if (!gas || !gasPrice) {
        const estimate = await this.estimateGas(contractMethod, value);
        gas = estimate.gasLimit;
        gasPrice = estimate.gasPrice;
      }

      const receipt = await contractMethod.send({
        from: this.account,
        value,
        gas,
        gasPrice,
      });

      return {
        transactionHash: receipt.transactionHash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed,
        status: receipt.status,
      };
    } catch (error: any) {
      console.error("Transaction execution failed:", error);

      // Parse common error messages
      let errorMessage = "Transaction failed";
      if (error.message) {
        if (error.message.includes("insufficient funds")) {
          errorMessage = "Insufficient funds for transaction";
        } else if (error.message.includes("user rejected")) {
          errorMessage = "Transaction rejected by user";
        } else if (error.message.includes("gas")) {
          errorMessage = "Gas estimation failed or insufficient gas";
        } else if (error.message.includes("revert")) {
          // Extract revert reason if available
          const revertMatch = error.message.match(/revert (.+?)(?:\n|$)/);
          if (revertMatch) {
            errorMessage = `Transaction reverted: ${revertMatch[1]}`;
          } else {
            errorMessage = "Transaction reverted";
          }
        }
      }

      throw new Error(errorMessage);
    }
  }

  // ContentLicenseNFT contract methods
  async mintContent(
    ipfsHash: string,
    contentType: string,
    title: string,
    description: string,
    licenseTerms: LicenseTerms
  ): Promise<{ result: TransactionResult; tokenId: number }> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      const method = this.contentLicenseNFT.methods.mintContent(
        ipfsHash,
        contentType,
        title,
        description,
        {
          price: this.web3.utils.toWei(licenseTerms.price, "ether"),
          royaltyPercent: licenseTerms.royaltyPercent,
          duration: licenseTerms.duration,
          licenseType: licenseTerms.licenseType,
          transferable: licenseTerms.transferable,
        }
      );

      const gasEstimate = await this.estimateGas(method);
      const result = await this.executeTransaction(method, "0", gasEstimate);

      // Get the token ID from the transaction receipt
      const receipt = await this.web3.eth.getTransactionReceipt(
        result.transactionHash
      );
      const tokenId = this.parseTokenIdFromReceipt(receipt);

      return { result, tokenId };
    } catch (error) {
      console.error("Failed to mint content:", error);
      throw error;
    }
  }

  async purchaseLicense(
    tokenId: number,
    price: string
  ): Promise<TransactionResult> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      const method = this.contentLicenseNFT.methods.purchaseLicense(tokenId);
      const value = this.web3.utils.toWei(price, "ether");

      const gasEstimate = await this.estimateGas(method, value);
      return await this.executeTransaction(method, value, gasEstimate);
    } catch (error) {
      console.error("Failed to purchase license:", error);
      throw error;
    }
  }

  async withdrawRoyalties(): Promise<TransactionResult> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      const method = this.contentLicenseNFT.methods.withdrawRoyalties();
      const gasEstimate = await this.estimateGas(method);
      return await this.executeTransaction(method, "0", gasEstimate);
    } catch (error) {
      console.error("Failed to withdraw royalties:", error);
      throw error;
    }
  }

  // LicenseMarketplace contract methods
  async createListing(
    tokenId: number,
    price: string
  ): Promise<TransactionResult> {
    if (!this.licenseMarketplace) {
      throw new Error("LicenseMarketplace contract not initialized");
    }

    try {
      const method = this.licenseMarketplace.methods.createListing(
        tokenId,
        this.web3.utils.toWei(price, "ether")
      );

      const gasEstimate = await this.estimateGas(method);
      return await this.executeTransaction(method, "0", gasEstimate);
    } catch (error) {
      console.error("Failed to create listing:", error);
      throw error;
    }
  }

  async purchaseFromMarketplace(
    tokenId: number,
    price: string
  ): Promise<TransactionResult> {
    if (!this.licenseMarketplace) {
      throw new Error("LicenseMarketplace contract not initialized");
    }

    try {
      const method = this.licenseMarketplace.methods.purchaseLicense(tokenId);
      const value = this.web3.utils.toWei(price, "ether");

      const gasEstimate = await this.estimateGas(method, value);
      return await this.executeTransaction(method, value, gasEstimate);
    } catch (error) {
      console.error("Failed to purchase from marketplace:", error);
      throw error;
    }
  }

  async cancelListing(tokenId: number): Promise<TransactionResult> {
    if (!this.licenseMarketplace) {
      throw new Error("LicenseMarketplace contract not initialized");
    }

    try {
      const method = this.licenseMarketplace.methods.cancelListing(tokenId);
      const gasEstimate = await this.estimateGas(method);
      return await this.executeTransaction(method, "0", gasEstimate);
    } catch (error) {
      console.error("Failed to cancel listing:", error);
      throw error;
    }
  }

  async withdrawFromMarketplace(): Promise<TransactionResult> {
    if (!this.licenseMarketplace) {
      throw new Error("LicenseMarketplace contract not initialized");
    }

    try {
      const method = this.licenseMarketplace.methods.withdraw();
      const gasEstimate = await this.estimateGas(method);
      return await this.executeTransaction(method, "0", gasEstimate);
    } catch (error) {
      console.error("Failed to withdraw from marketplace:", error);
      throw error;
    }
  }

  // View methods (no gas required)
  async getContentMetadata(tokenId: number): Promise<ContentMetadata> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      const metadata = (await this.contentLicenseNFT.methods
        .getContentMetadata(tokenId)
        .call()) as any;

      return {
        ipfsHash: metadata.ipfsHash,
        contentType: metadata.contentType,
        title: metadata.title,
        description: metadata.description,
        creator: metadata.creator,
        createdAt: Number(metadata.createdAt),
      };
    } catch (error) {
      console.error("Failed to get content metadata:", error);
      throw error;
    }
  }

  async getLicenseTerms(tokenId: number): Promise<LicenseTerms> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      const terms = (await this.contentLicenseNFT.methods
        .getLicenseTerms(tokenId)
        .call()) as any;

      return {
        price: this.web3.utils.fromWei(terms.price, "ether"),
        royaltyPercent: Number(terms.royaltyPercent),
        duration: Number(terms.duration),
        licenseType: terms.licenseType,
        transferable: terms.transferable,
      };
    } catch (error) {
      console.error("Failed to get license terms:", error);
      throw error;
    }
  }

  async hasValidLicense(tokenId: number, user: string): Promise<boolean> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      return (await this.contentLicenseNFT.methods
        .hasValidLicense(tokenId, user)
        .call()) as boolean;
    } catch (error) {
      console.error("Failed to check license validity:", error);
      throw error;
    }
  }

  async getPendingWithdrawal(address: string): Promise<string> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      const amount = (await this.contentLicenseNFT.methods
        .getPendingWithdrawal(address)
        .call()) as string;

      return this.web3.utils.fromWei(amount, "ether");
    } catch (error) {
      console.error("Failed to get pending withdrawal:", error);
      throw error;
    }
  }

  async getTotalSupply(): Promise<number> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    try {
      const supply = (await this.contentLicenseNFT.methods
        .totalSupply()
        .call()) as string;
      return Number(supply);
    } catch (error) {
      console.error("Failed to get total supply:", error);
      throw error;
    }
  }

  async getActiveListings(): Promise<{
    tokenIds: number[];
    listings: Listing[];
  }> {
    if (!this.licenseMarketplace) {
      throw new Error("LicenseMarketplace contract not initialized");
    }

    try {
      const result = (await this.licenseMarketplace.methods
        .getActiveListings()
        .call()) as any;

      const tokenIds = result.tokenIds.map((id: string) => Number(id));
      const listings = result.listingData.map((listing: any) => ({
        tokenId: Number(listing.tokenId),
        seller: listing.seller,
        price: this.web3.utils.fromWei(listing.price, "ether"),
        active: listing.active,
        createdAt: Number(listing.createdAt),
      }));

      return { tokenIds, listings };
    } catch (error) {
      console.error("Failed to get active listings:", error);
      throw error;
    }
  }

  async getListing(tokenId: number): Promise<Listing> {
    if (!this.licenseMarketplace) {
      throw new Error("LicenseMarketplace contract not initialized");
    }

    try {
      const listing = (await this.licenseMarketplace.methods
        .getListing(tokenId)
        .call()) as any;

      return {
        tokenId: Number(listing.tokenId),
        seller: listing.seller,
        price: this.web3.utils.fromWei(listing.price, "ether"),
        active: listing.active,
        createdAt: Number(listing.createdAt),
      };
    } catch (error) {
      console.error("Failed to get listing:", error);
      throw error;
    }
  }

  // Helper method to parse token ID from transaction receipt
  private parseTokenIdFromReceipt(receipt: any): number {
    try {
      // Look for Transfer event which contains the token ID
      const transferEvent = receipt.logs.find(
        (log: any) =>
          log.topics[0] ===
          this.web3.utils.keccak256("Transfer(address,address,uint256)")
      );

      if (transferEvent) {
        // Token ID is the third topic (index 2)
        return parseInt(transferEvent.topics[3], 16);
      }

      // Fallback: look for ContentMinted event
      const contentMintedEvent = receipt.logs.find(
        (log: any) =>
          log.topics[0] ===
          this.web3.utils.keccak256(
            "ContentMinted(uint256,address,string,string,string)"
          )
      );

      if (contentMintedEvent) {
        return parseInt(contentMintedEvent.topics[1], 16);
      }

      throw new Error("Token ID not found in transaction receipt");
    } catch (error) {
      console.error("Failed to parse token ID from receipt:", error);
      return 0; // Return 0 as fallback
    }
  }

  // Gas estimation methods for UI
  async estimateMintGas(
    ipfsHash: string,
    contentType: string,
    title: string,
    description: string,
    licenseTerms: LicenseTerms
  ): Promise<GasEstimate> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    const method = this.contentLicenseNFT.methods.mintContent(
      ipfsHash,
      contentType,
      title,
      description,
      {
        price: this.web3.utils.toWei(licenseTerms.price, "ether"),
        royaltyPercent: licenseTerms.royaltyPercent,
        duration: licenseTerms.duration,
        licenseType: licenseTerms.licenseType,
        transferable: licenseTerms.transferable,
      }
    );

    return this.estimateGas(method);
  }

  async estimatePurchaseGas(
    tokenId: number,
    price: string
  ): Promise<GasEstimate> {
    if (!this.contentLicenseNFT) {
      throw new Error("ContentLicenseNFT contract not initialized");
    }

    const method = this.contentLicenseNFT.methods.purchaseLicense(tokenId);
    const value = this.web3.utils.toWei(price, "ether");

    return this.estimateGas(method, value);
  }
}
