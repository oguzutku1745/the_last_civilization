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

## Browser path

After compiling and deploying, start the root Node server with the public contract address supplied as `FURNACE_ADDRESS`. For example, from the repository root:

```sh
FURNACE_ADDRESS=0xYourDeployedAddress node server.mjs
```

The main menu will include **Confidential Furnace** at `/furnace`. Without that setting the game does not load the SDK or require a wallet. Serve the app over HTTPS or loopback. The server serves the installed SDK, its WebAssembly files, ethers and the compiled ABI. It receives no plaintext order. Never pass deployment credentials to the web server.

1. Connect an injected wallet on Ethereum Sepolia. Create a winter alone or supply guest wallet addresses, then share the link. Seats cannot change after creation.
2. Submit your encrypted contribution and optional pledge once per night. Guest wallets can open the same link. Refresh to see the other wallets lock in.
3. When all orders arrive, any connected wallet can relay the signed outcome using **Verify night onchain**. If the relayer has not processed it yet, retry. A separate transaction finalizes the outcome.
4. Sign a user decryption request to see your own remaining cells and pledge availability. Decryption keys are created in browser memory. A submitted seat must wait for the other orders before reading its new balance.

The contract tests exercise the SDK-facing client against Hardhat mocks. Browser WebAssembly initialization can be checked locally, but a live full cycle needs Sepolia funding and a deployed contract. The 0.4.1 relayer package is deprecated upstream and pinned for the 0.4.2 Hardhat plugin. Recheck live relayer compatibility before public release.
