import Web3 from "web3";
import { ContractService, LicenseTerms } from "../contractService";

// Mock Web3 and contract methods
jest.mock("web3");
jest.mock("../../contracts/ContentLicenseNFT.json", () => ({
  abi: [
    {
      inputs: [],
      name: "mintContent",
      outputs: [{ type: "uint256" }],
      type: "function",
    },
  ],
}));

jest.mock("../../contracts/LicenseMarketplace.json", () => ({
  abi: [
    {
      inputs: [],
      name: "createListing",
      outputs: [],
      type: "function",
    },
  ],
}));

jest.mock("../../contracts/contract-addresses.json", () => ({
  ContentLicenseNFT: "0x1234567890123456789012345678901234567890",
  LicenseMarketplace: "0x0987654321098765432109876543210987654321",
}));

describe("ContractService", () => {
  let mockWeb3: jest.Mocked<Web3>;
  let contractService: ContractService;
  const mockAccount = "0xabcdef1234567890abcdef1234567890abcdef12";

  beforeEach(() => {
    // Create mock Web3 instance
    mockWeb3 = {
      eth: {
        Contract: jest.fn().mockImplementation(() => ({
          methods: {
            mintContent: jest.fn().mockReturnValue({
              estimateGas: jest.fn().mockResolvedValue(200000),
              send: jest.fn().mockResolvedValue({
                transactionHash: "0xhash123",
                blockNumber: 12345,
                gasUsed: 180000,
                status: true,
              }),
            }),
            purchaseLicense: jest.fn().mockReturnValue({
              estimateGas: jest.fn().mockResolvedValue(150000),
              send: jest.fn().mockResolvedValue({
                transactionHash: "0xhash456",
                blockNumber: 12346,
                gasUsed: 140000,
                status: true,
              }),
            }),
            getContentMetadata: jest.fn().mockReturnValue({
              call: jest.fn().mockResolvedValue({
                ipfsHash: "QmTest123",
                contentType: "image",
                title: "Test Image",
                description: "Test Description",
                creator: mockAccount,
                createdAt: "1640995200",
              }),
            }),
          },
        })),
        getGasPrice: jest.fn().mockResolvedValue("20000000000"), // 20 Gwei
        getBalance: jest.fn().mockResolvedValue("1000000000000000000"), // 1 ETH
        getTransactionReceipt: jest.fn().mockResolvedValue({
          transactionHash: "0xhash123",
          blockNumber: 12345,
          gasUsed: 180000,
          status: true,
          logs: [
            {
              topics: [
                "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", // Transfer event
                "0x0000000000000000000000000000000000000000000000000000000000000000",
                `0x000000000000000000000000${mockAccount.slice(2)}`,
                "0x0000000000000000000000000000000000000000000000000000000000000001", // Token ID 1
              ],
            },
          ],
        }),
      },
      utils: {
        toWei: jest.fn().mockImplementation((value, unit) => {
          if (unit === "ether") return (parseFloat(value) * 1e18).toString();
          if (unit === "gwei") return (parseFloat(value) * 1e9).toString();
          return value;
        }),
        fromWei: jest.fn().mockImplementation((value, unit) => {
          if (unit === "ether") return (parseInt(value) / 1e18).toString();
          if (unit === "gwei") return (parseInt(value) / 1e9).toString();
          return value;
        }),
        keccak256: jest.fn().mockReturnValue("0xhash"),
      },
    } as any;

    contractService = new ContractService(mockWeb3, mockAccount);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("mintContent", () => {
    const mockLicenseTerms: LicenseTerms = {
      price: "0.1",
      royaltyPercent: 1000, // 10%
      duration: 86400, // 1 day
      licenseType: "single-use",
      transferable: false,
    };

    it("should mint content successfully", async () => {
      const result = await contractService.mintContent(
        "QmTest123",
        "image",
        "Test Image",
        "Test Description",
        mockLicenseTerms
      );

      expect(result.result.transactionHash).toBe("0xhash123");
      expect(result.result.status).toBe(true);
      expect(result.tokenId).toBe(1);
    });

    it("should estimate gas before minting", async () => {
      await contractService.mintContent(
        "QmTest123",
        "image",
        "Test Image",
        "Test Description",
        mockLicenseTerms
      );

      // Verify gas estimation was called
      expect(mockWeb3.eth.getGasPrice).toHaveBeenCalled();
    });

    it("should handle minting errors", async () => {
      const mockContract = mockWeb3.eth.Contract as unknown as jest.Mock;
      mockContract.mockImplementation(() => ({
        methods: {
          mintContent: jest.fn().mockReturnValue({
            estimateGas: jest
              .fn()
              .mockRejectedValue(new Error("Gas estimation failed")),
          }),
        },
      }));

      // Recreate service with failing contract
      contractService = new ContractService(mockWeb3, mockAccount);

      await expect(
        contractService.mintContent(
          "QmTest123",
          "image",
          "Test Image",
          "Test Description",
          mockLicenseTerms
        )
      ).rejects.toThrow("Failed to estimate gas costs");
    });
  });

  describe("purchaseLicense", () => {
    it("should purchase license successfully", async () => {
      const result = await contractService.purchaseLicense(1, "0.1");

      expect(result.transactionHash).toBe("0xhash456");
      expect(result.status).toBe(true);
    });

    it("should convert price to wei", async () => {
      await contractService.purchaseLicense(1, "0.1");

      expect(mockWeb3.utils.toWei).toHaveBeenCalledWith("0.1", "ether");
    });
  });

  describe("getContentMetadata", () => {
    it("should retrieve content metadata", async () => {
      const metadata = await contractService.getContentMetadata(1);

      expect(metadata.ipfsHash).toBe("QmTest123");
      expect(metadata.contentType).toBe("image");
      expect(metadata.title).toBe("Test Image");
      expect(metadata.creator).toBe(mockAccount);
    });

    it("should handle metadata retrieval errors", async () => {
      const mockContract = mockWeb3.eth.Contract as unknown as jest.Mock;
      mockContract.mockImplementation(() => ({
        methods: {
          getContentMetadata: jest.fn().mockReturnValue({
            call: jest.fn().mockRejectedValue(new Error("Token not found")),
          }),
        },
      }));

      contractService = new ContractService(mockWeb3, mockAccount);

      await expect(contractService.getContentMetadata(999)).rejects.toThrow();
    });
  });

  describe("gas estimation", () => {
    it("should estimate gas with buffer", async () => {
      const estimate = await contractService.estimateMintGas(
        "QmTest123",
        "image",
        "Test Image",
        "Test Description",
        {
          price: "0.1",
          royaltyPercent: 1000,
          duration: 86400,
          licenseType: "single-use",
          transferable: false,
        }
      );

      expect(estimate.gasLimit).toBeGreaterThan(200000); // Should include buffer
      expect(estimate.gasPrice).toBe("20000000000");
      expect(estimate.estimatedCost).toBeDefined();
    });
  });

  describe("error handling", () => {
    it("should parse contract revert errors", async () => {
      const mockContract = mockWeb3.eth.Contract as unknown as jest.Mock;
      mockContract.mockImplementation(() => ({
        methods: {
          purchaseLicense: jest.fn().mockReturnValue({
            estimateGas: jest.fn().mockResolvedValue(150000),
            send: jest
              .fn()
              .mockRejectedValue(
                new Error("execution reverted: InsufficientPayment")
              ),
          }),
        },
      }));

      contractService = new ContractService(mockWeb3, mockAccount);

      await expect(contractService.purchaseLicense(1, "0.05")).rejects.toThrow(
        "Transaction reverted"
      );
    });

    it("should handle insufficient funds error", async () => {
      const mockContract = mockWeb3.eth.Contract as unknown as jest.Mock;
      mockContract.mockImplementation(() => ({
        methods: {
          purchaseLicense: jest.fn().mockReturnValue({
            estimateGas: jest.fn().mockResolvedValue(150000),
            send: jest.fn().mockRejectedValue(new Error("insufficient funds")),
          }),
        },
      }));

      contractService = new ContractService(mockWeb3, mockAccount);

      await expect(contractService.purchaseLicense(1, "0.1")).rejects.toThrow(
        "Insufficient funds for transaction"
      );
    });

    it("should handle user rejection", async () => {
      const mockContract = mockWeb3.eth.Contract as unknown as jest.Mock;
      mockContract.mockImplementation(() => ({
        methods: {
          purchaseLicense: jest.fn().mockReturnValue({
            estimateGas: jest.fn().mockResolvedValue(150000),
            send: jest
              .fn()
              .mockRejectedValue(new Error("user rejected transaction")),
          }),
        },
      }));

      contractService = new ContractService(mockWeb3, mockAccount);

      await expect(contractService.purchaseLicense(1, "0.1")).rejects.toThrow(
        "Transaction rejected by user"
      );
    });
  });

  describe("initialization", () => {
    it("should throw error if contract initialization fails", () => {
      const mockWeb3WithError = {
        ...mockWeb3,
        eth: {
          ...mockWeb3.eth,
          Contract: jest.fn().mockImplementation(() => {
            throw new Error("Contract initialization failed");
          }),
        },
      } as any;

      expect(() => new ContractService(mockWeb3WithError, mockAccount)).toThrow(
        "Contract initialization failed"
      );
    });
  });
});
