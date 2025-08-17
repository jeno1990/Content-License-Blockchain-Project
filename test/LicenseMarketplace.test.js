const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("LicenseMarketplace", function () {
  let contentLicenseNFT;
  let licenseMarketplace;
  let owner;
  let creator;
  let seller;
  let buyer;
  let addrs;

  const MARKETPLACE_FEE = 250; // 2.5%
  const ROYALTY_PERCENT = 1000; // 10%

  beforeEach(async function () {
    // Get signers
    [owner, creator, seller, buyer, ...addrs] = await ethers.getSigners();

    // Deploy ContentLicenseNFT contract
    const ContentLicenseNFT = await ethers.getContractFactory(
      "ContentLicenseNFT"
    );
    contentLicenseNFT = await ContentLicenseNFT.deploy();
    await contentLicenseNFT.waitForDeployment();

    // Deploy LicenseMarketplace contract
    const LicenseMarketplace = await ethers.getContractFactory(
      "LicenseMarketplace"
    );
    licenseMarketplace = await LicenseMarketplace.deploy(
      await contentLicenseNFT.getAddress()
    );
    await licenseMarketplace.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct ContentLicenseNFT address", async function () {
      expect(await licenseMarketplace.contentLicenseNFT()).to.equal(
        await contentLicenseNFT.getAddress()
      );
    });

    it("Should set the correct marketplace fee", async function () {
      expect(await licenseMarketplace.marketplaceFee()).to.equal(
        MARKETPLACE_FEE
      );
    });

    it("Should set the correct owner", async function () {
      expect(await licenseMarketplace.owner()).to.equal(owner.address);
    });
  });

  describe("Creating Listings", function () {
    let tokenId;
    const LICENSE_PRICE = ethers.parseEther("0.1");
    const LISTING_PRICE = ethers.parseEther("0.2");

    beforeEach(async function () {
      // Mint content as creator
      const licenseTerms = {
        price: LICENSE_PRICE,
        royaltyPercent: ROYALTY_PERCENT,
        duration: 0, // unlimited
        licenseType: "unlimited",
        transferable: true,
      };

      const tx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmTestHash",
          "image",
          "Test Image",
          "Test Description",
          licenseTerms
        );
      const receipt = await tx.wait();
      tokenId = receipt.logs[0].args.tokenId;

      // Seller purchases license
      await contentLicenseNFT.connect(seller).purchaseLicense(tokenId, {
        value: LICENSE_PRICE,
      });
    });

    it("Should create a listing successfully", async function () {
      await expect(
        licenseMarketplace.connect(seller).createListing(tokenId, LISTING_PRICE)
      ).to.emit(licenseMarketplace, "ListingCreated");

      const listing = await licenseMarketplace.getListing(tokenId);
      expect(listing.tokenId).to.equal(tokenId);
      expect(listing.seller).to.equal(seller.address);
      expect(listing.price).to.equal(LISTING_PRICE);
      expect(listing.active).to.be.true;
    });

    it("Should revert if price is zero", async function () {
      await expect(
        licenseMarketplace.connect(seller).createListing(tokenId, 0)
      ).to.be.revertedWithCustomError(licenseMarketplace, "InvalidPrice");
    });

    it("Should revert if token doesn't exist", async function () {
      await expect(
        licenseMarketplace.connect(seller).createListing(999, LISTING_PRICE)
      ).to.be.revertedWithCustomError(licenseMarketplace, "InvalidTokenId");
    });

    it("Should revert if seller doesn't have valid license", async function () {
      await expect(
        licenseMarketplace.connect(buyer).createListing(tokenId, LISTING_PRICE)
      ).to.be.revertedWithCustomError(licenseMarketplace, "NoValidLicense");
    });

    it("Should revert if listing already exists", async function () {
      await licenseMarketplace
        .connect(seller)
        .createListing(tokenId, LISTING_PRICE);

      await expect(
        licenseMarketplace.connect(seller).createListing(tokenId, LISTING_PRICE)
      ).to.be.revertedWithCustomError(
        licenseMarketplace,
        "ListingAlreadyExists"
      );
    });

    it("Should revert if license is not transferable", async function () {
      // Create non-transferable license
      const nonTransferableTerms = {
        price: LICENSE_PRICE,
        royaltyPercent: ROYALTY_PERCENT,
        duration: 0,
        licenseType: "unlimited",
        transferable: false,
      };

      const tx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmTestHash2",
          "image",
          "Test Image 2",
          "Test Description 2",
          nonTransferableTerms
        );
      const receipt = await tx.wait();
      const nonTransferableTokenId = receipt.logs[0].args.tokenId;

      // Seller purchases non-transferable license
      await contentLicenseNFT
        .connect(seller)
        .purchaseLicense(nonTransferableTokenId, {
          value: LICENSE_PRICE,
        });

      await expect(
        licenseMarketplace
          .connect(seller)
          .createListing(nonTransferableTokenId, LISTING_PRICE)
      ).to.be.revertedWith("License is not transferable");
    });
  });

  describe("Purchasing Licenses", function () {
    let tokenId;
    const LICENSE_PRICE = ethers.parseEther("0.1");
    const LISTING_PRICE = ethers.parseEther("0.2");

    beforeEach(async function () {
      // Mint content and create listing
      const licenseTerms = {
        price: LICENSE_PRICE,
        royaltyPercent: ROYALTY_PERCENT,
        duration: 0,
        licenseType: "unlimited",
        transferable: true,
      };

      const tx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmTestHash",
          "image",
          "Test Image",
          "Test Description",
          licenseTerms
        );
      const receipt = await tx.wait();
      tokenId = receipt.logs[0].args.tokenId;

      // Seller purchases license and creates listing
      await contentLicenseNFT.connect(seller).purchaseLicense(tokenId, {
        value: LICENSE_PRICE,
      });
      await licenseMarketplace
        .connect(seller)
        .createListing(tokenId, LISTING_PRICE);
    });

    it("Should purchase license successfully and distribute payments", async function () {
      const initialCreatorBalance =
        await licenseMarketplace.getPendingWithdrawal(creator.address);
      const initialSellerBalance =
        await licenseMarketplace.getPendingWithdrawal(seller.address);
      const initialOwnerBalance = await licenseMarketplace.getPendingWithdrawal(
        owner.address
      );

      await expect(
        licenseMarketplace.connect(buyer).purchaseLicense(tokenId, {
          value: LISTING_PRICE,
        })
      ).to.emit(licenseMarketplace, "LicenseSold");

      // Check payment distribution
      const marketplaceFeeAmount =
        (LISTING_PRICE * BigInt(MARKETPLACE_FEE)) / BigInt(10000);
      const royaltyAmount =
        (LISTING_PRICE * BigInt(ROYALTY_PERCENT)) / BigInt(10000);
      const sellerAmount = LISTING_PRICE - marketplaceFeeAmount - royaltyAmount;

      expect(
        await licenseMarketplace.getPendingWithdrawal(creator.address)
      ).to.equal(initialCreatorBalance + royaltyAmount);
      expect(
        await licenseMarketplace.getPendingWithdrawal(seller.address)
      ).to.equal(initialSellerBalance + sellerAmount);
      expect(
        await licenseMarketplace.getPendingWithdrawal(owner.address)
      ).to.equal(initialOwnerBalance + marketplaceFeeAmount);

      // Check listing is deactivated
      const listing = await licenseMarketplace.getListing(tokenId);
      expect(listing.active).to.be.false;
    });

    it("Should revert if listing is not active", async function () {
      // Cancel listing first
      await licenseMarketplace.connect(seller).cancelListing(tokenId);

      await expect(
        licenseMarketplace.connect(buyer).purchaseLicense(tokenId, {
          value: LISTING_PRICE,
        })
      ).to.be.revertedWithCustomError(licenseMarketplace, "ListingNotActive");
    });

    it("Should revert if buyer is the seller", async function () {
      await expect(
        licenseMarketplace.connect(seller).purchaseLicense(tokenId, {
          value: LISTING_PRICE,
        })
      ).to.be.revertedWithCustomError(
        licenseMarketplace,
        "SelfPurchaseNotAllowed"
      );
    });

    it("Should revert if insufficient payment", async function () {
      const insufficientAmount = LISTING_PRICE - BigInt(1);

      await expect(
        licenseMarketplace.connect(buyer).purchaseLicense(tokenId, {
          value: insufficientAmount,
        })
      ).to.be.revertedWithCustomError(
        licenseMarketplace,
        "InsufficientPayment"
      );
    });
  });

  describe("Cancelling Listings", function () {
    let tokenId;
    const LICENSE_PRICE = ethers.parseEther("0.1");
    const LISTING_PRICE = ethers.parseEther("0.2");

    beforeEach(async function () {
      // Setup listing
      const licenseTerms = {
        price: LICENSE_PRICE,
        royaltyPercent: ROYALTY_PERCENT,
        duration: 0,
        licenseType: "unlimited",
        transferable: true,
      };

      const tx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmTestHash",
          "image",
          "Test Image",
          "Test Description",
          licenseTerms
        );
      const receipt = await tx.wait();
      tokenId = receipt.logs[0].args.tokenId;

      await contentLicenseNFT.connect(seller).purchaseLicense(tokenId, {
        value: LICENSE_PRICE,
      });
      await licenseMarketplace
        .connect(seller)
        .createListing(tokenId, LISTING_PRICE);
    });

    it("Should cancel listing successfully", async function () {
      await expect(
        licenseMarketplace.connect(seller).cancelListing(tokenId)
      ).to.emit(licenseMarketplace, "ListingCancelled");

      const listing = await licenseMarketplace.getListing(tokenId);
      expect(listing.active).to.be.false;
    });

    it("Should revert if listing is not active", async function () {
      await licenseMarketplace.connect(seller).cancelListing(tokenId);

      await expect(
        licenseMarketplace.connect(seller).cancelListing(tokenId)
      ).to.be.revertedWithCustomError(licenseMarketplace, "ListingNotActive");
    });

    it("Should revert if caller is not the seller", async function () {
      await expect(
        licenseMarketplace.connect(buyer).cancelListing(tokenId)
      ).to.be.revertedWithCustomError(licenseMarketplace, "UnauthorizedSeller");
    });
  });

  describe("Withdrawals", function () {
    let tokenId;
    const LICENSE_PRICE = ethers.parseEther("0.1");
    const LISTING_PRICE = ethers.parseEther("0.2");

    beforeEach(async function () {
      // Setup and complete a sale
      const licenseTerms = {
        price: LICENSE_PRICE,
        royaltyPercent: ROYALTY_PERCENT,
        duration: 0,
        licenseType: "unlimited",
        transferable: true,
      };

      const tx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmTestHash",
          "image",
          "Test Image",
          "Test Description",
          licenseTerms
        );
      const receipt = await tx.wait();
      tokenId = receipt.logs[0].args.tokenId;

      await contentLicenseNFT.connect(seller).purchaseLicense(tokenId, {
        value: LICENSE_PRICE,
      });
      await licenseMarketplace
        .connect(seller)
        .createListing(tokenId, LISTING_PRICE);
      await licenseMarketplace.connect(buyer).purchaseLicense(tokenId, {
        value: LISTING_PRICE,
      });
    });

    it("Should allow withdrawal of pending funds", async function () {
      const pendingAmount = await licenseMarketplace.getPendingWithdrawal(
        creator.address
      );
      expect(pendingAmount).to.be.gt(0);

      const initialBalance = await ethers.provider.getBalance(creator.address);
      const tx = await licenseMarketplace.connect(creator).withdraw();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;

      const finalBalance = await ethers.provider.getBalance(creator.address);
      expect(finalBalance).to.equal(initialBalance + pendingAmount - gasUsed);
      expect(
        await licenseMarketplace.getPendingWithdrawal(creator.address)
      ).to.equal(0);
    });

    it("Should revert if no funds to withdraw", async function () {
      await expect(
        licenseMarketplace.connect(addrs[0]).withdraw()
      ).to.be.revertedWithCustomError(licenseMarketplace, "NoFundsToWithdraw");
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to set marketplace fee", async function () {
      const newFee = 500; // 5%
      await licenseMarketplace.connect(owner).setMarketplaceFee(newFee);
      expect(await licenseMarketplace.marketplaceFee()).to.equal(newFee);
    });

    it("Should revert if non-owner tries to set marketplace fee", async function () {
      await expect(
        licenseMarketplace.connect(creator).setMarketplaceFee(500)
      ).to.be.revertedWithCustomError(
        licenseMarketplace,
        "OwnableUnauthorizedAccount"
      );
    });

    it("Should revert if marketplace fee exceeds maximum", async function () {
      await expect(
        licenseMarketplace.connect(owner).setMarketplaceFee(1001) // > 10%
      ).to.be.revertedWithCustomError(
        licenseMarketplace,
        "InvalidMarketplaceFee"
      );
    });
  });

  describe("View Functions", function () {
    let tokenId1, tokenId2;
    const LICENSE_PRICE = ethers.parseEther("0.1");
    const LISTING_PRICE = ethers.parseEther("0.2");

    beforeEach(async function () {
      // Create multiple listings
      const licenseTerms = {
        price: LICENSE_PRICE,
        royaltyPercent: ROYALTY_PERCENT,
        duration: 0,
        licenseType: "unlimited",
        transferable: true,
      };

      // First token
      let tx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmTestHash1",
          "image",
          "Test Image 1",
          "Test Description 1",
          licenseTerms
        );
      let receipt = await tx.wait();
      tokenId1 = receipt.logs[0].args.tokenId;

      // Second token
      tx = await contentLicenseNFT
        .connect(creator)
        .mintContent(
          "QmTestHash2",
          "image",
          "Test Image 2",
          "Test Description 2",
          licenseTerms
        );
      receipt = await tx.wait();
      tokenId2 = receipt.logs[0].args.tokenId;

      // Purchase licenses and create listings
      await contentLicenseNFT.connect(seller).purchaseLicense(tokenId1, {
        value: LICENSE_PRICE,
      });
      await contentLicenseNFT.connect(seller).purchaseLicense(tokenId2, {
        value: LICENSE_PRICE,
      });

      await licenseMarketplace
        .connect(seller)
        .createListing(tokenId1, LISTING_PRICE);
      await licenseMarketplace
        .connect(seller)
        .createListing(tokenId2, LISTING_PRICE * BigInt(2));
    });

    it("Should return active listings", async function () {
      const [tokenIds, listingData] =
        await licenseMarketplace.getActiveListings();

      expect(tokenIds.length).to.equal(2);
      expect(tokenIds[0]).to.equal(tokenId1);
      expect(tokenIds[1]).to.equal(tokenId2);

      expect(listingData[0].active).to.be.true;
      expect(listingData[1].active).to.be.true;
      expect(listingData[0].price).to.equal(LISTING_PRICE);
      expect(listingData[1].price).to.equal(LISTING_PRICE * BigInt(2));
    });

    it("Should check if listing is active", async function () {
      expect(await licenseMarketplace.isListingActive(tokenId1)).to.be.true;

      // Cancel one listing
      await licenseMarketplace.connect(seller).cancelListing(tokenId1);
      expect(await licenseMarketplace.isListingActive(tokenId1)).to.be.false;
    });
  });
});
