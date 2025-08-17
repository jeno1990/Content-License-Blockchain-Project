import React, { useState, useEffect } from "react";
import { useContract } from "../../hooks/useContract";
import { useWallet } from "../../hooks/useWallet";
import LoadingSpinner from "../common/LoadingSpinner";
import ErrorMessage from "../common/ErrorMessage";

interface ContentItem {
  tokenId: number;
  metadata: {
    ipfsHash: string;
    contentType: string;
    title: string;
    description: string;
    creator: string;
    createdAt: number;
  };
  licenseTerms: {
    price: string;
    royaltyPercent: number;
    duration: number;
    licenseType: string;
    transferable: boolean;
  };
}

export const ContentGallery: React.FC = () => {
  const { account } = useWallet();
  const {
    contractService,
    getTotalSupply,
    getContentMetadata,
    getLicenseTerms,
  } = useContract();

  const [content, setContent] = useState<ContentItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchContent = async () => {
    if (!contractService) {
      console.log("No contract service available");
      return;
    }

    console.log("Starting to fetch content...");
    setIsLoading(true);
    setError(null);

    try {
      console.log("Getting total supply...");
      const totalSupply = await getTotalSupply();
      console.log("Total supply:", totalSupply);

      const contentItems: ContentItem[] = [];

      // Fetch all content (starting from token ID 0)
      for (let tokenId = 0; tokenId < totalSupply; tokenId++) {
        try {
          console.log(`Fetching metadata for token ${tokenId}...`);
          const metadata = await getContentMetadata(tokenId);
          console.log(`Metadata for token ${tokenId}:`, metadata);

          console.log(`Fetching license terms for token ${tokenId}...`);
          const licenseTerms = await getLicenseTerms(tokenId);
          console.log(`License terms for token ${tokenId}:`, licenseTerms);

          contentItems.push({
            tokenId,
            metadata,
            licenseTerms,
          });
        } catch (error) {
          console.warn(`Failed to fetch data for token ${tokenId}:`, error);
        }
      }

      console.log("Final content items:", contentItems);
      setContent(contentItems);
    } catch (error: any) {
      console.error("Failed to fetch content:", error);
      setError(error.message || "Failed to load content");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    console.log("ContentGallery useEffect - contractService:", contractService);
    if (contractService) {
      console.log("Contract service available, fetching content...");
      fetchContent();
    } else {
      console.log("Contract service not available yet");
    }
  }, [contractService]);

  if (isLoading) {
    return <LoadingSpinner text="Loading content..." />;
  }

  if (error) {
    return <ErrorMessage message={error} onRetry={fetchContent} />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          Content Gallery
        </h1>
        <p className="text-gray-600">
          Browse available licensed content and purchase licenses.
        </p>
        <button
          onClick={fetchContent}
          className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          Refresh Content
        </button>
      </div>

      {content.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
          </div>
          <p className="text-gray-500 mb-4">No content available yet</p>
          <p className="text-gray-400 text-sm">
            Content will appear here once creators start minting NFTs
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {content.map((item) => (
            <div
              key={item.tokenId}
              className="bg-white rounded-lg shadow-sm border p-6"
            >
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {item.metadata.title}
                </h3>
                <p className="text-gray-600 text-sm mb-3">
                  {item.metadata.description}
                </p>

                {/* Content Preview */}
                <div className="bg-gray-100 rounded-lg p-4 mb-4 text-center">
                  {item.metadata.contentType.startsWith("image/") ? (
                    <div className="text-gray-500">
                      <svg
                        className="w-12 h-12 mx-auto mb-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <p className="text-sm">Image Content</p>
                    </div>
                  ) : (
                    <div className="text-gray-500">
                      <svg
                        className="w-12 h-12 mx-auto mb-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                      <p className="text-sm">{item.metadata.contentType}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* License Terms */}
              <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">License Type:</span>
                  <span className="font-medium">
                    {item.licenseTerms.licenseType}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Price:</span>
                  <span className="font-medium">
                    {item.licenseTerms.price} ETH
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Royalty:</span>
                  <span className="font-medium">
                    {item.licenseTerms.royaltyPercent / 100}%
                  </span>
                </div>
                {item.licenseTerms.duration > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Duration:</span>
                    <span className="font-medium">
                      {Math.floor(item.licenseTerms.duration / 86400)} days
                    </span>
                  </div>
                )}
              </div>

              {/* Token Info */}
              <div className="text-xs text-gray-500 mb-4">
                <div>Token ID: {item.tokenId}</div>
                <div>
                  Creator: {item.metadata.creator.slice(0, 6)}...
                  {item.metadata.creator.slice(-4)}
                </div>
                <div>
                  Created:{" "}
                  {new Date(
                    item.metadata.createdAt * 1000
                  ).toLocaleDateString()}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <button className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm">
                  Purchase License
                </button>
                <button className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors text-sm">
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
