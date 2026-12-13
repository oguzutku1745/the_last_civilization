# Confidential Furnace

This first Zama mode isolates the five-night furnace decision from the rest of the city simulation. It has no tokens or prizes. Each winter starts with six districts, twelve cells per district and three furnace segments. The creator occupies the Seed Vault. Zero to five other wallet addresses take the next seats. Empty seats use onchain encrypted draws.

## Rules and confidentiality

- Each human submits an encrypted uint8 amount and encrypted boolean pledge with one input proof. The contract limits each dispatch to four cells and the available reserve. A pledge expires on the night it is offered. If needed, pledges each add one cell in rotating seat order.
- Automated seats draw two encrypted coin flips each night and send 1–3 cells, limited by their remaining stocks. A human who has not submitted can be skipped via a public timeout after 15 minutes. A wallet can still submit until the timeout transaction closes the night.
- The six contributions must total at least 10, 11, 12, 13 and 14 across the five nights. Three misses end the winter. Each player can privately check their own remaining energy and pledge. Retaining two cells for seeds is a personal objective. Only furnace integrity determines the public result.
- The roster, timing, participation, phase and nightly outcome are public. The contract grants decryption access to the owner's reserve and unused pledge flag. Bot contributions, other balances and the total have no public decryption grant. Outcomes and private balance changes can still allow inferences.
- Any caller can provide the signed decryption result for the pending handle. The contract checks the proof before advancing. Food, water, work, district deaths and trading from the full game are outside this challenge. Invite-room orders are not sent to this contract.

## Local verification

From this directory with Node 22 or newer, run `npm ci` and `npm test`. Hardhat runs the actual Solidity logic with Zama's mock coprocessor and mock decryption. This exercises the permission and proof flows without real cryptography or a Sepolia transaction. The Hardhat plugin requires the pinned relayer SDK peer dependency.

## Deployment

When deploying, supply SEPOLIA_RPC_URL and SEPOLIA_DEPLOYER_KEY through the local process environment, then run `npm run deploy:sepolia`. The script prints the contract address. Never include a deployer key in the browser or repository. Compiling and testing do not deploy anything publicly.

See [Zama's Hardhat guide](https://docs.zama.org/protocol/solidity-guides/development-guide/hardhat) and [public decryption flow](https://docs.zama.org/protocol/solidity-guides/smart-contract/oracle).
