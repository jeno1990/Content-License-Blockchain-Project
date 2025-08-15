# Design Document

## Overview

The blockchain content licensing platform is designed as a decentralized application (dApp) that enables content creators to mint NFTs for their digital content and set licensing terms, while allowing licensees to purchase and use content with automated royalty payments. The system eliminates traditional backend dependencies by leveraging blockchain technology, smart contracts, and decentralized storage.

### Key Design Principles

- **Decentralization**: No central server dependencies, all critical data stored on-chain or IPFS
- **Transparency**: All transactions and ownership records are publicly verifiable on the blockchain
- **Automation**: Smart contracts handle licensing logic and royalty distribution without manual intervention
- **Cost-Effective**: Uses testnets and local blockchain for zero-cost development and testing
- **User-Friendly**: Simple React interface that abstracts blockchain complexity

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend (React dApp)"
        UI[User Interface]
        WEB3[Web3.js/Ethers.js]
        IPFS_CLIENT[IPFS Client]
        METAMASK[MetaMask Integration]
    end

    subgraph "Blockchain Layer"
        HARDHAT[Hardhat Local Network]
        TESTNET[Ethereum Testnets]
        CONTRACTS[Smart Contracts]
    end

    subgraph "Storage Layer"
        IPFS[IPFS Network]
        PINATA[Pinata Service]
    end

    UI --> WEB3
    UI --> IPFS_CLIENT
    UI --> METAMASK
    WEB3 --> CONTRACTS
    CONTRACTS --> HARDHAT
    CONTRACTS --> TESTNET
    IPFS_CLIENT --> IPFS
    IPFS_CLIENT --> PINATA
```

### Technology Stack

**Frontend:**

- React 18+ with functional components and hooks
- Web3.js for blockchain interaction
- IPFS HTTP Client for decentralized storage
- Tailwind CSS for styling and responsive design
- React Router for navigation

**Blockchain:**

- Solidity for smart contract development
- Hardhat for local development and testing
- OpenZeppelin contracts for security standards
- Ethereum testnets (Sepolia, Goerli) for deployment

**Storage:**

- IPFS for decentralized content storage
- Pinata service for reliable IPFS pinning
- MetaMask for wallet management

## Components and Interfaces

### Smart Contracts

#### ContentLicenseNFT Contract

```solidity
// Core NFT contract for content licensing
contract ContentLicenseNFT is ERC721, ERC2981 {
    struct LicenseTerms {
        uint256 price;           // License price in wei
        uint256 royaltyPercent;  // Royalty percentage (basis points)
        uint256 duration;        // License duration in seconds
        string licenseType;      // "single-use", "unlimited", "time-based"
        bool transferable;       // Can license be transferred
    }

    struct ContentMetadata {
        string ipfsHash;         // IPFS hash of content
        string contentType;      // "image", "video", "audio", "document"
        string title;
        string description;
        address creator;
        uint256 createdAt;
    }

    mapping(uint256 => LicenseTerms) public licenseTerms;
    mapping(uint256 => ContentMetadata) public contentMetadata;
    mapping(uint256 => mapping(address => uint256)) public licensePurchases;

    function mintContent(
        string memory ipfsHash,
        string memory contentType,
        string memory title,
        string memory description,
        LicenseTerms memory terms
    ) external returns (uint256);

    function purchaseLicense(uint256 tokenId) external payable;
    function hasValidLicense(uint256 tokenId, address user) external view returns (bool);
    function withdrawRoyalties() external;
}
```

#### LicenseMarketplace Contract

```solidity
// Marketplace for license trading and royalty distribution
contract LicenseMarketplace {
    struct Listing {
        uint256 tokenId;
        address seller;
        uint256 price;
        bool active;
    }

    mapping(uint256 => Listing) public listings;
    mapping(address => uint256) public pendingWithdrawals;

    function createListing(uint256 tokenId, uint256 price) external;
    function purchaseLicense(uint256 tokenId) external payable;
    function cancelListing(uint256 tokenId) external;
    function distributeRoyalties(uint256 tokenId, uint256 salePrice) internal;
}
```

### React Components

#### Core Components Structure

```
src/
├── components/
│   ├── common/
│   │   ├── Header.jsx
│   │   ├── WalletConnection.jsx
│   │   ├── LoadingSpinner.jsx
│   │   └── ErrorMessage.jsx
│   ├── content/
│   │   ├── ContentUpload.jsx
│   │   ├── ContentCard.jsx
│   │   ├── ContentGallery.jsx
│   │   └── ContentDetails.jsx
│   ├── licensing/
│   │   ├── LicenseForm.jsx
│   │   ├── LicenseTerms.jsx
│   │   └── PurchaseLicense.jsx
│   └── dashboard/
│       ├── CreatorDashboard.jsx
│       ├── LicenseeDashboard.jsx
│       └── RoyaltyTracker.jsx
├── hooks/
│   ├── useWeb3.js
│   ├── useIPFS.js
│   ├── useContract.js
│   └── useWallet.js
├── services/
│   ├── web3Service.js
│   ├── ipfsService.js
│   └── contractService.js
├── utils/
│   ├── constants.js
│   ├── helpers.js
│   └── validation.js
└── contracts/
    ├── ContentLicenseNFT.json
    └── LicenseMarketplace.json
