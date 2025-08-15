import { SUPPORTED_FILE_TYPES, MAX_FILE_SIZE } from "./constants";

// File validation helper
export const validateFile = (
  file: File
): { isValid: boolean; error?: string } => {
  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return {
      isValid: false,
      error: `File size must be less than ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
    };
  }

  // Check file type
  const isValidType = Object.values(SUPPORTED_FILE_TYPES)
    .flat()
    .includes(file.type);

  if (!isValidType) {
    return {
      isValid: false,
      error: "Unsupported file type",
    };
  }

  return { isValid: true };
};

// Get content type from file
export const getContentType = (file: File): string => {
  if (SUPPORTED_FILE_TYPES.image.includes(file.type)) return "image";
  if (SUPPORTED_FILE_TYPES.video.includes(file.type)) return "video";
  if (SUPPORTED_FILE_TYPES.audio.includes(file.type)) return "audio";
  if (SUPPORTED_FILE_TYPES.document.includes(file.type)) return "document";
  return "unknown";
};

// Format address for display
export const formatAddress = (address: string): string => {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

// Format ETH amount
export const formatEther = (wei: string): string => {
  try {
    const eth = parseFloat(wei) / Math.pow(10, 18);
    return eth.toFixed(4);
  } catch {
    return "0.0000";
  }
};

// Convert ETH to Wei
export const toWei = (eth: string): string => {
  try {
    const wei = parseFloat(eth) * Math.pow(10, 18);
    return wei.toString();
  } catch {
    return "0";
  }
};

// Truncate text
export const truncateText = (text: string, maxLength: number): string => {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
};

// Generate random ID
export const generateId = (): string => {
  return Math.random().toString(36).substr(2, 9);
};
