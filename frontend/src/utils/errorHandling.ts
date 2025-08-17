// Error types for better error handling
export enum ErrorType {
  WALLET_NOT_CONNECTED = "WALLET_NOT_CONNECTED",
  NETWORK_ERROR = "NETWORK_ERROR",
  INSUFFICIENT_FUNDS = "INSUFFICIENT_FUNDS",
  USER_REJECTED = "USER_REJECTED",
  CONTRACT_ERROR = "CONTRACT_ERROR",
  GAS_ERROR = "GAS_ERROR",
  TRANSACTION_FAILED = "TRANSACTION_FAILED",
  VALIDATION_ERROR = "VALIDATION_ERROR",
  IPFS_ERROR = "IPFS_ERROR",
  UNKNOWN_ERROR = "UNKNOWN_ERROR",
}

export interface ParsedError {
  type: ErrorType;
  message: string;
  originalError?: any;
  userMessage: string;
  actionable: boolean;
  suggestedAction?: string;
}

// Common error patterns and their mappings
const ERROR_PATTERNS = [
  {
    pattern: /user rejected/i,
    type: ErrorType.USER_REJECTED,
    userMessage: "Transaction was rejected by user",
    actionable: true,
    suggestedAction:
      "Please approve the transaction in your wallet to continue",
  },
  {
    pattern: /insufficient funds/i,
    type: ErrorType.INSUFFICIENT_FUNDS,
    userMessage: "Insufficient funds for transaction",
    actionable: true,
    suggestedAction:
      "Please ensure you have enough ETH to cover the transaction cost and gas fees",
  },
  {
    pattern: /gas/i,
    type: ErrorType.GAS_ERROR,
    userMessage: "Gas estimation failed",
    actionable: true,
    suggestedAction: "Try increasing the gas limit or check network congestion",
  },
  {
    pattern: /network/i,
    type: ErrorType.NETWORK_ERROR,
    userMessage: "Network connection error",
    actionable: true,
    suggestedAction: "Please check your internet connection and try again",
  },
  {
    pattern: /revert/i,
    type: ErrorType.CONTRACT_ERROR,
    userMessage: "Smart contract execution failed",
    actionable: true,
    suggestedAction: "Please check the transaction parameters and try again",
  },
  {
    pattern: /wallet.*not.*connected/i,
    type: ErrorType.WALLET_NOT_CONNECTED,
    userMessage: "Wallet not connected",
    actionable: true,
    suggestedAction: "Please connect your wallet to continue",
  },
];

// Contract-specific error mappings
const CONTRACT_ERROR_MAPPINGS: Record<string, ParsedError> = {
  InsufficientPayment: {
    type: ErrorType.CONTRACT_ERROR,
    message: "Insufficient payment for license",
    userMessage: "The payment amount is insufficient for this license",
    actionable: true,
    suggestedAction:
      "Please check the license price and ensure you're sending the correct amount",
  },
  UnauthorizedAccess: {
    type: ErrorType.CONTRACT_ERROR,
    message: "Unauthorized access",
    userMessage: "You don't have permission to perform this action",
    actionable: true,
    suggestedAction:
      "Please ensure you're the owner of the content or have the necessary permissions",
  },
  InvalidLicenseTerms: {
    type: ErrorType.VALIDATION_ERROR,
    message: "Invalid license terms",
    userMessage: "The license terms provided are invalid",
    actionable: true,
    suggestedAction:
      "Please check your license terms and ensure all fields are valid",
  },
  ContentNotFound: {
    type: ErrorType.CONTRACT_ERROR,
    message: "Content not found",
    userMessage: "The requested content could not be found",
    actionable: false,
    suggestedAction: "Please verify the content ID and try again",
  },
  LicenseExpired: {
    type: ErrorType.CONTRACT_ERROR,
    message: "License has expired",
    userMessage: "Your license for this content has expired",
    actionable: true,
    suggestedAction: "Please purchase a new license to access this content",
  },
  LicenseAlreadyOwned: {
    type: ErrorType.CONTRACT_ERROR,
    message: "License already owned",
    userMessage: "You already own a valid license for this content",
    actionable: false,
  },
  NoValidLicense: {
    type: ErrorType.CONTRACT_ERROR,
    message: "No valid license",
    userMessage: "You don't have a valid license for this content",
    actionable: true,
    suggestedAction: "Please purchase a license to access this content",
  },
  ListingNotActive: {
    type: ErrorType.CONTRACT_ERROR,
    message: "Listing not active",
    userMessage: "This listing is no longer active",
    actionable: false,
  },
  SelfPurchaseNotAllowed: {
    type: ErrorType.CONTRACT_ERROR,
    message: "Cannot purchase your own listing",
    userMessage: "You cannot purchase your own listing",
    actionable: false,
  },
};

/**
 * Parse and categorize errors for better user experience
 */
