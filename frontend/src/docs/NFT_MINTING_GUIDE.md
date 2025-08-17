# NFT Minting Functionality Guide

This guide explains how to use the NFT minting functionality that combines IPFS upload with smart contract minting.

## Overview

The NFT minting functionality provides a complete solution for:

1. **File Upload**: Upload content files to IPFS for decentralized storage
2. **Validation**: Validate file types, sizes, and minting parameters
3. **Smart Contract Interaction**: Mint NFTs on the blockchain with licensing terms
4. **Progress Tracking**: Real-time progress updates and transaction monitoring
5. **Error Handling**: Comprehensive error handling with user-friendly messages

## Components and Hooks

### 1. `useNFTMinting` Hook

The main hook that provides NFT minting functionality with progress tracking.

```typescript
import { useNFTMinting } from "../hooks/useNFTMinting";

const {
  mintNFT,
  mintingProgress,
  isLoading,
  resetMinting,
  retryMinting,
  mintingService,
} = useNFTMinting();
```

#### Parameters for `mintNFT`:

```typescript
interface MintNFTParams {
  file: File; // Content file to upload
  title: string; // NFT title
  description: string; // NFT description
  licenseTerms: LicenseTerms; // Licensing terms
}
```

#### Progress Tracking:

```typescript
interface MintingProgress {
  stage:
    | "idle"
    | "validating"
    | "uploading"
    | "minting"
    | "confirming"
    | "completed"
    | "failed";
  message: string; // Human-readable status message
  uploadProgress?: number; // Upload progress percentage (0-100)
  transactionHash?: string; // Blockchain transaction hash
  tokenId?: number; // Minted NFT token ID
  error?: string; // Error message if failed
}
```

### 2. `NFTMintingService` Class

Low-level service for NFT minting operations.

```typescript
import {
  NFTMintingService,
  createNFTMintingService,
} from "../services/nftMintingService";

const service = createNFTMintingService(contractService, ipfsUploadFunction);
const result = await service.mintNFT(params, progressCallback);
```

### 3. `mintNFT` Utility Function

Standalone utility function for minting without React hooks.

```typescript
import { mintNFT } from "../utils/mintNFT";

const result = await mintNFT({
  web3,
  account,
  ipfsUploadFunction,
  file,
  title,
  description,
  licenseTerms,
  onProgress: (stage, progress, hash) => {
    console.log(`Stage: ${stage}, Progress: ${progress}%, Hash: ${hash}`);
  },
});
```

### 4. `NFTMintingInterface` Component

Complete UI component for NFT minting with file upload, form validation, and progress display.

```typescript
import { NFTMintingInterface } from "../components/content/NFTMintingInterface";

<NFTMintingInterface
  onMintSuccess={(result) => {
    console.log("NFT minted:", result.tokenId);
  }}
  onMintError={(error) => {
    console.error("Minting failed:", error);
  }}
/>;
```

## Usage Examples

### Basic Usage with Hook

```typescript
import React, { useState } from "react";
import { useNFTMinting } from "../hooks/useNFTMinting";
import { useWallet } from "../hooks/useWallet";

export const MintingExample: React.FC = () => {
  const { isConnected } = useWallet();
  const { mintNFT, mintingProgress, isLoading } = useNFTMinting();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleMint = async () => {
    if (!selectedFile) return;

    try {
      const result = await mintNFT({
        file: selectedFile,
        title: "My NFT",
        description: "A test NFT",
        licenseTerms: {
          price: "0.1",
          royaltyPercent: 1000, // 10%
          duration: 86400 * 30, // 30 days
          licenseType: "single-use",
          transferable: false,
        },
      });

      console.log("Minted NFT with token ID:", result.tokenId);
    } catch (error) {
      console.error("Minting failed:", error);
    }
  };

  if (!isConnected) {
    return <div>Please connect your wallet</div>;
  }

  return (
    <div>
      <input
        type="file"
        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
      />

      <button onClick={handleMint} disabled={isLoading || !selectedFile}>
        {isLoading ? "Minting..." : "Mint NFT"}
      </button>

      {mintingProgress.stage !== "idle" && (
        <div>
          <p>Status: {mintingProgress.message}</p>
          {mintingProgress.uploadProgress && (
            <progress value={mintingProgress.uploadProgress} max={100} />
          )}
        </div>
      )}
    </div>
  );
};
```

