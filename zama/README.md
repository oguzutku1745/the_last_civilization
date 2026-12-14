# The Last Civilization · Contract and privacy

**This project is not audited, endorsed or operated by Zama. Use at your own risk.**

[Gameplay guide](../README.md) · [Contract source](contracts/ConfidentialFurnace.sol) · [Deployment record](sepolia.json)

## Active deployment

| Field | Value |
| --- | --- |
| Network | Ethereum Sepolia · chain ID `11155111` |
| Contract | [`0x41742530216560D6Cd046c47f4B2c19cf1dE89b0`](https://sepolia.etherscan.io/address/0x41742530216560D6Cd046c47f4B2c19cf1dE89b0) |
| Creation | [Deployment transaction](https://sepolia.etherscan.io/tx/0xccc08ebeb98d8824848561770f767f13202fb09ca7a9adecb2564ed1798c9c79) · block `12335979` |
| Client | [The Last Civilization](https://the-last-civilization-game.vercel.app) |

The [site export](scripts/site.mjs) packages the browser client, contract interface and Zama SDK. The [connection code](connect.mjs) checks the network and runtime bytecode before requesting a signer. The contract holds the room state. Each browser reads the same public city snapshot and decrypts only the fields its governor can access.

## What changes during a day

1. **Planning.** `work`, `contact`, `trade`, `propose` and `respond` operate on the same inventory. Encrypted affordability checks prevent an unpaid action from creating resources. Bot trades compare the encrypted bid with a random encrypted minimum from one to four. Trust can reduce that minimum by one, down to one.
2. **Dispatch.** `dispatch` verifies the input proof, caps the shipment at four cells and the available balance, then records pledge eligibility. Automated districts use encrypted random draws for their initial orders. After 15 minutes, anyone can call `closeAfterTimeout` to skip missing orders. Absent districts still pay upkeep.
3. **Assessment.** `_assess` computes two encrypted comparisons against demand and 70% of demand rounded up. Only the resulting category is authorized for public decryption. `verifyRisk` checks the proof for that night's handle and emits `Assessed`. Stable supply or zero human dispatches skip the emergency phase.
4. **Emergency.** Each governor who dispatched can call `reinforce` once within five minutes. The encrypted amount is capped at two cells and the remaining energy after reserving any eligible pledge. In a Critical city, each active bot randomly releases zero or one extra cell while keeping two for heating. The category never updates. The phase ends when all responses arrive or anyone calls `closeEmergency` after the deadline.
5. **Settlement.** `_resolve` draws eligible pledges in rotating priority until demand is met or the pledges run out. It deducts upkeep and prepares the public results. `finalize` verifies the signed values against the ordered set of distinct handles, applies repairs and losses, emits `NightVerified` and advances the winter or records its ending.

Both verification calls are permissionless. A governor can relay the proof, but cannot select a different outcome. The contract checks the phase and night before accepting each result.

## What observers can learn

| Visibility | Data |
| --- | --- |
| Public during play | Wallet addresses, district assignments, order timing, work choices, council actions, trade partners, human swap terms and response participation |
| Public after assessment | One initial risk category for the city |
| Public at settlement | Heat outcome, repair success, district shortfall counts, daytime morale, census changes and the final seed threshold result |
| Available to the district's wallet | Resource balances, insulation, bid outcome, remaining pledge, shipment, emergency aid and pledge receipt |
| No public decryption grant | Bot minimum prices, private bids, individual fuel amounts, pledge choices and the exact city total |

A public action can still reveal clues. For example, a dynamo order shows that a governor tried to produce four energy. A later shortage can narrow the range of possible balances. Wallet activity is identifiable.

## How decryption works

The [wallet client](client.mjs) encrypts bids, shipments, pledges and emergency amounts in the browser. The relayer receives the encrypted input, proof, wallet and contract addresses, chain ID and request metadata.

For private reads, the wallet signs an authorization tied to the contract and a temporary public key. The browser keeps the corresponding secret key in memory and decrypts the response. For public results, the contract explicitly grants access to selected ciphertexts and checks the signed decryption proof before changing the game state.

See [Zama's access-control examples](https://docs.zama.org/protocol/solidity-guides/smart-contract/acl/acl_examples) and [public decryption guide](https://docs.zama.org/protocol/solidity-guides/smart-contract/oracle).

## Verification coverage

- [Furnace tests](test/furnace.js) check threshold boundaries, incorrect proofs, unauthorized reads, pledge priority, emergency spending limits and both deadlines.
- [Client tests](test/client.js) follow resource changes through work, aid, trades, dispatch and heating across wallets.
- [Game loop tests](test/loop.js) cover a six-wallet victory, restoring a private emergency receipt and the published contract configuration.

The automated tests use simulated FHE operations. A full wallet-signed Sepolia round requires separate verification.