```

#### Key Component Interfaces

**WalletConnection Component:**

```javascript
const WalletConnection = () => {
  const { account, connect, disconnect, isConnected } = useWallet();

  return (
    <div className="wallet-connection">
      {isConnected ? (
        <div>
          <span>Connected: {account}</span>
          <button onClick={disconnect}>Disconnect</button>
        </div>
      ) : (
        <button onClick={connect}>Connect MetaMask</button>
      )}
    </div>
  );
};
```

**ContentUpload Component:**

```javascript
const ContentUpload = () => {
  const { uploadToIPFS } = useIPFS();
  const { mintNFT } = useContract();

  const handleUpload = async (file, licenseTerms) => {
    const ipfsHash = await uploadToIPFS(file);
    const tokenId = await mintNFT(ipfsHash, licenseTerms);
    return tokenId;
  };

  return (
    <form onSubmit={handleSubmit}>
      <input type="file" onChange={handleFileChange} />
      <LicenseForm onSubmit={handleLicenseSubmit} />
      <button type="submit">Mint NFT</button>
    </form>
  );
};
```

### Custom Hooks

#### useWeb3 Hook

```javascript
const useWeb3 = () => {
  const [web3, setWeb3] = useState(null);
  const [account, setAccount] = useState(null);
  const [networkId, setNetworkId] = useState(null);

  const connectWallet = async () => {
    if (window.ethereum) {
      const web3Instance = new Web3(window.ethereum);
      await window.ethereum.request({ method: "eth_requestAccounts" });
      const accounts = await web3Instance.eth.getAccounts();
      const network = await web3Instance.eth.net.getId();

      setWeb3(web3Instance);
      setAccount(accounts[0]);
      setNetworkId(network);
    }
  };

  return { web3, account, networkId, connectWallet };
};
```

#### useIPFS Hook

```javascript
const useIPFS = () => {
  const uploadToIPFS = async (file) => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(
      "https://api.pinata.cloud/pinning/pinFileToIPFS",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.REACT_APP_PINATA_JWT}`,
        },
        body: formData,
      }
    );

    const result = await response.json();
    return result.IpfsHash;
  };

  const getFromIPFS = async (hash) => {
    return `https://gateway.pinata.cloud/ipfs/${hash}`;
  };

  return { uploadToIPFS, getFromIPFS };
};
```

## Data Models

### On-Chain Data Models

**NFT Metadata (stored on-chain):**

```javascript
{
  tokenId: uint256,
  creator: address,
  ipfsHash: string,
  contentType: string,
  title: string,
  description: string,
  createdAt: uint256,
  licenseTerms: {
    price: uint256,
    royaltyPercent: uint256,
    duration: uint256,
    licenseType: string,
    transferable: boolean
  }
}
```

**License Purchase Record:**

```javascript
{
  tokenId: uint256,
  licensee: address,
  purchaseDate: uint256,
  expiryDate: uint256,
  pricePaid: uint256
}
```

### Off-Chain Data Models (IPFS)

**Content File Structure:**

```javascript
{
  file: Buffer,           // Actual content file
  metadata: {
    filename: string,
    fileSize: number,
    mimeType: string,
    uploadDate: string,
    checksum: string
  }
}
```

**Extended Metadata (IPFS JSON):**

```javascript
{
  name: string,
  description: string,
  image: string,          // IPFS hash of preview/thumbnail
  attributes: [
    {
      trait_type: "Content Type",
      value: string
    },
    {
      trait_type: "License Type",
      value: string
    }
  ],
  external_url: string,   // Link to platform page
  animation_url: string   // IPFS hash of main content
}
```

## Error Handling

### Smart Contract Error Handling

**Custom Errors:**

```solidity
error InsufficientPayment(uint256 required, uint256 provided);
error UnauthorizedAccess(address caller, address required);
error InvalidLicenseTerms(string reason);
error ContentNotFound(uint256 tokenId);
error LicenseExpired(uint256 tokenId, address user);
```

**Error Recovery Patterns:**

- Implement circuit breaker pattern for external calls
- Use try-catch blocks for IPFS operations
- Provide fallback mechanisms for network failures
- Implement retry logic with exponential backoff

### Frontend Error Handling

**Error Categories:**

1. **Wallet Errors**: Connection failures, network mismatches, insufficient funds
2. **Transaction Errors**: Gas estimation failures, transaction reverts, timeout
3. **IPFS Errors**: Upload failures, retrieval timeouts, network issues
4. **Validation Errors**: Invalid file types, missing required fields

**Error Handling Strategy:**

```javascript
const ErrorBoundary = ({ children }) => {
  const [hasError, setHasError] = useState(false);
  const [error, setError] = useState(null);

  const handleError = (error, errorInfo) => {
    console.error("Application error:", error, errorInfo);
    setHasError(true);
    setError(error);

    // Log to monitoring service
    logErrorToService(error, errorInfo);
  };

  if (hasError) {
    return <ErrorFallback error={error} />;
  }

  return children;
};
```

## Testing Strategy

### Smart Contract Testing

**Unit Tests (Hardhat + Mocha):**

```javascript
describe("ContentLicenseNFT", function () {
  it("Should mint NFT with correct metadata", async function () {
    const { contract, owner } = await loadFixture(deployContractFixture);

    const licenseTerms = {
      price: ethers.utils.parseEther("0.1"),
      royaltyPercent: 1000, // 10%
      duration: 86400 * 30, // 30 days
      licenseType: "single-use",
      transferable: false,
    };

    await expect(
      contract.mintContent(
        "QmTestHash",
        "image",
        "Test Image",
        "Test Description",
        licenseTerms
      )
    ).to.emit(contract, "Transfer");
  });

  it("Should handle license purchases correctly", async function () {
    // Test license purchase flow
  });

  it("Should distribute royalties properly", async function () {
    // Test royalty distribution
  });
});
```

**Integration Tests:**

- Test complete user workflows (mint → list → purchase)
- Test cross-contract interactions
- Test edge cases and error conditions

### Frontend Testing

**Component Tests (Jest + React Testing Library):**

```javascript
describe("ContentUpload", () => {
  it("should upload file and mint NFT", async () => {
    render(<ContentUpload />);

    const fileInput = screen.getByLabelText(/upload file/i);
    const file = new File(["test"], "test.jpg", { type: "image/jpeg" });

    fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(screen.getByText(/mint nft/i));

    await waitFor(() => {
      expect(screen.getByText(/nft minted successfully/i)).toBeInTheDocument();
    });
  });
});
```

**E2E Tests (Cypress):**

- Test complete user journeys
- Test MetaMask integration
- Test error scenarios

### Testing Environment Setup

**Local Testing:**

- Hardhat local network with pre-funded accounts
- Mock IPFS service for faster testing
- Automated test data generation

**Testnet Testing:**

- Deploy to Sepolia testnet for integration testing
- Use testnet faucets for ETH
- Test with real MetaMask transactions

## Security Considerations

### Smart Contract Security

**Access Control:**

- Use OpenZeppelin's AccessControl for role management
- Implement proper ownership checks
- Validate all external inputs

**Reentrancy Protection:**

- Use ReentrancyGuard for state-changing functions
- Follow checks-effects-interactions pattern
- Implement proper mutex locks

**Integer Overflow/Underflow:**

- Use SafeMath library (Solidity 0.8+ has built-in protection)
- Validate all arithmetic operations
- Set reasonable bounds for numeric inputs

### Frontend Security

**Input Validation:**

- Sanitize all user inputs
- Validate file types and sizes
- Implement client-side and contract-side validation

**Wallet Security:**

- Never store private keys
- Validate transaction parameters before signing
- Implement proper error handling for failed transactions

**IPFS Security:**

- Validate IPFS hashes
- Implement content verification
- Use pinning services for reliability

## Performance Optimization

### Gas Optimization

**Smart Contract Optimization:**

- Use packed structs to reduce storage costs
- Implement batch operations where possible
- Optimize loops and conditional statements
- Use events for off-chain data indexing

### Frontend Optimization

**React Performance:**

- Implement React.memo for expensive components
- Use useMemo and useCallback for expensive computations
- Implement virtual scrolling for large lists
- Lazy load components and routes

**Web3 Performance:**

- Cache contract instances
- Batch multiple contract calls
- Implement proper loading states
- Use local storage for temporary data

**IPFS Performance:**

- Implement progressive loading for large files
- Use CDN for frequently accessed content
- Implement caching strategies
- Optimize file compression

## Deployment Strategy

### Development Environment

1. **Local Setup:**

   - Install Node.js, npm/yarn
   - Set up Hardhat project
   - Configure local IPFS node or Pinata
   - Install MetaMask extension

2. **Smart Contract Deployment:**

   ```bash
   npx hardhat compile
   npx hardhat test
   npx hardhat node
   npx hardhat run scripts/deploy.js --network localhost
   ```

3. **Frontend Setup:**
   ```bash
   npm create react-app blockchain-content-licensing
   npm install web3 @openzeppelin/contracts ipfs-http-client
   npm install -D tailwindcss postcss autoprefixer
   npx tailwindcss init -p
   npm start
   ```

### Testnet Deployment

1. **Configure Networks:**

   ```javascript
   // hardhat.config.js
   networks: {
     sepolia: {
       url: process.env.SEPOLIA_URL,
       accounts: [process.env.PRIVATE_KEY]
     }
   }
   ```

2. **Deploy to Testnet:**

   ```bash
   npx hardhat run scripts/deploy.js --network sepolia
   ```

3. **Frontend Configuration:**
   - Update contract addresses
   - Configure network detection
   - Set up environment variables

### Production Considerations

- Implement proper monitoring and logging
- Set up automated testing pipelines
- Configure proper backup strategies
- Implement gradual rollout procedures
