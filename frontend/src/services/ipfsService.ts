import { PINATA_CONFIG } from "../utils/constants";
import { isValidIPFSHash } from "../utils/validation";

export interface IPFSMetadata {
  name: string;
  description: string;
  image?: string;
  animation_url?: string;
  attributes: Array<{
    trait_type: string;
    value: string | number;
  }>;
  external_url?: string;
}

export interface ContentMetadata {
  title: string;
  description: string;
  contentType: string;
  fileSize: number;
  mimeType: string;
  uploadDate: string;
  creator?: string;
}

/**
 * IPFS Service for additional utility functions
 */
export class IPFSService {
  /**
   * Create NFT metadata JSON for IPFS storage
   */
  static createNFTMetadata(
    contentHash: string,
    metadata: ContentMetadata,
    previewHash?: string
  ): IPFSMetadata {
    const nftMetadata: IPFSMetadata = {
      name: metadata.title,
      description: metadata.description,
      attributes: [
        {
          trait_type: "Content Type",
          value: metadata.contentType,
        },
        {
          trait_type: "File Size",
          value: metadata.fileSize,
        },
        {
          trait_type: "Upload Date",
          value: metadata.uploadDate,
        },
      ],
    };

    // Add preview image if available
    if (previewHash && isValidIPFSHash(previewHash)) {
      nftMetadata.image = `${PINATA_CONFIG.gateway}${previewHash}`;
    }

    // Add main content URL
    if (isValidIPFSHash(contentHash)) {
      nftMetadata.animation_url = `${PINATA_CONFIG.gateway}${contentHash}`;
    }

    // Add creator if provided
    if (metadata.creator) {
      nftMetadata.attributes.push({
        trait_type: "Creator",
        value: metadata.creator,
      });
    }

    return nftMetadata;
  }

  /**
   * Validate IPFS hash and return formatted URL
   */
  static getIPFSUrl(hash: string, gateway?: string): string {
    if (!hash) {
      throw new Error("IPFS hash is required");
    }

    if (!isValidIPFSHash(hash)) {
      console.warn(`Invalid IPFS hash format: ${hash}`);
    }

    const baseGateway = gateway || PINATA_CONFIG.gateway;
    return `${baseGateway}${hash}`;
  }

  /**
   * Extract IPFS hash from URL
   */
  static extractHashFromUrl(url: string): string | null {
    const ipfsRegex = /\/ipfs\/([a-zA-Z0-9]+)/;
    const match = url.match(ipfsRegex);
    return match ? match[1] : null;
  }

  /**
   * Check if IPFS content is accessible
   */
  static async checkIPFSAvailability(hash: string): Promise<boolean> {
    try {
      const url = this.getIPFSUrl(hash);
      const response = await fetch(url, { method: "HEAD" });
      return response.ok;
    } catch (error) {
      console.error("Failed to check IPFS availability:", error);
      return false;
    }
  }

  /**
   * Get multiple IPFS URLs with different gateways for redundancy
   */
  static getRedundantIPFSUrls(hash: string): string[] {
    const gateways = [
      PINATA_CONFIG.gateway,
      "https://ipfs.io/ipfs/",
      "https://cloudflare-ipfs.com/ipfs/",
      "https://gateway.ipfs.io/ipfs/",
    ];

    return gateways.map((gateway) => `${gateway}${hash}`);
  }

  /**
   * Create a blob URL from IPFS content for local preview
   */
  static async createBlobUrl(hash: string): Promise<string> {
    try {
      const url = this.getIPFSUrl(hash);
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Failed to fetch IPFS content: ${response.statusText}`);
      }

      const blob = await response.blob();
      return URL.createObjectURL(blob);
    } catch (error) {
      console.error("Failed to create blob URL:", error);
      throw error;
    }
  }

  /**
   * Download IPFS content as file
   */
  static async downloadIPFSContent(
    hash: string,
    filename?: string
  ): Promise<void> {
    try {
      const blobUrl = await this.createBlobUrl(hash);

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename || `ipfs-${hash}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Clean up blob URL
      URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Failed to download IPFS content:", error);
      throw error;
    }
  }

  /**
   * Get content type from IPFS URL by making a HEAD request
   */
  static async getContentType(hash: string): Promise<string | null> {
    try {
      const url = this.getIPFSUrl(hash);
      const response = await fetch(url, { method: "HEAD" });

      if (response.ok) {
        return response.headers.get("content-type");
      }

      return null;
    } catch (error) {
      console.error("Failed to get content type:", error);
      return null;
    }
  }

  /**
   * Preload IPFS content for better user experience
   */
  static preloadIPFSContent(hash: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = this.getIPFSUrl(hash);
      const link = document.createElement("link");

      link.rel = "prefetch";
      link.href = url;

      link.onload = () => resolve();
      link.onerror = () => reject(new Error("Failed to preload IPFS content"));

      document.head.appendChild(link);
    });
  }

  /**
   * Batch check multiple IPFS hashes for availability
   */
  static async batchCheckAvailability(
    hashes: string[]
  ): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    const promises = hashes.map(async (hash) => {
      const isAvailable = await this.checkIPFSAvailability(hash);
      results[hash] = isAvailable;
    });

    await Promise.allSettled(promises);
    return results;
  }

  /**
   * Calculate estimated download time based on file size
   */
  static estimateDownloadTime(
    fileSizeBytes: number,
    connectionSpeedMbps = 10
  ): number {
    const fileSizeMb = fileSizeBytes / (1024 * 1024);
    const timeSeconds = (fileSizeMb * 8) / connectionSpeedMbps; // Convert to bits and divide by speed
    return Math.ceil(timeSeconds);
  }

  /**
   * Format file size for display
   */
  static formatFileSize(bytes: number): string {
    const sizes = ["Bytes", "KB", "MB", "GB"];
    if (bytes === 0) return "0 Bytes";

    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const size = bytes / Math.pow(1024, i);

    return `${size.toFixed(2)} ${sizes[i]}`;
  }

  /**
   * Generate thumbnail URL for images stored on IPFS
   */
  static getThumbnailUrl(hash: string, width = 300, height = 300): string {
    // This would work with services that provide image resizing
    // For now, return the original image URL
    return this.getIPFSUrl(hash);
  }
}