### Advanced Usage with Progress Tracking

```typescript
import React, { useState } from "react";
import { useNFTMinting } from "../hooks/useNFTMinting";

export const AdvancedMintingExample: React.FC = () => {
  const { mintNFT, mintingProgress, isLoading, resetMinting } = useNFTMinting();

  const getProgressPercentage = () => {
    switch (mintingProgress.stage) {
      case "idle":
        return 0;
      case "validating":
        return 10;
      case "uploading":
        return 20 + (mintingProgress.uploadProgress || 0) * 0.4;
      case "minting":
        return 70;
      case "confirming":
        return 90;
      case "completed":
        return 100;
      default:
        return 0;
    }
  };

  const getProgressColor = () => {
    switch (mintingProgress.stage) {
      case "failed":
        return "bg-red-500";
      case "completed":
        return "bg-green-500";
      default:
        return "bg-blue-500";
    }
  };

  return (
    <div>
      {/* Progress Bar */}
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all duration-300 ${getProgressColor()}`}
          style={{ width: `${getProgressPercentage()}%` }}
        />
      </div>

      {/* Status Message */}
      <p>{mintingProgress.message}</p>

      {/* Transaction Hash */}
      {mintingProgress.transactionHash && (
        <p>Transaction: {mintingProgress.transactionHash}</p>
      )}

      {/* Success Message */}
      {mintingProgress.stage === "completed" && (
        <div className="bg-green-100 p-4 rounded">
          <h3>NFT Minted Successfully!</h3>
          <p>Token ID: {mintingProgress.tokenId}</p>
        </div>
      )}

      {/* Error Message */}
      {mintingProgress.stage === "failed" && (
        <div className="bg-red-100 p-4 rounded">
          <h3>Minting Failed</h3>
          <p>{mintingProgress.error}</p>
          <button onClick={resetMinting}>Try Again</button>
        </div>
      )}
    </div>
  );
};
```

## License Terms Configuration

```typescript
interface LicenseTerms {
  price: string; // Price in ETH (e.g., "0.1")
  royaltyPercent: number; // Royalty percentage in basis points (1000 = 10%)
  duration: number; // License duration in seconds
  licenseType: string; // "single-use", "unlimited", or "time-based"
  transferable: boolean; // Whether license can be transferred
}

// Example configurations:
const singleUseLicense: LicenseTerms = {
  price: "0.05",
  royaltyPercent: 500, // 5%
  duration: 86400, // 1 day
  licenseType: "single-use",
  transferable: false,
};

const unlimitedLicense: LicenseTerms = {
  price: "1.0",
  royaltyPercent: 1500, // 15%
  duration: 0, // No expiration
  licenseType: "unlimited",
  transferable: true,
};
```

## Error Handling

The minting functionality provides comprehensive error handling:

### Common Errors:

- **File Validation**: Invalid file type, size too large
- **Parameter Validation**: Missing title, description, or invalid price
- **IPFS Upload**: Network issues, service unavailable
- **Blockchain**: Insufficient funds, gas estimation failure, transaction revert
- **Wallet**: Not connected, wrong network, user rejection

### Error Recovery:

```typescript
const { mintNFT, retryMinting, resetMinting } = useNFTMinting();

try {
  await mintNFT(params);
} catch (error) {
  console.error("Minting failed:", error);

  // Option 1: Retry with same parameters
  await retryMinting();

  // Option 2: Reset and start over
  resetMinting();
}
```

## File Support

### Supported File Types:

- **Images**: JPEG, PNG, GIF, WebP, SVG
- **Videos**: MP4, WebM, AVI, MOV
- **Audio**: MP3, WAV, OGG, FLAC
- **Documents**: PDF, DOC, DOCX, TXT

### File Size Limits:

- Maximum file size: 100MB (configurable)
- Recommended size: < 50MB for better performance

### File Validation:

```typescript
import { validateFile } from "../utils/helpers";

