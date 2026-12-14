# The Last Civilization

**This project is not audited, endorsed or operated by Zama. Use at your own risk.**

Six districts share one furnace. Run the Seed Vault alone with five computer governors, or share a room link with up to five friends.

[Play The Last Civilization on Sepolia](https://the-last-civilization-game.vercel.app) in a browser with an Ethereum wallet and Sepolia test ETH. **Begin winter** starts solo play. To play with friends, choose **Create online room** and share the invite before starting. Lobby seats are public.

## The furnace decision

Every night, each governor seals a private shipment. Once the orders lock, **Verify risk** reveals a single assessment. If supply falls short, governors have five minutes to privately send 0–2 extra cells. Pledges are drawn last. **Verify night** settles the city and shows your private receipt. See the [rules and privacy boundaries](zama/README.md#what-changes-during-a-day).

## Run locally

Use Node 22 or newer. From the repository root run

```sh
npm ci --prefix zama
npm --prefix zama start
```

Open [the local city](http://127.0.0.1:4173). For invites across devices use the public site above. Each onchain order costs test ETH.

The main server uses the deployed [ConfidentialFurnace contract](https://sepolia.etherscan.io/address/0x41742530216560D6Cd046c47f4B2c19cf1dE89b0) by default. It checks the compiled runtime hash against [the deployment record](zama/sepolia.json). The browser checks the onchain runtime before connecting a signer. No deployer key is needed to play.

For wallet-free development, `npm --prefix zama run dev` starts the [local Hardhat mock](http://127.0.0.1:4174). Its test process sees clear orders. See [Zama setup and privacy](zama/README.md) for what players, the relayer and the public can observe.

## Production deployment

The [Vercel project](https://vercel.com/oguzutku1745s-projects/the-last-civilization) uses a static export. It serves the Sepolia browser client, compiled contract interface, images, fonts, licenses and Zama SDK. The browser connects to the wallet and Zama directly. Room links carry the onchain winter ID. The site runs independently of the local server.

After installing dependencies, run `npm --prefix zama run build:site`. This checks the pinned runtime and stages only public files under `.deploy/the-last-civilization`. Use the Vercel CLI with access to the project. On a new checkout link the generated directory once, then publish from that directory after each build.

```sh
npx vercel@69.1.0 link --cwd .deploy/the-last-civilization --scope oguzutku1745s-projects --project the-last-civilization --yes
npx vercel@69.1.0 deploy --cwd .deploy/the-last-civilization --scope oguzutku1745s-projects --prod --yes
```

This deployment is manual. Pushing to GitHub alone leaves the live site unchanged.

## Offline build and plaintext development server

The [standalone HTML](dist/The-Last-Civilization.html) and direct [index.html](index.html) support offline play and browser saves. They use the JavaScript simulation. The instructions below describe that simulation and the original development server without a contract address. These builds do not provide cryptographic privacy.

Run `node server.mjs --plaintext` with Node 22 or newer and open [the local game](http://127.0.0.1:4173). The standalone HTML keeps solo and pass-and-play only. Invite rooms need the Node server.

1. Choose **Create online room**, enter a display name and copy the invite. Each friend opens it in a separate browser profile or device before the host starts. Open seats become computer governors.
2. Players work simultaneously. One direct trade at a time pauses orders until the recipient accepts, declines or the 45-second offer expires. The server settles the furnace once all active humans lock their decisions. Select **Ready for tomorrow** after the report.
3. Reopen the link with the same browser and site storage to reclaim a seat. After 45 seconds without contact, a relief governor can finish an absent player's turn. Rooms expire after two hours with nobody connected.

For deployment, run one persistent Node process at the site root with `HOST=0.0.0.0` and the platform's `PORT` behind HTTPS. Generate invites from the public origin. A loopback link works only on the host computer. Rooms are held in memory and disappear on restart. The server sees all game data and only sends each player their own view. Invite rooms currently use the plaintext game engine.

## One city, six districts

Choose **1** human player for solo or **2–6** for local pass-and-play. Player 1 operates the Seed Vault. Players 2–6 take the Power Station, Foundry, Greenhouse, Reservoir and Infirmary in that order. Computer governors fill unused seats. The logo returns to the main menu.

All six districts have populations, morale and private stocks. They pay upkeep and suffer shared furnace failures. Every day, automated districts produce their specialty, prioritize local needs, upgrade insulation or barter with other governors. Some can request help. When a district shuts down, it stops trading and contributing. Losing the vault or all three furnace segments ends the game.

Survive five nights with all six districts online and at least 2 energy, 20 people and 50 morale in the Seed Vault for **A New Dawn**.

## A turn

1. Read the weather bulletin. The upkeep line shows the supplies your district will consume tonight. Spend two shifts on work. Repeating jobs is allowed. Undo reverses the most recent shift before a council action, trade, dispatch or reload.
2. Select a room or open **Council**. View population, morale and urgent requests. Spend one optional radio action to send 2 supplies, request 2 spare units from a computer governor or rally one to boost its fuel order. Aid improves morale and builds trust.
3. **Trade** is separate from radio. You have one offer per day. Pay your offer if accepted. A refused bid also uses your opportunity. Computers have hidden minimum prices. Humans can exchange two units for two with the other player's consent. Pass the screen for approval. A locked furnace order always takes priority.
4. **Furnace** estimates the combined supply from the other districts without displaying individual orders. In pass-and-play, open orders make this estimate less precise. Choose 0–4 energy. Once per winter you may offer an extra cell if needed, up to four total. Committing the pledge spends the opportunity even if unused.
5. Lock your decision and pass the device. After the last turn, fuel is taken and any necessary pledges are drawn in rotating order. All districts then consume their supplies. A furnace miss costs each active district 3 people and 12 morale and the city 1 integrity. A missing unit of upkeep costs 2 people and 8 morale. The council has one repair per winter costing a shift and 3 materials.

The winter log reports events and previous actions. Replay keeps the same initial conditions while a new winter rolls new ones.

## Audio and movement

The title screen and cutaway have a canvas layer with moving workers, a freight lift, snow, sparks and warning lights. System reduced motion preferences disable the animation. Background music begins on interaction. The music note and speaker control music and effects separately.

The loop is a Web Audio performance of an adaptation of bars 1–11 of J. S. Bach’s Prelude in C major, BWV 846. It uses a slower tempo, a lower register and synthesized keys. The reference score is [Franz Kroll, Bach-Gesellschaft XIV, Breitkopf und Härtel, Leipzig, 1866](https://imslp.org/wiki/Prelude_and_Fugue_in_C_major%2C_BWV_846_%28Bach%2C_Johann_Sebastian%29). No recorded performance is bundled.

## Development

- `engine.js` contains the rules. `create(seed, players)` starts a run, `act(state, order)` returns a new snapshot, and `view(state)` returns the interface data. The local handoff hides the last player's screen. Local storage remains inspectable. Local play works without a server. Invite rooms use the same rules through `rooms.mjs`, `server.mjs` and `online.js`.
- `game.js` handles controls and persistence. `atmosphere.js` handles audio and animation. `style.css` handles layout. The earlier council experiment and storyboard remain separate.
- Run `node --test game.test.mjs rooms.test.mjs` to check the rules, including 500 solo and 300 multiplayer simulations. Run `node build.mjs` to rebuild the offline file. No dependencies are required.
- [Art direction and generation notes](design/game-art.md). Barlow and Barlow Condensed use the SIL Open Font License in the assets folder.
