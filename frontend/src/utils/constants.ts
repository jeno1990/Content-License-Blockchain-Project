// Network Configuration
export const NETWORKS = {
  LOCALHOST: {
    chainId: 1337,
    name: "Localhost",
    rpcUrl: "http://127.0.0.1:8545",
  },
  SEPOLIA: {
    chainId: 11155111,
    name: "Sepolia",
    rpcUrl: "https://sepolia.infura.io/v3/",
  },
  GOERLI: {
    chainId: 5,
    name: "Goerli",
    rpcUrl: "https://goerli.infura.io/v3/",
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

// Contract Addresses (will be updated after deployment)
export const CONTRACT_ADDRESSES = {
  CONTENT_LICENSE_NFT: "",
  LICENSE_MARKETPLACE: "",
};