const validation = validateFile(file);
if (!validation.isValid) {
  console.error("File validation failed:", validation.error);
}
```

## IPFS Integration

The minting functionality uses IPFS for decentralized content storage:

### Configuration:

```typescript
// Environment variables
REACT_APP_PINATA_JWT = your_pinata_jwt_token;
REACT_APP_PINATA_API_KEY = your_api_key;
REACT_APP_PINATA_SECRET_KEY = your_secret_key;
```

### Fallback Strategy:

1. **Primary**: Pinata service (reliable, production-ready)
2. **Fallback**: Local IPFS node (development)

## Testing

### Unit Tests:

```bash
npm test -- --testPathPattern="useNFTMinting|nftMintingService"
```

### Integration Tests:

```typescript
import { renderHook, act } from "@testing-library/react";
import { useNFTMinting } from "../useNFTMinting";

test("should mint NFT successfully", async () => {
  const { result } = renderHook(() => useNFTMinting());

  await act(async () => {
    const mintResult = await result.current.mintNFT({
      file: mockFile,
      title: "Test NFT",
      description: "Test Description",
      licenseTerms: mockLicenseTerms,
    });

    expect(mintResult.tokenId).toBeDefined();
    expect(mintResult.transactionHash).toBeDefined();
  });
});
```

## Performance Optimization

### Best Practices:

1. **File Compression**: Compress images/videos before upload
2. **Progress Feedback**: Always show upload progress for large files
3. **Error Recovery**: Implement retry logic for network failures
4. **Gas Optimization**: Estimate gas costs before minting
5. **Caching**: Cache IPFS hashes and metadata locally

### Gas Estimation:

```typescript
const { mintingService } = useNFTMinting();

const gasEstimate = await mintingService?.estimateMintingCosts(
  ipfsHash,
  contentType,
  title,
  description,
  licenseTerms
);

console.log(`Estimated gas: ${gasEstimate.gasLimit} units`);
console.log(`Estimated cost: ${gasEstimate.estimatedCost} ETH`);
```

## Security Considerations

### File Security:

- Validate file types on both client and server
- Scan for malicious content
- Limit file sizes to prevent DoS attacks

### Smart Contract Security:

- Validate all parameters before minting
- Use proper access controls
- Implement reentrancy protection

### IPFS Security:

- Verify IPFS hashes after upload
- Use pinning services for reliability
- Implement content verification

## Troubleshooting

### Common Issues:

1. **"Contract service not available"**

   - Ensure wallet is connected
   - Check network configuration
   - Verify contract addresses

2. **"IPFS upload failed"**

   - Check Pinata configuration
   - Verify network connectivity
   - Try smaller file size

3. **"Transaction reverted"**

   - Check gas limits
   - Verify contract parameters
   - Ensure sufficient ETH balance

4. **"File validation failed"**
   - Check file type and size
   - Ensure file is not corrupted
   - Try different file format

### Debug Mode:

```typescript
// Enable debug logging
localStorage.setItem("DEBUG_NFT_MINTING", "true");

// Check minting service status
const { mintingService } = useNFTMinting();
console.log("Minting service available:", !!mintingService);
```

## Migration Guide

### From Direct Contract Calls:

```typescript
// Old way
const result = await mintContent(
  ipfsHash,
  contentType,
  title,
  description,
  licenseTerms
);

// New way
const result = await mintNFT({ file, title, description, licenseTerms });
```

### From Separate IPFS Upload:

```typescript
// Old way
const ipfsResult = await uploadToIPFS(file);
const mintResult = await mintContent(ipfsResult.hash, ...);

// New way
const result = await mintNFT({ file, title, description, licenseTerms });
// IPFS upload is handled automatically
```

This comprehensive NFT minting functionality provides a robust, user-friendly solution for creating NFTs with proper licensing terms, progress tracking, and error handling.
