require('@nomicfoundation/hardhat-ethers');
require('@fhevm/hardhat-plugin');
const {subtask} = require('hardhat/config');
const {TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD} = require('hardhat/builtin-tasks/task-names');

// Use the compiler pinned in package-lock, including on an offline development machine.
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(async ({solcVersion}, _, runSuper) => {
  if (solcVersion !== '0.8.28') return runSuper();
  return { compilerPath: require.resolve('solc/soljson.js'), isSolcJs: true,
    version: solcVersion, longVersion: require('solc').version() };
});

module.exports = {
  solidity: { version: '0.8.28', settings: {
    optimizer: {enabled: true, runs: 200}, evmVersion: 'cancun', viaIR: true
  }},
  networks: {
    // Several local orders can mine in a second. Keep deadlines in step with the browser.
    hardhat: {chainId: 31337, allowBlocksWithSameTimestamp: true},
    ...(process.env.SEPOLIA_RPC_URL ? {sepolia: {
      chainId: 11155111, url: process.env.SEPOLIA_RPC_URL,
      accounts: process.env.SEPOLIA_DEPLOYER_KEY ? [process.env.SEPOLIA_DEPLOYER_KEY] : []
    }} : {})
  },
  mocha: {timeout: 120000}
};
