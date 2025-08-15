import React from "react";

const Footer: React.FC = () => {
  return (
    <footer className="bg-gray-50 border-t border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* About */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              ContentLicense
            </h3>
            <p className="text-gray-600 text-sm">
              A decentralized platform for digital content licensing using
              blockchain technology, NFTs, and IPFS storage. Protect your
              intellectual property and receive fair compensation.
            </p>
          </div>

          {/* Links */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Platform
            </h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <a href="/" className="hover:text-blue-600 transition-colors">
                  Browse Content
                </a>
              </li>
              <li>
                <a
                  href="/upload"
                  className="hover:text-blue-600 transition-colors"
                >
                  Upload Content
                </a>
              </li>
              <li>
                <a
                  href="/dashboard"
                  className="hover:text-blue-600 transition-colors"
                >
                  Dashboard
                </a>
              </li>
            </ul>
          </div>

          {/* Network Info */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Network
            </h3>
            <div className="text-sm text-gray-600 space-y-2">
              <p>
                <span className="font-medium">Network:</span>{" "}
                {process.env.REACT_APP_NETWORK_NAME || "Localhost"}
              </p>
              <p>
                <span className="font-medium">Chain ID:</span>{" "}
                {process.env.REACT_APP_NETWORK_ID || "1337"}
              </p>
              <p className="text-xs text-gray-500 mt-4">
                This is a development/testnet deployment. No real cryptocurrency
                is used.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-gray-200">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-sm text-gray-500">
              © 2025 ContentLicense. Built with React, Solidity, and IPFS.
            </p>
            <div className="flex items-center space-x-4 mt-4 md:mt-0">
              <span className="text-xs text-gray-400">
                Powered by Ethereum & IPFS
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
