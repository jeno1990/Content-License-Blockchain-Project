// Network Configuration
export const NETWORKS = {
  LOCALHOST: {
    chainId: 1337,
    name: "Localhost",
    rpcUrl: "http://127.0.0.1:8545",
    blockExplorer: "",
    nativeCurrency: {
      name: "Ethereum",
      symbol: "ETH",
      decimals: 18,
    },
  },
  SEPOLIA: {
    chainId: 11155111,
    name: "Sepolia",
    rpcUrl: "https://sepolia.infura.io/v3/",
    blockExplorer: "https://sepolia.etherscan.io",
    nativeCurrency: {
      name: "Ethereum",
      symbol: "ETH",
      decimals: 18,
    },
  },
  GOERLI: {
    chainId: 5,
    name: "Goerli",
    rpcUrl: "https://goerli.infura.io/v3/",
    blockExplorer: "https://goerli.etherscan.io",
    nativeCurrency: {
      name: "Ethereum",
      symbol: "ETH",
      decimals: 18,
    },
  },
};

// Pinata Configuration
export const PINATA_CONFIG = {
  apiKey: process.env.REACT_APP_PINATA_API_KEY,
  apiSecret: process.env.REACT_APP_PINATA_API_SECRET,
  jwt: process.env.REACT_APP_PINATA_JWT,
  gateway: "https://gateway.pinata.cloud/ipfs/",
};

// License Types
export const LICENSE_TYPES = {
  SINGLE_USE: "single-use",
  UNLIMITED: "unlimited",
  TIME_BASED: "time-based",
};

// Content Types
export const CONTENT_TYPES = {
  IMAGE: "image",
  VIDEO: "video",
  AUDIO: "audio",
  DOCUMENT: "document",
};

// Supported File Types
export const SUPPORTED_FILE_TYPES = {
  image: ["image/jpeg", "image/png", "image/gif", "image/webp"],
  video: ["video/mp4", "video/webm", "video/ogg"],
  audio: ["audio/mp3", "audio/wav", "audio/ogg"],
  document: ["application/pdf", "text/plain"],
};

// Maximum file size (10MB)
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Transaction Configuration
export const TRANSACTION_CONFIG = {
  CONFIRMATION_BLOCKS: 1,
  TIMEOUT_MS: 300000, // 5 minutes
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 2000,
  GAS_BUFFER_PERCENT: 20,
};

// Gas Configuration
export const GAS_CONFIG = {
  DEFAULT_GAS_LIMIT: 200000,
  MAX_GAS_LIMIT: 500000,
  DEFAULT_GAS_PRICE_GWEI: "20",
  FAST_GAS_MULTIPLIER: 1.2,
  SLOW_GAS_MULTIPLIER: 0.8,
};

// UI Configuration
export const UI_CONFIG = {
  TOAST_DURATION: 5000,
  LOADING_DELAY: 500,
  DEBOUNCE_DELAY: 300,
  PAGINATION_SIZE: 20,
};

// Error Messages
export const ERROR_MESSAGES = {
  WALLET_NOT_CONNECTED: "Please connect your wallet to continue",
  WRONG_NETWORK: "Please switch to the correct network",
  INSUFFICIENT_FUNDS: "Insufficient funds for this transaction",
  TRANSACTION_FAILED: "Transaction failed. Please try again",
  CONTRACT_ERROR: "Smart contract error occurred",
  IPFS_ERROR: "Failed to upload to IPFS",
  VALIDATION_ERROR: "Please check your input and try again",
};
