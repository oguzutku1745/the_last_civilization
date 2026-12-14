# The Last Civilization · Contract and privacy

**This project is not audited, endorsed or operated by Zama. Use at your own risk.**

The game uses one map, inventory and decision panel. **Begin winter** opens a solo city with five bots. **Create online room** opens a council where up to five more wallets can join. The host starts the winter and bots occupy the empty seats. Neither path opens a separate furnace game.

## Play on Sepolia

Run `npm ci --prefix zama` once and `npm --prefix zama start` from the repository root. Open [the main game](http://127.0.0.1:4173). The [deployment transaction](https://sepolia.etherscan.io/tx/0xccc08ebeb98d8824848561770f767f13202fb09ca7a9adecb2564ed1798c9c79) created the contract pinned in [sepolia.json](sepolia.json). No new deployment is needed. A different contract address can be supplied through `FURNACE_ADDRESS` if it matches the local build.

Choose **Begin winter** with a funded Sepolia test wallet. Review the contract transaction to open the winter, then the typed signature authorizing private inventory decryption. Save your winter link to resume. Test a dispatch with **Furnace → Encrypt & dispatch**, then **Verify risk**. Answer any emergency call before choosing **Verify night**. Check the private receipt against your order, pledge and heating.

## Play locally

Use Node 22 or newer. From the repository root run

```sh
npm ci --prefix zama
npm --prefix zama run dev
```

Open [the local city](http://127.0.0.1:4174). Try **Work → Run dynamo**, **Council → Power Station → Rally**, then **Furnace → Dispatch**. Verify the initial risk, respond to a shortage if needed, and verify the night to see your remaining energy. The private report also shows whether your conditional pledge fired.

For a second seat, open the room link in another browser profile, press **Open winter**, then **Claim district**. Start from the host window. Keep each tab open so it retains its disposable test account. The process binds only to 127.0.0.1. Stopping it discards the chain.

The local process deploys the actual game contract in memory. Hardhat simulates the coprocessor and signed decryptions. The local process sees clear orders and controls the disposable signers. This verifies gameplay and contract behavior without providing real confidentiality. Never expose the development process publicly.

## What changes during a day

1. **Work** spends one of two shifts. The contract checks encrypted costs and updates the same four encrypted balances used everywhere else. Insulation reduces heating. A repair reserves the city's one kit and takes effect at settlement if affordable.
2. **Council** permits one contact. Aid moves supplies and raises morale, requests succeed only if the bot has a surplus, and a rally raises the bot's planned shipment by one, limited by stock. A workshop outage can remove food or water from a bot. The displayed outage describes the morning event.
3. **Trade** compares an encrypted offer with an encrypted random minimum of 1–4, reduced by trust. Successful offers pay the bid and transfer a specialty lot or medical assistance. Human swaps require the recipient's approval and check both stocks together. Either dispatch expires a pending proposal. Unaffordable actions consume their opportunity without creating resources.
4. **Furnace** accepts a private amount and a private one-night pledge. The contract caps shipments at four and the available energy. Automated districts draw two encrypted coin flips and normally plan 1–3 cells. Pledges cover the remaining gap in rotating order. Offering a pledge uses the opportunity even if its cell stays in storage. Heating, food and water are deducted after dispatch.
5. **Verify risk** reveals a single category for all initial shipments, including the bots. The contract checks a signed decryption of the encrypted comparison. The threshold is 70% of demand rounded up. For a ten-cell target, 0–6 is Critical, 7–9 is At risk, and 10+ is Stable. A Stable city goes straight to settlement.
6. **Emergency** opens for five minutes if the initial supply falls short and at least one human dispatched. Each initial participant can seal one additional 0–2 cell order. A zero uses the same encrypted path. The contract protects one eligible pledge cell, caps aid at the remaining balance and spends the aid even if others cover the gap. In a Critical city, each active bot randomly releases 0 or 1 additional cells if it can keep two for heating. The initial reading never changes. Once all replies arrive, or anyone closes the expired phase, conditional pledges cover any remaining gap. Missing replies send no extra fuel.
7. **Verify night** relays signed results. The contract verifies them against the exact ordered set of distinct handles before applying repairs, shortages, morale and deaths. Only surviving governors are required next day. After 15 minutes a caller can close a planning phase with absent players contributing zero. They still pay upkeep.

Three unrepaired misses or loss of the Seed Vault ends play. On night five, **A New Dawn** requires all districts online and at least 20 people, 50 morale and two cells in the vault after upkeep.

## Privacy and trust

| Data | Who can see it on Sepolia |
| --- | --- |
| Seats, wallet addresses, timing, work choices, council actions, trade partners and swap terms | Public |
| Food, water, energy, materials, insulation, bid outcome, remaining pledge and dispatch receipt | The district's wallet can request private decryption |
| Bot price, encrypted bids, individual orders and city total | No public decryption grant |
| Initial risk category, heat result, successful repair, district shortfall counts, daytime morale, census and final seed threshold | Public through settlement |

The relayer receives a ciphertext and proof, the wallet and contract addresses, chain ID and request metadata for an encrypted input. A private read sends ciphertext identifiers, a public encryption key and a wallet authorization. The key management service returns results encrypted for the browser, which keeps the secret decryption key. Public settlement outputs are deliberately readable by anyone. See [Zama access controls](https://docs.zama.org/protocol/solidity-guides/smart-contract/acl/acl_examples) and [public decryption](https://docs.zama.org/protocol/solidity-guides/smart-contract/oracle).

This hides selected decisions and balances. It does not provide anonymity. Visible actions and changes in outcomes can allow inferences. For instance, a public dynamo order reveals a planned four-cell gain, and a shortfall can narrow the range of possible balances. Room IDs are public and **any wallet can claim an open seat** before the host starts. The link identifies a winter. The connected wallet controls its seat. Every confirmed action is final. A governor relays the assessment proof and another transaction verifies the final result. Both calls are permissionless. Calls and response timing are public. The extra amounts and exact combined total have no public decryption grant.

The server supplies the ABI and browser dependencies. With a contract address configured, the browser encrypts inputs with the Zama SDK, submits them via the wallet and decrypts personal results using a signed request. The game server disables plaintext room orders. The browser only caches its decryption keypair, authorization and inventory in memory. Reopening the link requires authorizing access again.

## Tests and deployment

From the repository root run `npm --prefix zama test`. This compiles with pinned solc and runs contract, client, city view and serving tests. For an example of a winning six-wallet strategy see [test/loop.js](test/loop.js).

### Deploy with a browser wallet

1. Select Ethereum Sepolia (chain ID 11155111) in a browser wallet and fund a dedicated test account from a [Sepolia faucet](https://ethereum.org/en/developers/docs/networks/#sepolia). Use the wallet's built-in RPC or configure your own Sepolia endpoint in the wallet.
2. Run `npm --prefix zama run deploy:wallet` and open [the local deployment page](http://127.0.0.1:4175). This loopback tool serves the compiled build separately from the game. It needs no private key or RPC URL in the project.
3. Choose **Connect and check**. It checks Sepolia, the configured Zama contracts, the wallet balance and a gas estimate. Review the fee in your wallet before confirming **Deploy on Sepolia**. The contract creation sends zero ETH plus network fees.
4. The page saves the transaction hash in browser storage. If interrupted, reopen it in the same profile and choose **Check receipt**. It compares deployed runtime bytecode with the compiled build. Use the resulting public address as `FURNACE_ADDRESS`.

### Command-line deployment

For Sepolia, provide `SEPOLIA_RPC_URL` and `SEPOLIA_DEPLOYER_KEY` only to the deploy process using your local secret manager. Run `npm --prefix zama run deploy:sepolia`. The current ABI requires a fresh deployment. Earlier standalone furnace contracts are incompatible. Supply only the printed public address to the game server.

```sh
FURNACE_ADDRESS=0xYourNewContractAddress node server.mjs
```

Serve over HTTPS or loopback. Use a Sepolia wallet with test ETH. Check a full live cycle including the wallet signature, encrypted input, proof verification and private receipt before release. Local tests do not establish live relayer availability. The Hardhat plugin requires the pinned 0.4.1 relayer SDK peer, which upstream has deprecated.

See the [Zama contract configuration](https://docs.zama.org/protocol/solidity-guides/smart-contract/configure/contract_addresses) and [signed decryption guide](https://docs.zama.org/protocol/solidity-guides/smart-contract/oracle).
