const Web3 = require('web3');
const contractAbi = require('../contracts/EvidenceIntegrityABI.json');
require('dotenv').config();

// Connect to Ethereum network
const web3 = new Web3(new Web3.providers.HttpProvider(process.env.WEB3_PROVIDER_URL));

// --- Normalize private key ---
let privateKey = process.env.CONTRACT_OWNER_PRIVATE_KEY.trim();
if (!privateKey.startsWith('0x')) {
  privateKey = '0x' + privateKey;
}

// Wallet/account
const account = web3.eth.accounts.privateKeyToAccount(privateKey);
web3.eth.accounts.wallet.add(account);

// Contract instance
const contract = new web3.eth.Contract(
  contractAbi,
  process.env.CONTRACT_ADDRESS
);

/**
 * Add evidence hash to blockchain
 */
const addEvidenceToBlockchain = async (caseId, evidenceId, fileHash) => {
  try {
    const currentGasPrice = await web3.eth.getGasPrice();
    const gasPrice = web3.utils.toBN(currentGasPrice).muln(120).divn(100).toString();
    const gas = await contract.methods
      .addEvidence(caseId, evidenceId, fileHash)
      .estimateGas({ from: account.address });

    const tx = {
      from: account.address,
      to: process.env.CONTRACT_ADDRESS,
      gas: Math.ceil(gas * 1.2),
      gasPrice,
      data: contract.methods.addEvidence(caseId, evidenceId, fileHash).encodeABI(),
    };

    const signedTx = await web3.eth.accounts.signTransaction(tx, privateKey);
    const receipt = await web3.eth.sendSignedTransaction(signedTx.rawTransaction);

    return receipt;
  } catch (error) {
    console.error('Error adding evidence to blockchain:', error);
    throw error;
  }
};

/**
 * Verify evidence hash on blockchain
 */
const verifyEvidenceOnBlockchain = async (evidenceId, fileHash) => {
  try {
    let retries = 3;
    while (retries > 0) {
      try {
        const isVerified = await contract.methods.verifyEvidence(evidenceId, fileHash).call();
        return isVerified;
      } catch (err) {
        retries--;
        if (retries === 0) throw err;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  } catch (error) {
    console.error('Error verifying evidence on blockchain:', error);
    throw error;
  }
};

/**
 * Get evidence details from blockchain
 */
const getEvidenceDetailsFromBlockchain = async (evidenceId) => {
  try {
    const details = await contract.methods.getEvidenceDetails(evidenceId).call();
    return {
      caseId: details[0],
      fileHash: details[1],
      timestamp: details[2],
      exists: details[3],
    };
  } catch (error) {
    console.error('Error getting evidence details from blockchain:', error);
    throw error;
  }
};

module.exports = {
  addEvidenceToBlockchain,
  verifyEvidenceOnBlockchain,
  getEvidenceDetailsFromBlockchain,
};
