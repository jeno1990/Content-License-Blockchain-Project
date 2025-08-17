const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Starting deployment...");

  // Get the ContractFactory and Signers here.
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);
  console.log(
    "Account balance:",
    (await hre.ethers.provider.getBalance(deployer.address)).toString()
  );

  // Deploy ContentLicenseNFT contract
  console.log("Deploying ContentLicenseNFT...");
  const ContentLicenseNFT = await hre.ethers.getContractFactory(
    "ContentLicenseNFT"
  );
  const contentLicenseNFT = await ContentLicenseNFT.deploy();
  await contentLicenseNFT.waitForDeployment();
  const contentLicenseNFTAddress = await contentLicenseNFT.getAddress();
  console.log("ContentLicenseNFT deployed to:", contentLicenseNFTAddress);

  // Deploy LicenseMarketplace contract
  console.log("Deploying LicenseMarketplace...");
  const LicenseMarketplace = await hre.ethers.getContractFactory(
    "LicenseMarketplace"
  );
  const licenseMarketplace = await LicenseMarketplace.deploy(
    contentLicenseNFTAddress
  );
  await licenseMarketplace.waitForDeployment();
  const licenseMarketplaceAddress = await licenseMarketplace.getAddress();
  console.log("LicenseMarketplace deployed to:", licenseMarketplaceAddress);

  // Save contract addresses and ABIs for frontend
  const contractsDir = path.join(__dirname, "../frontend/src/contracts");

  if (!fs.existsSync(contractsDir)) {
    fs.mkdirSync(contractsDir, { recursive: true });
  }

  // Save contract addresses
  fs.writeFileSync(
    path.join(contractsDir, "contract-addresses.json"),
    JSON.stringify(
      {
        ContentLicenseNFT: contentLicenseNFTAddress,
        LicenseMarketplace: licenseMarketplaceAddress,
      },
      null,
      2
    )
  );

  // Save ABIs
  const ContentLicenseNFTArtifact = await hre.artifacts.readArtifact(
    "ContentLicenseNFT"
  );
  const LicenseMarketplaceArtifact = await hre.artifacts.readArtifact(
    "LicenseMarketplace"
  );

  fs.writeFileSync(
    path.join(contractsDir, "ContentLicenseNFT.json"),
    JSON.stringify(ContentLicenseNFTArtifact, null, 2)
  );

  fs.writeFileSync(
    path.join(contractsDir, "LicenseMarketplace.json"),
    JSON.stringify(LicenseMarketplaceArtifact, null, 2)
  );

  console.log("Contract addresses and ABIs saved to frontend/src/contracts/");
  console.log("Deployment completed successfully!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
