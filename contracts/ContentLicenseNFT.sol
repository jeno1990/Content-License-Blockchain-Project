// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title ContentLicenseNFT
 * @dev NFT contract for digital content licensing with royalty support
 */
contract ContentLicenseNFT is
    ERC721,
    ERC721URIStorage,
    IERC2981,
    Ownable,
    ReentrancyGuard
{
    // Token ID counter
    uint256 private _tokenIdCounter;

    // License terms structure
    struct LicenseTerms {
        uint256 price; // License price in wei
        uint256 royaltyPercent; // Royalty percentage in basis points (100 = 1%)
        uint256 duration; // License duration in seconds (0 = unlimited)
        string licenseType; // "single-use", "unlimited", "time-based"
        bool transferable; // Can license be transferred
    }

    // Content metadata structure
    struct ContentMetadata {
        string ipfsHash; // IPFS hash of content
        string contentType; // "image", "video", "audio", "document"
        string title;
        string description;
        address creator;
        uint256 createdAt;
    }

    // License purchase record
    struct LicensePurchase {
        address licensee;
        uint256 purchaseDate;
        uint256 expiryDate; // 0 if unlimited
        uint256 pricePaid;
        bool active;
    }

    // Mappings
    mapping(uint256 => LicenseTerms) public licenseTerms;
    mapping(uint256 => ContentMetadata) public contentMetadata;
    mapping(uint256 => mapping(address => LicensePurchase))
        public licensePurchases;
    mapping(address => uint256) public pendingWithdrawals;

    // Events
    event ContentMinted(
        uint256 indexed tokenId,
        address indexed creator,
        string ipfsHash,
        string contentType,
        string title
    );

    event LicensePurchased(
        uint256 indexed tokenId,
        address indexed licensee,
        uint256 price,
        uint256 expiryDate
    );

    event RoyaltyPaid(
        uint256 indexed tokenId,
        address indexed creator,
        uint256 amount
    );

    // Custom errors
    error InsufficientPayment(uint256 required, uint256 provided);
    error UnauthorizedAccess(address caller, address required);
    error InvalidLicenseTerms(string reason);
    error ContentNotFound(uint256 tokenId);
    error LicenseExpired(uint256 tokenId, address user);
    error LicenseAlreadyOwned(uint256 tokenId, address user);

    constructor() ERC721("ContentLicenseNFT", "CLN") Ownable(msg.sender) {}

    /**
     * @dev Mint new content NFT with licensing terms
     * @param ipfsHash IPFS hash of the content
     * @param contentType Type of content (image, video, audio, document)
     * @param title Content title
     * @param description Content description
     * @param terms License terms for the content
     * @return tokenId The ID of the minted token
     */
    function mintContent(
        string memory ipfsHash,
        string memory contentType,
        string memory title,
        string memory description,
        LicenseTerms memory terms
    ) external returns (uint256) {
        // Validate inputs
        if (bytes(ipfsHash).length == 0)
            revert InvalidLicenseTerms("IPFS hash cannot be empty");
        if (bytes(title).length == 0)
            revert InvalidLicenseTerms("Title cannot be empty");
        if (terms.price == 0)
            revert InvalidLicenseTerms("Price must be greater than 0");
        if (terms.royaltyPercent > 5000)
            revert InvalidLicenseTerms("Royalty cannot exceed 50%");

        // Validate license type
        if (
            keccak256(bytes(terms.licenseType)) !=
            keccak256(bytes("single-use")) &&
            keccak256(bytes(terms.licenseType)) !=
            keccak256(bytes("unlimited")) &&
            keccak256(bytes(terms.licenseType)) !=
            keccak256(bytes("time-based"))
        ) {
            revert InvalidLicenseTerms("Invalid license type");
        }

        // Validate duration for time-based licenses
        if (
            keccak256(bytes(terms.licenseType)) ==
            keccak256(bytes("time-based")) &&
            terms.duration == 0
        ) {
            revert InvalidLicenseTerms(
                "Time-based license must have duration > 0"
            );
        }

        uint256 tokenId = _tokenIdCounter;
        _tokenIdCounter++;

        // Store content metadata
        contentMetadata[tokenId] = ContentMetadata({
            ipfsHash: ipfsHash,
            contentType: contentType,
            title: title,
            description: description,
            creator: msg.sender,
            createdAt: block.timestamp
        });

        // Store license terms
        licenseTerms[tokenId] = terms;

        // Mint NFT to creator
        _safeMint(msg.sender, tokenId);

        emit ContentMinted(tokenId, msg.sender, ipfsHash, contentType, title);

        return tokenId;
    }

    /**
     * @dev Purchase license for content
     * @param tokenId ID of the content token
     */
    function purchaseLicense(uint256 tokenId) external payable nonReentrant {
        if (tokenId >= _tokenIdCounter) revert ContentNotFound(tokenId);

        LicenseTerms memory terms = licenseTerms[tokenId];
        ContentMetadata memory metadata = contentMetadata[tokenId];

        // Check if user already has active license
        LicensePurchase memory existingLicense = licensePurchases[tokenId][
            msg.sender
        ];
        if (
            existingLicense.active &&
            (existingLicense.expiryDate == 0 ||
                existingLicense.expiryDate > block.timestamp)
        ) {
            revert LicenseAlreadyOwned(tokenId, msg.sender);
        }

        // Check payment
        if (msg.value < terms.price) {
            revert InsufficientPayment(terms.price, msg.value);
        }

        // Calculate expiry date
        uint256 expiryDate = 0;
        if (
            keccak256(bytes(terms.licenseType)) ==
            keccak256(bytes("time-based"))
        ) {
            expiryDate = block.timestamp + terms.duration;
        }

        // Record license purchase
        licensePurchases[tokenId][msg.sender] = LicensePurchase({
            licensee: msg.sender,
            purchaseDate: block.timestamp,
            expiryDate: expiryDate,
            pricePaid: msg.value,
            active: true
        });

        // Calculate and distribute royalty
        uint256 royaltyAmount = (msg.value * terms.royaltyPercent) / 10000;
        if (royaltyAmount > 0) {
            pendingWithdrawals[metadata.creator] += royaltyAmount;
            emit RoyaltyPaid(tokenId, metadata.creator, royaltyAmount);
        }

        // Send remaining amount to current token owner
        uint256 ownerAmount = msg.value - royaltyAmount;
        if (ownerAmount > 0) {
            pendingWithdrawals[ownerOf(tokenId)] += ownerAmount;
        }

        emit LicensePurchased(tokenId, msg.sender, msg.value, expiryDate);
    }

    /**
     * @dev Check if user has valid license for content
     * @param tokenId ID of the content token
     * @param user Address to check license for
     * @return bool True if user has valid license
     */
    function hasValidLicense(
        uint256 tokenId,
        address user
    ) external view returns (bool) {
        if (tokenId >= _tokenIdCounter) return false;

        LicensePurchase memory license = licensePurchases[tokenId][user];

        if (!license.active) return false;

        // Check if license has expired
        if (license.expiryDate != 0 && license.expiryDate <= block.timestamp) {
            return false;
        }

        return true;
    }

    /**
     * @dev Withdraw pending royalties and payments
     */
    function withdrawRoyalties() external nonReentrant {
        uint256 amount = pendingWithdrawals[msg.sender];
        if (amount == 0) revert("No funds to withdraw");

        pendingWithdrawals[msg.sender] = 0;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        if (!success) revert("Withdrawal failed");
    }

    /**
     * @dev Get pending withdrawal amount for address
     * @param account Address to check
     * @return uint256 Pending withdrawal amount
     */
    function getPendingWithdrawal(
        address account
    ) external view returns (uint256) {
        return pendingWithdrawals[account];
    }

    /**
     * @dev Get total number of minted tokens
     * @return uint256 Total supply
     */
    function totalSupply() external view returns (uint256) {
        return _tokenIdCounter;
    }

    /**
     * @dev Get all content metadata for a token
     * @param tokenId Token ID
     * @return ContentMetadata struct
     */
    function getContentMetadata(
        uint256 tokenId
    ) external view returns (ContentMetadata memory) {
        if (tokenId >= _tokenIdCounter) revert ContentNotFound(tokenId);
        return contentMetadata[tokenId];
    }

    /**
     * @dev Get license terms for a token
     * @param tokenId Token ID
     * @return LicenseTerms struct
     */
    function getLicenseTerms(
        uint256 tokenId
    ) external view returns (LicenseTerms memory) {
        if (tokenId >= _tokenIdCounter) revert ContentNotFound(tokenId);
        return licenseTerms[tokenId];
    }

    /**
     * @dev Get license purchase details
     * @param tokenId Token ID
     * @param licensee Address of licensee
     * @return LicensePurchase struct
     */
    function getLicensePurchase(
        uint256 tokenId,
        address licensee
    ) external view returns (LicensePurchase memory) {
        return licensePurchases[tokenId][licensee];
    }

    // ERC2981 Royalty Standard Implementation
    /**
     * @dev Returns royalty info for a token
     * @param tokenId Token ID
     * @param salePrice Sale price of the token
     * @return receiver Address to receive royalty
     * @return royaltyAmount Amount of royalty
     */
    function royaltyInfo(
        uint256 tokenId,
        uint256 salePrice
    ) external view override returns (address receiver, uint256 royaltyAmount) {
        if (tokenId >= _tokenIdCounter) revert ContentNotFound(tokenId);

        ContentMetadata memory metadata = contentMetadata[tokenId];
        LicenseTerms memory terms = licenseTerms[tokenId];

        receiver = metadata.creator;
        royaltyAmount = (salePrice * terms.royaltyPercent) / 10000;
    }

    // Required overrides
    function tokenURI(
        uint256 tokenId
    ) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(
        bytes4 interfaceId
    ) public view override(ERC721, ERC721URIStorage, IERC165) returns (bool) {
        return
            interfaceId == type(IERC2981).interfaceId ||
            super.supportsInterface(interfaceId);
    }
}
