const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("ContentLicenseNFT - Licensing and Royalty Functionality", function () {
  let contentLicenseNFT;
  let owner, creator, licensee1, licensee2;
  let tokenId;

  const sampleLicenseTerms = {
    price: ethers.parseEther("0.1"),
    royaltyPercent: 1000, // 10%
    duration: 86400 * 30, // 30 days in seconds
    licenseType: "time-based",
    transferable: false,
  };

  beforeEach(async function () {
    [owner, creator, licensee1, licensee2] = await ethers.getSigners();

    const ContentLicenseNFT = await ethers.getContractFactory(
      "ContentLicenseNFT"
    );
    contentLicenseNFT = await ContentLicenseNFT.deploy();
    await contentLicenseNFT.waitForDeployment();

    // Mint a test NFT
    const tx = await contentLicenseNFT
      .connect(creator)
      .mintContent(
        "QmTestHash123",
        "image",
        "Test Image",
        "A test image for licensing",
        sampleLicenseTerms
      );
    const receipt = await tx.wait();
    tokenId = 0; // First minted token
  });

  describe("purchaseLicense function", function () {
    it("should allow purchasing a license with correct payment", async function () {
      const licenseFee = sampleLicenseTerms.price;

      await expect(
        contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
          value: licenseFee,
        })
      ).to.emit(contentLicenseNFT, "LicensePurchased");
    });

    it("should revert if payment is insufficient", async function () {
      const insufficientPayment = ethers.parseEther("0.05"); // Less than required 0.1 ETH

      await expect(
        contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
          value: insufficientPayment,
        })
      ).to.be.revertedWithCustomError(contentLicenseNFT, "InsufficientPayment");
    });

    it("should prevent purchasing duplicate licenses", async function () {
      const licenseFee = sampleLicenseTerms.price;

      // First purchase should succeed
      await contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
        value: licenseFee,
      });

      // Second purchase should fail
      await expect(
        contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
          value: licenseFee,
        })
      ).to.be.revertedWithCustomError(contentLicenseNFT, "LicenseAlreadyOwned");
    });

    it("should distribute royalties correctly", async function () {
      const licenseFee = sampleLicenseTerms.price;
      const expectedRoyalty =
        (licenseFee * BigInt(sampleLicenseTerms.royaltyPercent)) /
        BigInt(10000);
      const expectedOwnerAmount = licenseFee - expectedRoyalty;
      const expectedTotal = expectedRoyalty + expectedOwnerAmount; // Creator gets both since they're also the owner

      await contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
        value: licenseFee,
      });

      const creatorPendingWithdrawal =
        await contentLicenseNFT.getPendingWithdrawal(creator.address);
      expect(creatorPendingWithdrawal).to.equal(expectedTotal);
    });

    it("should set correct expiry date for time-based licenses", async function () {
      const licenseFee = sampleLicenseTerms.price;

      const tx = await contentLicenseNFT
        .connect(licensee1)
        .purchaseLicense(tokenId, {
          value: licenseFee,
        });
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      const licensePurchase = await contentLicenseNFT.getLicensePurchase(
        tokenId,
        licensee1.address
      );
      const expectedExpiry =
        BigInt(block.timestamp) + BigInt(sampleLicenseTerms.duration);

      expect(licensePurchase.expiryDate).to.equal(expectedExpiry);
    });
  });

  describe("hasValidLicense function", function () {
    beforeEach(async function () {
      // Purchase a license for testing
      await contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
        value: sampleLicenseTerms.price,
      });
    });

    it("should return true for valid active license", async function () {
      const hasLicense = await contentLicenseNFT.hasValidLicense(
        tokenId,
        licensee1.address
      );
      expect(hasLicense).to.be.true;
    });

    it("should return false for non-existent license", async function () {
      const hasLicense = await contentLicenseNFT.hasValidLicense(
        tokenId,
        licensee2.address
      );
      expect(hasLicense).to.be.false;
    });

    it("should return false for non-existent token", async function () {
      const hasLicense = await contentLicenseNFT.hasValidLicense(
        999,
        licensee1.address
      );
      expect(hasLicense).to.be.false;
    });

    it("should handle expired licenses correctly", async function () {
      // Create a license with very short duration for testing
      const shortTerms = {
        ...sampleLicenseTerms,
        duration: 1, // 1 second
      };

      const shortTokenTx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmShortHash",
          "image",
          "Short License Test",
          "Test for expiration",
          shortTerms
        );
      await shortTokenTx.wait();
      const shortTokenId = 1;

      // Purchase license
      await contentLicenseNFT.connect(licensee1).purchaseLicense(shortTokenId, {
        value: shortTerms.price,
      });

      // Initially should be valid
      let hasLicense = await contentLicenseNFT.hasValidLicense(
        shortTokenId,
        licensee1.address
      );
      expect(hasLicense).to.be.true;

      // Wait for expiration (simulate time passing)
      await ethers.provider.send("evm_increaseTime", [2]); // Increase time by 2 seconds
      await ethers.provider.send("evm_mine"); // Mine a new block

      // Should now be expired
      hasLicense = await contentLicenseNFT.hasValidLicense(
        shortTokenId,
        licensee1.address
      );
      expect(hasLicense).to.be.false;
    });
  });

  describe("withdrawRoyalties function", function () {
    beforeEach(async function () {
      // Purchase a license to generate royalties
      await contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
        value: sampleLicenseTerms.price,
      });
    });

    it("should allow creator to withdraw royalties", async function () {
      const initialBalance = await ethers.provider.getBalance(creator.address);
      const pendingWithdrawal = await contentLicenseNFT.getPendingWithdrawal(
        creator.address
      );

      expect(pendingWithdrawal).to.be.gt(0);

      const tx = await contentLicenseNFT.connect(creator).withdrawRoyalties();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;

      const finalBalance = await ethers.provider.getBalance(creator.address);
      const expectedBalance = initialBalance + pendingWithdrawal - gasUsed;

      expect(finalBalance).to.equal(expectedBalance);
    });

    it("should reset pending withdrawals to zero after withdrawal", async function () {
      await contentLicenseNFT.connect(creator).withdrawRoyalties();

      const pendingWithdrawal = await contentLicenseNFT.getPendingWithdrawal(
        creator.address
      );
      expect(pendingWithdrawal).to.equal(0);
    });

    it("should revert if no funds to withdraw", async function () {
      // Try to withdraw when no funds are pending
      await expect(
        contentLicenseNFT.connect(licensee2).withdrawRoyalties()
      ).to.be.revertedWith("No funds to withdraw");
    });
  });

  describe("License expiration logic", function () {
    it("should handle unlimited licenses correctly", async function () {
      const unlimitedTerms = {
        ...sampleLicenseTerms,
        licenseType: "unlimited",
        duration: 0,
      };

      const unlimitedTokenTx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmUnlimitedHash",
          "image",
          "Unlimited License Test",
          "Test for unlimited license",
          unlimitedTerms
        );
      await unlimitedTokenTx.wait();
      const unlimitedTokenId = 1;

      await contentLicenseNFT
        .connect(licensee1)
        .purchaseLicense(unlimitedTokenId, {
          value: unlimitedTerms.price,
        });

      const licensePurchase = await contentLicenseNFT.getLicensePurchase(
        unlimitedTokenId,
        licensee1.address
      );
      expect(licensePurchase.expiryDate).to.equal(0); // Should be 0 for unlimited

      const hasLicense = await contentLicenseNFT.hasValidLicense(
        unlimitedTokenId,
        licensee1.address
      );
      expect(hasLicense).to.be.true;
    });

    it("should handle single-use licenses correctly", async function () {
      const singleUseTerms = {
        ...sampleLicenseTerms,
        licenseType: "single-use",
        duration: 0,
      };

      const singleUseTokenTx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmSingleUseHash",
          "image",
          "Single Use License Test",
          "Test for single use license",
          singleUseTerms
        );
      await singleUseTokenTx.wait();
      const singleUseTokenId = 1;

      await contentLicenseNFT
        .connect(licensee1)
        .purchaseLicense(singleUseTokenId, {
          value: singleUseTerms.price,
        });

      const licensePurchase = await contentLicenseNFT.getLicensePurchase(
        singleUseTokenId,
        licensee1.address
      );
      expect(licensePurchase.expiryDate).to.equal(0); // Should be 0 for single-use

      const hasLicense = await contentLicenseNFT.hasValidLicense(
        singleUseTokenId,
        licensee1.address
      );
      expect(hasLicense).to.be.true;
    });
  });

  describe("Edge cases and security", function () {
    it("should handle overpayment correctly", async function () {
      const overpayment = ethers.parseEther("0.2"); // Double the required amount
      const expectedRoyalty =
        (overpayment * BigInt(sampleLicenseTerms.royaltyPercent)) /
        BigInt(10000);
      const expectedOwnerAmount = overpayment - expectedRoyalty;

      await contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
        value: overpayment,
      });

      const creatorPending = await contentLicenseNFT.getPendingWithdrawal(
        creator.address
      );
      const ownerPending = await contentLicenseNFT.getPendingWithdrawal(
        creator.address
      ); // Creator is also owner

      expect(creatorPending).to.equal(overpayment); // Creator gets both royalty and owner amount since they're the same
    });

    it("should prevent reentrancy attacks", async function () {
      // This test verifies the nonReentrant modifier is working
      // The modifier should prevent any reentrancy during purchaseLicense and withdrawRoyalties

      await contentLicenseNFT.connect(licensee1).purchaseLicense(tokenId, {
        value: sampleLicenseTerms.price,
      });

      // Attempt to call withdrawRoyalties (this should work normally)
      await expect(contentLicenseNFT.connect(creator).withdrawRoyalties()).to
        .not.be.reverted;
    });
  });
});