export function parseError(error: any): ParsedError {
  const errorMessage = error?.message || error?.toString() || "Unknown error";

  // Check for contract-specific errors first
  for (const [contractError, mapping] of Object.entries(
    CONTRACT_ERROR_MAPPINGS
  )) {
    if (errorMessage.includes(contractError)) {
      return {
        ...mapping,
        originalError: error,
      };
    }
  }

  // Check for common error patterns
  for (const pattern of ERROR_PATTERNS) {
    if (pattern.pattern.test(errorMessage)) {
      return {
        type: pattern.type,
        message: errorMessage,
        userMessage: pattern.userMessage,
        actionable: pattern.actionable,
        suggestedAction: pattern.suggestedAction,
        originalError: error,
      };
    }
  }

  // Default unknown error
  return {
    type: ErrorType.UNKNOWN_ERROR,
    message: errorMessage,
    userMessage: "An unexpected error occurred",
    actionable: true,
    suggestedAction:
      "Please try again or contact support if the problem persists",
    originalError: error,
  };
}

/**
 * Format error for display to users
 */
export function formatErrorForUser(error: any): string {
  const parsed = parseError(error);

  let message = parsed.userMessage;

  if (parsed.suggestedAction) {
    message += `\n\nSuggestion: ${parsed.suggestedAction}`;
  }

  return message;
}

/**
 * Check if error is recoverable/actionable by user
 */
export function isRecoverableError(error: any): boolean {
  const parsed = parseError(error);
  return parsed.actionable;
}

/**
 * Get error severity level
 */
export function getErrorSeverity(error: any): "low" | "medium" | "high" {
  const parsed = parseError(error);

  switch (parsed.type) {
    case ErrorType.USER_REJECTED:
      return "low";
    case ErrorType.VALIDATION_ERROR:
    case ErrorType.INSUFFICIENT_FUNDS:
      return "medium";
    case ErrorType.CONTRACT_ERROR:
    case ErrorType.NETWORK_ERROR:
    case ErrorType.UNKNOWN_ERROR:
      return "high";
    default:
      return "medium";
  }
}

/**
 * Log error with appropriate level
 */
export function logError(error: any, context?: string): void {
  const parsed = parseError(error);
  const severity = getErrorSeverity(error);

  const logMessage = `[${severity.toUpperCase()}] ${
    context ? `${context}: ` : ""
  }${parsed.message}`;

  switch (severity) {
    case "low":
      console.info(logMessage, parsed.originalError);
      break;
    case "medium":
      console.warn(logMessage, parsed.originalError);
      break;
    case "high":
      console.error(logMessage, parsed.originalError);
      break;
  }
}

/**
 * Create user-friendly error notification
 */
export interface ErrorNotification {
  title: string;
  message: string;
  type: "error" | "warning" | "info";
  actionable: boolean;
  action?: {
    label: string;
    handler: () => void;
  };
}

export function createErrorNotification(
  error: any,
  context?: string,
  retryHandler?: () => void
): ErrorNotification {
  const parsed = parseError(error);
  const severity = getErrorSeverity(error);

  let title = "Error";
  let type: "error" | "warning" | "info" = "error";

  switch (parsed.type) {
    case ErrorType.USER_REJECTED:
      title = "Transaction Cancelled";
      type = "info";
      break;
    case ErrorType.INSUFFICIENT_FUNDS:
      title = "Insufficient Funds";
      type = "warning";
      break;
    case ErrorType.VALIDATION_ERROR:
      title = "Validation Error";
      type = "warning";
      break;
    case ErrorType.NETWORK_ERROR:
      title = "Network Error";
      type = "error";
      break;
    case ErrorType.CONTRACT_ERROR:
      title = "Transaction Failed";
      type = "error";
      break;
    default:
      title = context || "Error";
      type =
        severity === "low"
          ? "info"
          : severity === "medium"
          ? "warning"
          : "error";
  }

  const notification: ErrorNotification = {
    title,
    message: parsed.userMessage,
    type,
    actionable: parsed.actionable,
  };

  // Add retry action for recoverable errors
  if (
    parsed.actionable &&
    retryHandler &&
    parsed.type !== ErrorType.USER_REJECTED
  ) {
    notification.action = {
      label: "Retry",
      handler: retryHandler,
    };
  }

  return notification;
}

/**
 * Retry logic for failed operations
 */
export class RetryManager {
  private maxRetries: number;
  private retryDelay: number;

  constructor(maxRetries: number = 3, retryDelay: number = 1000) {
    this.maxRetries = maxRetries;
    this.retryDelay = retryDelay;
  }

  async executeWithRetry<T>(
    operation: () => Promise<T>,
    shouldRetry: (error: any) => boolean = (error) => isRecoverableError(error)
  ): Promise<T> {
    let lastError: any;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;

        logError(error, `Attempt ${attempt + 1}/${this.maxRetries + 1}`);

        // Don't retry on last attempt or if error is not recoverable
        if (attempt === this.maxRetries || !shouldRetry(error)) {
          break;
        }

        // Wait before retrying with exponential backoff
        await new Promise((resolve) =>
          setTimeout(resolve, this.retryDelay * Math.pow(2, attempt))
        );
      }
    }

    throw lastError;
  }
}
