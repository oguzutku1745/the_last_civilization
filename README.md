# The Last Civilization

**This project is not audited, endorsed or operated by Zama. Use at your own risk.**

Six underground districts share one furnace. You have five nights to survive the winter and keep the Seed Vault alive. Every energy cell you send protects the city, but you need some of that same energy to heat your shelter and preserve the seeds.

[Game on Ethereum Sepolia](https://the-last-civilization-game.vercel.app) · [Deployed contract](https://sepolia.etherscan.io/address/0x41742530216560D6Cd046c47f4B2c19cf1dE89b0) · [Contract and privacy guide](zama/README.md)

![The six underground districts surrounding the central furnace](assets/city.png)

## Why the orders are private

Imagine the furnace needs ten cells. Five governors have already locked their orders. If you could see the running total, you could wait until everyone else had paid and send only the difference.

In The Last Civilization, you can see **who has committed, but not how much they sent**. The contract uses Zama's fully homomorphic encryption (FHE) to add the sealed orders, compare supply with demand and decide whether to draw a conditional pledge. Even during an emergency, the exact total stays encrypted.

## Start a winter

You need a browser wallet on **Ethereum Sepolia** (chain ID `11155111`) and Sepolia test ETH for transaction fees. The game requests a wallet signature to let you read your district's private inventory. Confirmed orders are final.

> **Wallet notice** — MetaMask flagged the game URL during the latest deployment check. If your wallet displays a security warning, stop before connecting or signing.

- **Begin winter** puts you in charge of the Seed Vault alongside five computer governors.
- **Create online room** lets you invite up to five friends. Share the link before starting. Each friend opens the winter and chooses **Claim district** with their own wallet. As host, select **Start winter** when everyone has joined. Bots fill the remaining seats.

Rooms are public. Anyone can claim an open seat before the host starts. Save the winter link and reopen it with the same wallet to resume.

## Play a day

Read the weather bulletin first. It tells you what your district will consume tonight and whether the city needs extra fuel.

| Decision | What you can do |
| --- | --- |
| **Work** | Spend two shifts producing energy, food, water or materials. You can also insulate your shelter, improve morale or repair the furnace. The city has one repair per winter. |
| **Council** | Use one radio call to send aid, request spare supplies from a bot or rally a bot to increase its fuel order. |
| **Trade** | Make one offer. Bid against a bot's hidden minimum price or propose a two-for-two swap that another player must approve. A refused offer uses your trade for the day. |
| **Furnace** | Seal an initial shipment of 0–4 cells. Once per winter, you can pledge one additional cell within that four-cell limit. Dispatch closes your daytime actions. |

### Assess the furnace

After the initial orders lock, one governor selects **Verify risk**. The contract checks a signed result and reveals one category for the whole city.

| Initial supply | If demand is 10 | What happens next |
| --- | --- | --- |
| **Critical** | 0–6 cells | Emergency orders open. Active bots may also release one spare cell each. |
| **At risk** | 7–9 cells | Emergency orders open for the governors who dispatched. |
| **Stable** | 10 or more cells | The city skips the emergency phase and proceeds to settlement. |

The Critical cutoff scales with demand. Supply below 70% is Critical. The assessment stays fixed throughout the emergency so nobody can track how the total changes as others respond.

### Decide whether to send more

You have **five minutes** to seal one emergency order of 0, 1 or 2 extra cells. Holding back uses the same encrypted process as sending aid. Emergency fuel is spent immediately, even if another district also covers the shortage.

Pledges work differently. The contract draws them in rotating order only while the furnace is still short. For example, if the city has nine cells after emergency orders and needs ten, it draws just one eligible pledge. The other governors keep their cells. Everyone who offered a pledge has used their one opportunity for the winter.

### Verify the night

Select **Verify night** to settle heating, upkeep and losses. Everyone sees whether the furnace held. Your private receipt shows your shipment, emergency contribution, whether your pledge was drawn and your remaining energy.

A furnace miss costs one integrity point and every active district loses three people and 12 morale. Each missing unit of upkeep costs that district another two people and eight morale. A district shuts down when its population or morale reaches zero.

## Win the game

The winter ends immediately if the furnace loses all three integrity points or the Seed Vault shuts down. To earn **A New Dawn**, finish night five with all six districts online and at least **2 energy, 20 people and 50 morale** in the Seed Vault after upkeep.

## Inspect the implementation

- [ConfidentialFurnace.sol](zama/contracts/ConfidentialFurnace.sol) manages the six districts, encrypted balances, sealed orders, risk assessment and settlement.
- [Wallet client](zama/client.mjs) encrypts inputs, requests private inventory reads and submits signed public results.
- [Game interface](game.js) and [multiplayer controller](zama/browser.mjs) display the city, synchronize the room and collect orders.
- [Deployment record](zama/sepolia.json) and [Sepolia transaction](https://sepolia.etherscan.io/tx/0xccc08ebeb98d8824848561770f767f13202fb09ca7a9adecb2564ed1798c9c79) identify the active contract. The browser checks the deployed code against the expected runtime hash before connecting a signer.
- [Contract and gameplay tests](zama/test/) cover proof verification, privacy permissions, emergency decisions, timeouts and a five-night win.

## Credits

[Art direction and production notes](design/game-art.md) document the underground city. The interface uses [Barlow](assets/OFL.txt) and [Barlow Condensed](assets/condensed-OFL.txt) under the SIL Open Font License. The game synthesizes an adaptation of bars 1–11 of J. S. Bach’s Prelude in C major, BWV 846, from the [1866 Bach-Gesellschaft edition edited by Franz Kroll](https://imslp.org/wiki/Prelude_and_Fugue_in_C_major%2C_BWV_846_%28Bach%2C_Johann_Sebastian%29).
