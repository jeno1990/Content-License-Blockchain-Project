// License form validation
export interface LicenseFormData {
  price: string;
  royaltyPercent: string;
  duration: string;
  licenseType: string;
  transferable: boolean;
  title: string;
  description: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

export const validateLicenseForm = (
  data: LicenseFormData
): ValidationResult => {
  const errors: Record<string, string> = {};

  // Validate title
  if (!data.title.trim()) {
    errors.title = "Title is required";
  } else if (data.title.length > 100) {
    errors.title = "Title must be less than 100 characters";
  }

  // Validate description
  if (!data.description.trim()) {
    errors.description = "Description is required";
  } else if (data.description.length > 500) {
    errors.description = "Description must be less than 500 characters";
  }

  // Validate price
  const price = parseFloat(data.price);
  if (isNaN(price) || price <= 0) {
    errors.price = "Price must be a positive number";
  } else if (price > 1000) {
    errors.price = "Price cannot exceed 1000 ETH";
  }

  // Validate royalty percentage
  const royalty = parseFloat(data.royaltyPercent);
  if (isNaN(royalty) || royalty < 0 || royalty > 50) {
    errors.royaltyPercent = "Royalty must be between 0 and 50%";
  }

  // Validate duration for time-based licenses
  if (data.licenseType === "time-based") {
    const duration = parseInt(data.duration);
    if (isNaN(duration) || duration <= 0) {
      errors.duration = "Duration must be a positive number";
    } else if (duration > 365) {
      errors.duration = "Duration cannot exceed 365 days";
    }
  }

  // Validate license type
  const validLicenseTypes = ["single-use", "unlimited", "time-based"];
  if (!validLicenseTypes.includes(data.licenseType)) {
    errors.licenseType = "Invalid license type";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

// Wallet address validation
export const isValidAddress = (address: string): boolean => {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
};

// IPFS hash validation (supports both CIDv0 and CIDv1)
export const isValidIPFSHash = (hash: string): boolean => {
  // CIDv0 format (base58, starts with Qm)
  const cidv0Regex = /^Qm[1-9A-HJ-NP-Za-km-z]{44}$/;
  // CIDv1 format (base32, starts with bafy for files)
  const cidv1Regex = /^bafy[a-z2-7]{55}$/;

  return cidv0Regex.test(hash) || cidv1Regex.test(hash);
};
