import { renderHook, act } from "@testing-library/react";
import { useContract } from "../useContract";
import { useWeb3 } from "../useWeb3";
import { ContractService } from "../../services/contractService";

// Mock dependencies
jest.mock("../useWeb3");
jest.mock("../../services/contractService");

const mockUseWeb3 = useWeb3 as jest.MockedFunction<typeof useWeb3>;
const MockContractService = ContractService as jest.MockedClass<
  typeof ContractService
>;

describe("useContract", () => {
  const mockWeb3 = {} as any;
  const mockAccount = "0x1234567890123456789012345678901234567890";

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Mock useWeb3 return value
    mockUseWeb3.mockReturnValue({
      web3: mockWeb3,
      account: mockAccount,
      networkId: 1337,
      isConnected: true,
      isLoading: false,
      error: null,
      connectWallet: jest.fn(),
      disconnectWallet: jest.fn(),
      switchNetwork: jest.fn(),
      getBalance: jest.fn().mockResolvedValue("1.0"),
    });

    // Mock ContractService
    const mockContractServiceInstance = {
      mintContent: jest.fn().mockResolvedValue({
        result: {
          transactionHash: "0xhash123",
          blockNumber: 12345,
          gasUsed: 180000,
          status: true,
        },
        tokenId: 1,
      }),
      purchaseLicense: jest.fn().mockResolvedValue({
        transactionHash: "0xhash456",
        blockNumber: 12346,
        gasUsed: 140000,
        status: true,
      }),
      getContentMetadata: jest.fn().mockResolvedValue({
        ipfsHash: "QmTest123",
        contentType: "image",
        title: "Test Image",
        description: "Test Description",
        creator: mockAccount,
        createdAt: 1640995200,
      }),
      estimateMintGas: jest.fn().mockResolvedValue({
        gasLimit: 240000,
        gasPrice: "20000000000",
        estimatedCost: "0.0048",
      }),
      estimatePurchaseGas: jest.fn().mockResolvedValue({
        gasLimit: 180000,
        gasPrice: "20000000000",
        estimatedCost: "0.0036",
      }),
      withdrawRoyalties: jest.fn().mockResolvedValue({
        transactionHash: "0xhash789",
        blockNumber: 12347,
        gasUsed: 50000,
        status: true,
      }),
      createListing: jest.fn().mockResolvedValue({
        transactionHash: "0xhash101",
        blockNumber: 12348,
        gasUsed: 100000,
        status: true,
      }),
      purchaseFromMarketplace: jest.fn().mockResolvedValue({
        transactionHash: "0xhash102",
        blockNumber: 12349,
        gasUsed: 150000,
        status: true,
      }),
      cancelListing: jest.fn().mockResolvedValue({
        transactionHash: "0xhash103",
        blockNumber: 12350,
        gasUsed: 50000,
        status: true,
      }),
      withdrawFromMarketplace: jest.fn().mockResolvedValue({
        transactionHash: "0xhash104",
        blockNumber: 12351,
        gasUsed: 50000,
        status: true,
      }),
      getLicenseTerms: jest.fn().mockResolvedValue({
        price: "0.1",
        royaltyPercent: 1000,
        duration: 86400,
        licenseType: "single-use",
        transferable: false,
      }),
      hasValidLicense: jest.fn().mockResolvedValue(true),
      getPendingWithdrawal: jest.fn().mockResolvedValue("0.05"),
      getTotalSupply: jest.fn().mockResolvedValue(10),
      getActiveListings: jest.fn().mockResolvedValue({
        tokenIds: [1, 2, 3],
        listings: [
          {
            tokenId: 1,
            seller: mockAccount,
            price: "0.1",
            active: true,
            createdAt: 1640995200,
          },
          {
            tokenId: 2,
            seller: mockAccount,
            price: "0.2",
            active: true,
            createdAt: 1640995300,
          },
          {
            tokenId: 3,
            seller: mockAccount,
            price: "0.3",
            active: true,
            createdAt: 1640995400,
          },
        ],
      }),
      getListing: jest.fn().mockResolvedValue({
        tokenId: 1,
        seller: mockAccount,
        price: "0.1",
        active: true,
        createdAt: 1640995200,
      }),
    };

    MockContractService.mockImplementation(
      () => mockContractServiceInstance as any
    );
  });

  it("should initialize contract service when web3 is available", () => {
    const { result } = renderHook(() => useContract());

    expect(result.current.contractService).toBeDefined();
    expect(MockContractService).toHaveBeenCalledWith(mockWeb3, mockAccount);
  });

  it("should not initialize contract service when web3 is not available", () => {
    mockUseWeb3.mockReturnValue({
      web3: null,
      account: null,
      networkId: null,
      isConnected: false,
      isLoading: false,
      error: null,
      connectWallet: jest.fn(),
      disconnectWallet: jest.fn(),
      switchNetwork: jest.fn(),
      getBalance: jest.fn(),
    });

    const { result } = renderHook(() => useContract());

    expect(result.current.contractService).toBeNull();
  });

  it("should handle mint content with gas estimation", async () => {
    const { result } = renderHook(() => useContract());

    await act(async () => {
      const mintResult = await result.current.mintContent(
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

      expect(mintResult.tokenId).toBe(1);
      expect(mintResult.result.transactionHash).toBe("0xhash123");
    });

    // Check transaction state progression
    expect(result.current.transactionState.status).toBe("confirmed");
    expect(result.current.transactionState.hash).toBe("0xhash123");
  });

  it("should handle purchase license", async () => {
    const { result } = renderHook(() => useContract());

    await act(async () => {
      const purchaseResult = await result.current.purchaseLicense(1, "0.1");
      expect(purchaseResult.transactionHash).toBe("0xhash456");
    });

    expect(result.current.transactionState.status).toBe("confirmed");
  });

  it("should handle view methods without transaction state", async () => {
    const { result } = renderHook(() => useContract());

    await act(async () => {
      const metadata = await result.current.getContentMetadata(1);
      expect(metadata.title).toBe("Test Image");
    });

    // View methods should not affect transaction state
    expect(result.current.transactionState.status).toBe("idle");
  });

  it("should handle errors and update transaction state", async () => {
    const mockError = new Error("Transaction failed");
    MockContractService.mockImplementation(
      () =>
        ({
          mintContent: jest.fn().mockRejectedValue(mockError),
          estimateMintGas: jest.fn().mockRejectedValue(mockError),
        } as any)
    );

    const { result } = renderHook(() => useContract());

    await act(async () => {
      try {
        await result.current.mintContent(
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
      } catch (error) {
        // Expected to throw
      }
    });

    expect(result.current.transactionState.status).toBe("failed");
    expect(result.current.transactionState.error).toBe("Transaction failed");
  });

  it("should reset transaction state", () => {
    const { result } = renderHook(() => useContract());

    // Set some transaction state
    act(() => {
      result.current.resetTransaction();
    });

    expect(result.current.transactionState.status).toBe("idle");
    expect(result.current.transactionState.error).toBeUndefined();
    expect(result.current.transactionState.hash).toBeUndefined();
  });

  it("should indicate when transaction is pending", async () => {
    // Mock a slow transaction
    MockContractService.mockImplementation(
      () =>
        ({
          mintContent: jest.fn().mockImplementation(
            () =>
              new Promise((resolve) =>
                setTimeout(
                  () =>
                    resolve({
                      result: {
                        transactionHash: "0xhash",
                        blockNumber: 1,
                        gasUsed: 1000,
                        status: true,
                      },
                      tokenId: 1,
                    }),
                  100
                )
              )
          ),
          estimateMintGas: jest.fn().mockResolvedValue({
            gasLimit: 240000,
            gasPrice: "20000000000",
            estimatedCost: "0.0048",
          }),
        } as any)
    );

    const { result } = renderHook(() => useContract());

    // Start transaction
    act(() => {
      result.current.mintContent(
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
    });

    // Should be pending initially
    expect(result.current.isTransactionPending).toBe(true);
  });

  it("should throw error when contract service is not available", async () => {
    mockUseWeb3.mockReturnValue({
      web3: null,
      account: null,
      networkId: null,
      isConnected: false,
      isLoading: false,
      error: null,
      connectWallet: jest.fn(),
      disconnectWallet: jest.fn(),
      switchNetwork: jest.fn(),
      getBalance: jest.fn(),
    });

    const { result } = renderHook(() => useContract());

    await act(async () => {
      await expect(
        result.current.mintContent(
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
        )
      ).rejects.toThrow("Contract service not available");
    });
  });

  it("should reset transaction state when account changes", () => {
    const { result, rerender } = renderHook(() => useContract());

    // Change account
    mockUseWeb3.mockReturnValue({
      web3: mockWeb3,
      account: "0xnewaccount",
      networkId: 1337,
      isConnected: true,
      isLoading: false,
      error: null,
      connectWallet: jest.fn(),
      disconnectWallet: jest.fn(),
      switchNetwork: jest.fn(),
      getBalance: jest.fn(),
    });

    rerender();

    expect(result.current.transactionState.status).toBe("idle");
  });
});
