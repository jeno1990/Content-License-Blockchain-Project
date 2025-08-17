import {
  NFTMintingService,
  createNFTMintingService,
} from "../nftMintingService";
import { ContractService, LicenseTerms } from "../contractService";
import { validateFile, getContentType } from "../../utils/helpers";

// Mock the utilities
jest.mock("../../utils/helpers");

const mockValidateFile = validateFile as jest.MockedFunction<
  typeof validateFile
>;
const mockGetContentType = getContentType as jest.MockedFunction<
  typeof getContentType
>;

describe("NFTMintingService", () => {
  let mockContractService: jest.Mocked<ContractService>;
  let mockIPFSUpload: jest.MockedFunction<any>;
  let service: NFTMintingService;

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

    mockContractService = {
      mintContent: jest.fn(),
      estimateMintGas: jest.fn(),
    } as any;

    mockIPFSUpload = jest.fn();

    service = new NFTMintingService(mockContractService, mockIPFSUpload);

    // Setup default mocks
    mockValidateFile.mockReturnValue({ isValid: true });
    mockGetContentType.mockReturnValue("image");
  });

  describe("mintNFT", () => {
    it("should successfully mint NFT with all stages", async () => {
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

      mockIPFSUpload.mockResolvedValue(mockUploadResult);
      mockContractService.mintContent.mockResolvedValue(mockMintResult);

      const progressCallback = {
        onValidating: jest.fn(),
        onUploading: jest.fn(),
        onMinting: jest.fn(),
        onConfirming: jest.fn(),
        onCompleted: jest.fn(),
        onError: jest.fn(),
      };

      const result = await service.mintNFT(
        {
          file: mockFile,
          title: "Test NFT",
          description: "Test Description",
          licenseTerms: mockLicenseTerms,
        },
        progressCallback
      );

      // Verify result
      expect(result).toEqual({
        tokenId: 1,
        transactionHash: "0x123456789",
        ipfsHash: "QmTestHash123",
        transactionResult: mockMintResult.result,
      });

      // Verify progress callbacks were called
      expect(progressCallback.onValidating).toHaveBeenCalled();
      expect(progressCallback.onMinting).toHaveBeenCalled();
      expect(progressCallback.onConfirming).toHaveBeenCalledWith("0x123456789");
      expect(progressCallback.onCompleted).toHaveBeenCalledWith(result);
      expect(progressCallback.onError).not.toHaveBeenCalled();

      // Verify contract service was called correctly
      expect(mockContractService.mintContent).toHaveBeenCalledWith(
        "QmTestHash123",
        "image",
        "Test NFT",
        "Test Description",
        mockLicenseTerms
      );
    });

    it("should handle file validation errors", async () => {
      mockValidateFile.mockReturnValue({
        isValid: false,
        error: "File too large",
      });

      const progressCallback = {
        onError: jest.fn(),
      };

      await expect(
        service.mintNFT(
          {
            file: mockFile,
            title: "Test NFT",
            description: "Test Description",
            licenseTerms: mockLicenseTerms,
          },
          progressCallback
        )
      ).rejects.toThrow("File too large");

      expect(progressCallback.onError).toHaveBeenCalled();
    });

    it("should handle missing title", async () => {
      const progressCallback = {
        onError: jest.fn(),
      };

      await expect(
        service.mintNFT(
          {
            file: mockFile,
            title: "",
            description: "Test Description",
            licenseTerms: mockLicenseTerms,
          },
          progressCallback
        )
      ).rejects.toThrow("Title is required");

      expect(progressCallback.onError).toHaveBeenCalled();
    });

    it("should handle missing description", async () => {
      const progressCallback = {
        onError: jest.fn(),
      };

      await expect(
        service.mintNFT(
          {
            file: mockFile,
            title: "Test NFT",
            description: "",
            licenseTerms: mockLicenseTerms,
          },
          progressCallback
        )
      ).rejects.toThrow("Description is required");

      expect(progressCallback.onError).toHaveBeenCalled();
    });

    it("should handle invalid price", async () => {
      const progressCallback = {
        onError: jest.fn(),
      };

      await expect(
        service.mintNFT(
          {
            file: mockFile,
            title: "Test NFT",
            description: "Test Description",
            licenseTerms: { ...mockLicenseTerms, price: "0" },
          },
          progressCallback
        )
      ).rejects.toThrow("Valid price is required");

      expect(progressCallback.onError).toHaveBeenCalled();
    });

    it("should handle invalid royalty percentage", async () => {
      const progressCallback = {
        onError: jest.fn(),
      };

      await expect(
        service.mintNFT(
          {
            file: mockFile,
            title: "Test NFT",
            description: "Test Description",
            licenseTerms: { ...mockLicenseTerms, royaltyPercent: 6000 }, // 60%
          },
          progressCallback
        )
      ).rejects.toThrow("Royalty percentage must be between 0% and 50%");

      expect(progressCallback.onError).toHaveBeenCalled();
    });

    it("should handle IPFS upload errors", async () => {
      const uploadError = new Error("IPFS upload failed");
      mockIPFSUpload.mockRejectedValue(uploadError);

      const progressCallback = {
        onValidating: jest.fn(),
        onError: jest.fn(),
      };

      await expect(
        service.mintNFT(
          {
            file: mockFile,
            title: "Test NFT",
            description: "Test Description",
            licenseTerms: mockLicenseTerms,
          },
          progressCallback
        )
      ).rejects.toThrow("IPFS upload failed");

      expect(progressCallback.onValidating).toHaveBeenCalled();
      expect(progressCallback.onError).toHaveBeenCalledWith(uploadError);
    });

    it("should handle contract minting errors", async () => {
      const mockUploadResult = {
        hash: "QmTestHash123",
        size: 1024,
        url: "https://ipfs.io/ipfs/QmTestHash123",
      };

      const mintError = new Error("Contract minting failed");
      mockIPFSUpload.mockResolvedValue(mockUploadResult);
      mockContractService.mintContent.mockRejectedValue(mintError);

      const progressCallback = {
        onValidating: jest.fn(),
        onMinting: jest.fn(),
        onError: jest.fn(),
      };

      await expect(
        service.mintNFT(
          {
            file: mockFile,
            title: "Test NFT",
            description: "Test Description",
            licenseTerms: mockLicenseTerms,
          },
          progressCallback
        )
      ).rejects.toThrow("Contract minting failed");

      expect(progressCallback.onValidating).toHaveBeenCalled();
      expect(progressCallback.onMinting).toHaveBeenCalled();
      expect(progressCallback.onError).toHaveBeenCalledWith(mintError);
    });

    it("should call upload progress callback", async () => {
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

      mockIPFSUpload.mockImplementation((file: any, onProgress: any) => {
        // Simulate progress updates
        onProgress?.({ percentage: 25 });
        onProgress?.({ percentage: 50 });
        onProgress?.({ percentage: 100 });
        return Promise.resolve(mockUploadResult);
      });

      mockContractService.mintContent.mockResolvedValue(mockMintResult);

      const progressCallback = {
        onUploading: jest.fn(),
      };

      await service.mintNFT(
        {
          file: mockFile,
          title: "Test NFT",
          description: "Test Description",
          licenseTerms: mockLicenseTerms,
        },
        progressCallback
      );

      expect(progressCallback.onUploading).toHaveBeenCalledWith(25);
      expect(progressCallback.onUploading).toHaveBeenCalledWith(50);
      expect(progressCallback.onUploading).toHaveBeenCalledWith(100);
    });
  });

  describe("estimateMintingCosts", () => {
    it("should estimate minting costs", async () => {
      const mockGasEstimate = {
        gasLimit: 200000,
        gasPrice: "20000000000",
        estimatedCost: "0.004",
      };

      mockContractService.estimateMintGas.mockResolvedValue(mockGasEstimate);

      const result = await service.estimateMintingCosts(
        "QmTestHash123",
        "image",
        "Test NFT",
        "Test Description",
        mockLicenseTerms
      );

      expect(result).toEqual(mockGasEstimate);
      expect(mockContractService.estimateMintGas).toHaveBeenCalledWith(
        "QmTestHash123",
        "image",
        "Test NFT",
        "Test Description",
        mockLicenseTerms
      );
    });
  });

  describe("createNFTMintingService", () => {
    it("should create service instance", () => {
      const service = createNFTMintingService(
        mockContractService,
        mockIPFSUpload
      );
      expect(service).toBeInstanceOf(NFTMintingService);
    });
  });
});
