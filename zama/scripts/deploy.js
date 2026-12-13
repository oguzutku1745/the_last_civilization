const {ethers,network}=require('hardhat');

async function main(){
  if(network.name!=='sepolia')throw Error('Use npm run deploy:sepolia');
  const [deployer]=await ethers.getSigners();
  if(!deployer)throw Error('Configure a Sepolia deployer before deployment.');
  const furnace=await ethers.deployContract('ConfidentialFurnace');
  await furnace.waitForDeployment();
  console.log('FURNACE_ADDRESS='+await furnace.getAddress());
}
main().catch(error=>{console.error(error.shortMessage||error.message);process.exitCode=1});
