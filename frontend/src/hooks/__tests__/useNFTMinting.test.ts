import { renderHook, act } from "@testing-library/react";
import { useNFTMinting } from "../useNFTMinting";
import { useIPFS } from "../useIPFS";
import { useContract } from "../useContract";
import { LicenseTerms } from "../../services/contractService";

// Mock axios to prevent import issues
jest.mock("axios", () => ({
  post: jest.fn(),
  get: jest.fn(),
}));

// Mock the dependencies
jest.mock("../useIPFS");
jest.mock("../useContract");

const mockUseIPFS = useIPFS as jest.MockedFunction<typeof useIPFS>;
const mockUseContract = useContract as jest.MockedFunction<typeof useContract>;

describe("useNFTMinting", () => {
  const mockUploadToIPFS = jest.fn();
  const mockContractService = {
    mintContent: jest.fn(),
    estimateMintGas: jest.fn(),
  };

  const mockFile = new File(["test content"], "test.jpg", {
    type: "image/jpeg",
  });
  const mockLicenseTerms: LicenseTerms = {
    price: "0.1",
    royaltyPercent: 1000,
    duration: 86400,
    licenseType: "single-use",
    transferable: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockUseIPFS.mockReturnValue({
      uploadToIPFS: mockUploadToIPFS,
      isUploading: false,
      uploadProgress: null,
      error: null,
      getFromIPFS: jest.fn(),
      validateIPFSFile: jest.fn().mockReturnValue({ isValid: true }),
      clearError: jest.fn(),
      retryUpload: jest.fn(),
    });

    mockUseContract.mockReturnValue({
      contractService: mockContractService as any,
      transactionState: { status: "idle" },
      mintContent: jest.fn(),
      purchaseLicense: jest.fn(),
      withdrawRoyalties: jest.fn(),
      createListing: jest.fn(),
      purchaseFromMarketplace: jest.fn(),
      cancelListing: jest.fn(),
      withdrawFromMarketplace: jest.fn(),
      getContentMetadata: jest.fn(),
      getLicenseTerms: jest.fn(),
      hasValidLicense: jest.fn(),
      getPendingWithdrawal: jest.fn(),
      getTotalSupply: jest.fn(),
      getActiveListings: jest.fn(),
      getListing: jest.fn(),
      estimateMintGas: jest.fn(),
      estimatePurchaseGas: jest.fn(),
      resetTransaction: jest.fn(),
      isTransactionPending: false,
    });
  });

  it("should initialize with idle state", () => {
    const { result } = renderHook(() => useNFTMinting());

    expect(result.current.mintingProgress.stage).toBe("idle");
    expect(result.current.mintingProgress.message).toBe("Ready to mint NFT");
    expect(result.current.isLoading).toBe(false);
  });

  it("should create minting service when contract service is available", () => {
    const { result } = renderHook(() => useNFTMinting());

    expect(result.current.mintingService).toBeTruthy();
  });

  it("should return null minting service when contract service is not available", () => {
    mockUseContract.mockReturnValue({
      ...mockUseContract(),
      contractService: null,
    });

    const { result } = renderHook(() => useNFTMinting());

    expect(result.current.mintingService).toBeNull();
  });

  it("should successfully mint NFT", async () => {
    const mockUploadResult = {
      hash: "QmTestHash123",
      size: 1024,
      url: "https://ipfs.io/ipfs/QmTestHash123",
    };

    const mockMintResult = {
      result: {
        transactionHash: "0x123456789",
        blockNumber: 12345,
        gasUsed: 200000,
        status: true,
      },
      tokenId: 1,
    };

    mockUploadToIPFS.mockResolvedValue(mockUploadResult);
    mockContractService.mintContent.mockResolvedValue(mockMintResult);

    const { result } = renderHook(() => useNFTMinting());

    let mintResult: any;
    await act(async () => {
      mintResult = await result.current.mintNFT({
        file: mockFile,
        title: "Test NFT",
        description: "Test Description",
        licenseTerms: mockLicenseTerms,
      });
    });

    expect(mintResult).toEqual({
      tokenId: 1,
      transactionHash: "0x123456789",
      ipfsHash: "QmTestHash123",
      transactionResult: mockMintResult.result,
    });

    expect(result.current.mintingProgress.stage).toBe("completed");
    expect(result.current.mintingProgress.tokenId).toBe(1);
  });

  it("should handle minting errors", async () => {
    const mockError = new Error("Minting failed");
    mockUploadToIPFS.mockRejectedValue(mockError);

    const { result } = renderHook(() => useNFTMinting());

    await act(async () => {
      try {
        await result.current.mintNFT({
          file: mockFile,
          title: "Test NFT",
          description: "Test Description",
          licenseTerms: mockLicenseTerms,
        });
      } catch (error) {
        expect(error).toBe(mockError);
      }
    });

    expect(result.current.mintingProgress.stage).toBe("failed");
    expect(result.current.mintingProgress.error).toBe("Minting failed");
  });

  it("should reset minting state", () => {
    const { result } = renderHook(() => useNFTMinting());

    // Set some state first
    act(() => {
      result.current.mintingProgress.stage = "completed";
      result.current.mintingProgress.tokenId = 1;
    });

    act(() => {
      result.current.resetMinting();
    });

    expect(result.current.mintingProgress.stage).toBe("idle");
    expect(result.current.mintingProgress.message).toBe("Ready to mint NFT");
    expect(result.current.mintingProgress.tokenId).toBeUndefined();
  });

  it("should retry minting with last parameters", async () => {
    const mockUploadResult = {
      hash: "QmTestHash123",
      size: 1024,
      url: "https://ipfs.io/ipfs/QmTestHash123",
    };

    const mockMintResult = {
      result: {
        transactionHash: "0x123456789",
        blockNumber: 12345,
        gasUsed: 200000,
        status: true,
      },
      tokenId: 1,
    };

    mockUploadToIPFS.mockResolvedValue(mockUploadResult);
    mockContractService.mintContent.mockResolvedValue(mockMintResult);

    const { result } = renderHook(() => useNFTMinting());

    const mintParams = {
      file: mockFile,
      title: "Test NFT",
      description: "Test Description",
      licenseTerms: mockLicenseTerms,
    };

    // First mint attempt
    await act(async () => {
      await result.current.mintNFT(mintParams);
    });

    // Retry should use the same parameters
    let retryResult: any;
    await act(async () => {
      retryResult = await result.current.retryMinting();
    });

    expect(retryResult).toEqual({
      tokenId: 1,
      transactionHash: "0x123456789",
      ipfsHash: "QmTestHash123",
      transactionResult: mockMintResult.result,
    });
  });

  it("should return null when retrying without previous parameters", async () => {
    const { result } = renderHook(() => useNFTMinting());

    let retryResult: any;
    await act(async () => {
      retryResult = await result.current.retryMinting();
    });

    expect(retryResult).toBeNull();
  });

  it("should update loading state correctly", async () => {
    const mockUploadResult = {
      hash: "QmTestHash123",
      size: 1024,
      url: "https://ipfs.io/ipfs/QmTestHash123",
    };

    const mockMintResult = {
      result: {
        transactionHash: "0x123456789",
        blockNumber: 12345,
        gasUsed: 200000,
        status: true,
      },
      tokenId: 1,
    };

    // Mock delayed responses to test loading states
    mockUploadToIPFS.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve(mockUploadResult), 100)
        )
    );
    mockContractService.mintContent.mockImplementation(
      () =>
        new Promise((resolve) => setTimeout(() => resolve(mockMintResult), 100))
    );

    const { result } = renderHook(() => useNFTMinting());

    expect(result.current.isLoading).toBe(false);

    const mintPromise = act(async () => {
      return result.current.mintNFT({
        file: mockFile,
        title: "Test NFT",
        description: "Test Description",
        licenseTerms: mockLicenseTerms,
      });
    });

    // Should be loading during the process
    expect(result.current.isLoading).toBe(true);

    await mintPromise;

    // Should not be loading after completion
    expect(result.current.isLoading).toBe(false);
  });

  it("should throw error when minting service is not available", async () => {
    mockUseContract.mockReturnValue({
      ...mockUseContract(),
      contractService: null,
    });

    const { result } = renderHook(() => useNFTMinting());

    await act(async () => {
      try {
        await result.current.mintNFT({
          file: mockFile,
          title: "Test NFT",
          description: "Test Description",
          licenseTerms: mockLicenseTerms,
        });
      } catch (error: any) {
        expect(error.message).toBe(
          "Minting service not available. Please connect your wallet."
        );
      }
    });
  });
});
