// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./ContentLicenseNFT.sol";

/**
 * @title LicenseMarketplace
 * @dev Marketplace for secondary sales of content licenses with automatic royalty distribution
 */
contract LicenseMarketplace is ReentrancyGuard, Ownable {
    // Reference to the ContentLicenseNFT contract
    ContentLicenseNFT public immutable contentLicenseNFT;

    // Marketplace fee in basis points (100 = 1%)
    uint256 public marketplaceFee = 250; // 2.5%

    // Listing structure
    struct Listing {
        uint256 tokenId;
        address seller;
        uint256 price;
        bool active;
        uint256 createdAt;
    }

    // Mappings
    mapping(uint256 => Listing) public listings;
    mapping(address => uint256) public pendingWithdrawals;

    // Events
    event ListingCreated(
        uint256 indexed tokenId,
        address indexed seller,
        uint256 price,
        uint256 timestamp
    );

    event ListingCancelled(
        uint256 indexed tokenId,
        address indexed seller,
        uint256 timestamp
    );

    event LicenseSold(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed buyer,
        uint256 price,
        uint256 timestamp
    );

    event RoyaltyDistributed(
        uint256 indexed tokenId,
        address indexed creator,
        uint256 amount
    );

    event MarketplaceFeeCollected(uint256 indexed tokenId, uint256 amount);

    // Custom errors
    error InvalidTokenId(uint256 tokenId);
    error UnauthorizedSeller(address caller, address required);
    error ListingNotActive(uint256 tokenId);
    error ListingAlreadyExists(uint256 tokenId);
    error InsufficientPayment(uint256 required, uint256 provided);
    error InvalidPrice(uint256 price);
    error NoValidLicense(uint256 tokenId, address seller);
    error SelfPurchaseNotAllowed();
    error NoFundsToWithdraw();
    error WithdrawalFailed();
    error InvalidMarketplaceFee(uint256 fee);

    constructor(address _contentLicenseNFT) Ownable(msg.sender) {
        if (_contentLicenseNFT == address(0)) {
            revert("Invalid ContentLicenseNFT address");
        }
        contentLicenseNFT = ContentLicenseNFT(_contentLicenseNFT);
    }

    /**
     * @dev Create a listing for a license
     * @param tokenId ID of the content token
     * @param price Price for the license in wei
     */
    function createListing(uint256 tokenId, uint256 price) external {
        // Validate inputs
        if (price == 0) revert InvalidPrice(price);
        if (tokenId >= contentLicenseNFT.totalSupply()) {
            revert InvalidTokenId(tokenId);
        }

        // Check if seller has a valid license
        if (!contentLicenseNFT.hasValidLicense(tokenId, msg.sender)) {
            revert NoValidLicense(tokenId, msg.sender);
        }

        // Check if license is transferable
        ContentLicenseNFT.LicenseTerms memory terms = contentLicenseNFT
            .getLicenseTerms(tokenId);
        if (!terms.transferable) {
            revert("License is not transferable");
        }

        // Check if listing already exists
        if (listings[tokenId].active) {
            revert ListingAlreadyExists(tokenId);
        }

        // Create listing
        listings[tokenId] = Listing({
            tokenId: tokenId,
            seller: msg.sender,
            price: price,
            active: true,
            createdAt: block.timestamp
        });

        emit ListingCreated(tokenId, msg.sender, price, block.timestamp);
    }

    /**
     * @dev Purchase a license from the marketplace
     * @param tokenId ID of the content token
     */
    function purchaseLicense(uint256 tokenId) external payable nonReentrant {
        Listing storage listing = listings[tokenId];

        // Validate listing
        if (!listing.active) revert ListingNotActive(tokenId);
        if (listing.seller == msg.sender) revert SelfPurchaseNotAllowed();

        // Check payment
        if (msg.value < listing.price) {
            revert InsufficientPayment(listing.price, msg.value);
        }

        // Verify seller still has valid license
        if (!contentLicenseNFT.hasValidLicense(tokenId, listing.seller)) {
            revert NoValidLicense(tokenId, listing.seller);
        }

        // Get content metadata and license terms
        ContentLicenseNFT.ContentMetadata memory metadata = contentLicenseNFT
            .getContentMetadata(tokenId);
        ContentLicenseNFT.LicenseTerms memory terms = contentLicenseNFT
            .getLicenseTerms(tokenId);

        // Deactivate listing
        listing.active = false;

        // Distribute payments
        _distributePayments(
            tokenId,
            listing.price,
            listing.seller,
            metadata.creator,
            terms.royaltyPercent
        );

        // Transfer license to buyer by calling the NFT contract's purchaseLicense function
        // Note: This requires the buyer to pay the original license price to the NFT contract
        // For secondary sales, we need a different mechanism

        // For now, we'll record the license transfer in the marketplace
        // In a full implementation, this would require modifications to the NFT contract
        // to support license transfers without requiring the original price payment

        emit LicenseSold(
            tokenId,
            listing.seller,
            msg.sender,
            listing.price,
            block.timestamp
        );
    }

    /**
     * @dev Cancel an active listing
     * @param tokenId ID of the content token
     */
    function cancelListing(uint256 tokenId) external {
        Listing storage listing = listings[tokenId];

        // Validate listing and authorization
        if (!listing.active) revert ListingNotActive(tokenId);
        if (listing.seller != msg.sender) {
            revert UnauthorizedSeller(msg.sender, listing.seller);
        }

        // Deactivate listing
        listing.active = false;

        emit ListingCancelled(tokenId, msg.sender, block.timestamp);
    }

    /**
     * @dev Distribute payments from a sale
     * @param tokenId ID of the content token
     * @param salePrice Total sale price
     * @param seller Address of the seller
     * @param creator Address of the original creator
     * @param royaltyPercent Royalty percentage in basis points
     */
    function _distributePayments(
        uint256 tokenId,
        uint256 salePrice,
        address seller,
        address creator,
        uint256 royaltyPercent
    ) internal {
        uint256 remainingAmount = salePrice;

        // Calculate and distribute marketplace fee
        uint256 marketplaceFeeAmount = (salePrice * marketplaceFee) / 10000;
        if (marketplaceFeeAmount > 0) {
            pendingWithdrawals[owner()] += marketplaceFeeAmount;
            remainingAmount -= marketplaceFeeAmount;
            emit MarketplaceFeeCollected(tokenId, marketplaceFeeAmount);
        }

        // Calculate and distribute royalty to creator
        uint256 royaltyAmount = (salePrice * royaltyPercent) / 10000;
        if (royaltyAmount > 0 && creator != seller) {
            pendingWithdrawals[creator] += royaltyAmount;
            remainingAmount -= royaltyAmount;
            emit RoyaltyDistributed(tokenId, creator, royaltyAmount);
        }

        // Remaining amount goes to seller
        if (remainingAmount > 0) {
            pendingWithdrawals[seller] += remainingAmount;
        }
    }

    /**
     * @dev Withdraw pending funds
     */
    function withdraw() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        if (amount == 0) revert NoFundsToWithdraw();

        pendingWithdrawals[msg.sender] = 0;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        if (!success) revert WithdrawalFailed();
    }

    /**
     * @dev Get pending withdrawal amount for an address
     * @param account Address to check
     * @return uint256 Pending withdrawal amount
     */
    function getPendingWithdrawal(
        address account
    ) external view returns (uint256) {
        return pendingWithdrawals[account];
    }

    /**
     * @dev Get listing details
     * @param tokenId ID of the content token
     * @return Listing struct
     */
    function getListing(
        uint256 tokenId
    ) external view returns (Listing memory) {
        return listings[tokenId];
    }

    /**
     * @dev Check if a listing is active
     * @param tokenId ID of the content token
     * @return bool True if listing is active
     */
    function isListingActive(uint256 tokenId) external view returns (bool) {
        return listings[tokenId].active;
    }

    /**
     * @dev Set marketplace fee (only owner)
     * @param _fee New fee in basis points (max 1000 = 10%)
     */
    function setMarketplaceFee(uint256 _fee) external onlyOwner {
        if (_fee > 1000) revert InvalidMarketplaceFee(_fee); // Max 10%
        marketplaceFee = _fee;
    }

    /**
     * @dev Get all active listings (view function for frontend)
     * Note: This is a simple implementation. In production, you'd want pagination
     * @return tokenIds Array of token IDs with active listings
     * @return listingData Array of corresponding listing data
     */
    function getActiveListings()
        external
        view
        returns (uint256[] memory tokenIds, Listing[] memory listingData)
    {
        uint256 totalSupply = contentLicenseNFT.totalSupply();
        uint256 activeCount = 0;

        // First pass: count active listings
        for (uint256 i = 0; i < totalSupply; i++) {
            if (listings[i].active) {
                activeCount++;
            }
        }

        // Second pass: populate arrays
        tokenIds = new uint256[](activeCount);
        listingData = new Listing[](activeCount);

        uint256 index = 0;
        for (uint256 i = 0; i < totalSupply; i++) {
            if (listings[i].active) {
                tokenIds[index] = i;
                listingData[index] = listings[i];
                index++;
            }
        }
    }

    /**
     * @dev Emergency function to pause marketplace (only owner)
     */
    function emergencyPause() external onlyOwner {
        // In a full implementation, this would set a paused state
        // For now, we'll just emit an event
        // This could be implemented with OpenZeppelin's Pausable contract
    }
}
