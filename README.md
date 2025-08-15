# Blockchain Content Licensing Platform

A decentralized platform for digital content licensing using blockchain technology, NFTs, and IPFS storage.

## Features

- Upload and mint digital content as NFTs with licensing terms
- Browse and purchase content licenses
- Automated royalty distribution
- Decentralized storage with IPFS
- MetaMask wallet integration
- Support for local development and Ethereum testnets

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- MetaMask browser extension
- Git

## Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd blockchain-content-licensing
```

2. Install dependencies:

```bash
npm install
cd frontend && npm install && cd ..
```

3. Set up environment variables:

```bash
cp .env.example .env
# Edit .env with your Pinata API credentials and network settings
```

## Development Setup

### 1. Start Local Blockchain

```bash
npm run node
```

This starts a local Hardhat network on `http://127.0.0.1:8545`

### 2. Deploy Smart Contracts

In a new terminal:

```bash
npm run deploy:local
```

### 3. Start Frontend

In another terminal:

```bash
npm run frontend
```

The React app will be available at `http://localhost:3000`

### 4. Configure MetaMask

1. Add local network to MetaMask:

   - Network Name: Localhost
   - RPC URL: http://127.0.0.1:8545
   - Chain ID: 1337
   - Currency Symbol: ETH

2. Import test accounts from Hardhat console output

## Project Structure

```
├── contracts/          # Solidity smart contracts
├── scripts/           # Deployment scripts
├── test/             # Smart contract tests
├── frontend/         # React application
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── hooks/       # Custom React hooks
│   │   ├── services/    # Web3 and IPFS services
│   │   ├── utils/       # Utility functions
│   │   └── contracts/   # Contract ABIs and addresses
├── .env              # Environment variables
└── hardhat.config.js # Hardhat configuration
```

## Available Scripts

- `npm run compile` - Compile smart contracts
- `npm test` - Run smart contract tests
- `npm run node` - Start local blockchain
- `npm run deploy:local` - Deploy to local network
- `npm run deploy:sepolia` - Deploy to Sepolia testnet
- `npm run frontend` - Start React development server
- `npm run frontend:build` - Build React app for production

## Environment Variables

Create a `.env` file with the following variables:

```env
# Pinata IPFS Configuration
REACT_APP_PINATA_API_KEY=your_api_key
REACT_APP_PINATA_API_SECRET=your_api_secret
REACT_APP_PINATA_JWT=your_jwt_token

# Network Configuration
REACT_APP_NETWORK_ID=1337
REACT_APP_NETWORK_NAME=localhost

# Testnet Configuration (optional)
SEPOLIA_URL=https://sepolia.infura.io/v3/your_project_id
GOERLI_URL=https://goerli.infura.io/v3/your_project_id
PRIVATE_KEY=your_private_key_for_testnet_deployment
ETHERSCAN_API_KEY=your_etherscan_api_key
```

## Testing

Run smart contract tests:

```bash
npm test
```

## Deployment to Testnets

1. Configure testnet URLs and private key in `.env`
2. Get testnet ETH from faucets
3. Deploy contracts:

```bash
npm run deploy:sepolia
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License
