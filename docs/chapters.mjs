// Each entry has a route, title, lead and linkable sections. Shared by the pages and search index.
export const repo='https://github.com/oguzutku1745/the_last_civilization';
export const contract=repo+'/blob/main/zama/contracts/ConfidentialFurnace.sol';
export const route=slug=>'/docs/'+(slug?slug+'/':'');
const link=(slug,text,anchor='')=>`<a href="${route(slug)}${anchor}">${text}</a>`;
const note=(title,body)=>`<aside class="note"><strong>${title}</strong><p>${body}</p></aside>`;
const table=(headers,rows)=>`<div class="table"><table><thead><tr>${headers.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(([name,...rest])=>'<tr><th scope="row">'+name+'</th>'+rest.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const chapter=(slug,group,title,lead,sections,media='')=>({slug,group,title,lead,sections,media});
const example=`
<div class="exercise" data-example>
  <div class="example-top"><strong>Night one</strong><span>Example · 10 cells needed</span></div>
  <p>Imagine the districts have sent eight cells between them. You hold the only pledge. Nobody else sends emergency fuel.</p>
  <fieldset><legend>Your emergency order</legend>
  <div class="choices">${[0,1,2].map(n=>`<label><input type="radio" name="aid" value="${n}" ${n===1?'checked':''}><span>${['Hold back','Send 1 cell','Send 2 cells'][n]}</span></label>`).join('')}</div></fieldset>
  <div class="cells" aria-hidden="true">${'<i></i>'.repeat(10)}</div>
  <output aria-live="polite">With one extra cell and your pledge, supply reaches ten. The furnace holds.</output>
</div>`;

export function chapters(deployment){
  return [
    chapter('', 'Overview', 'The Last Civilization',
      'Six districts. Five nights. One furnace. Lead an underground settlement through winter, knowing who has sent fuel but never quite sure how much they gave.',[
      ['the-dilemma','The last governor to act',`
        <p>Tonight the furnace needs ten cells. The other five governors have locked their orders. You have three cells to spare. How many do you send?</p>
        <p>If you could see the running total, you could wait for everyone else and pay the difference. Here, the contract adds the shipments while they stay encrypted. You’ll have to decide how much you trust the others.</p>
        <p>${link('privacy','See what each governor can learn')} or ${link('furnace','try a pledge decision','#worked-example')}.</p>`],
      ['first-winter','Your first winter',`
        <ol><li><strong>Choose your council.</strong> Lead the Seed Vault alongside five computer governors, or invite up to five friends to take seats.</li>
        <li><strong>Prepare for nightfall.</strong> Work two shifts, trade for supplies and decide what to send to the furnace.</li>
        <li><strong>Read the risk assessment.</strong> If fuel runs short, make one more private decision. Then verify the result and count your remaining supplies.</li></ol>
        ${note('First time here?',`Follow the ${link('quick-start','quick start')} for a complete first night, from claiming a district to reading your receipt.`)}`],
      ['survival','What counts as a win?',`
        <p>Keep the furnace and the Seed Vault running for five nights. To earn <strong>A New Dawn</strong>, all six districts must survive, and the Vault must finish with at least two energy, 20 people and 50 morale after upkeep.</p>
        <p>It’s possible to keep everyone warm and still lose the seeds. Read about ${link('survival','the five endings','#endings')}.</p>`]
    ],'map'),

    chapter('quick-start','Play','Quick start','Start a winter on Ethereum Sepolia, take your first two shifts and see what the city learns when the orders lock.',[
      ['wallet','Before you start',`
        <p>Open the <a href="/">game</a> in a browser with an Ethereum wallet. Select <strong>Ethereum Sepolia</strong> and use a test account funded with Sepolia ETH for transaction fees. You can read this guide without connecting a wallet.</p>
        <p>Creating a winter is a transaction. Reading your inventory requires a separate signed authorization for private decryption. Review the network, contract and request in your wallet. Stop if your wallet shows a security warning.</p>`],
      ['choose','Choose your seat',`
        <p>For a solo session, select <strong>Begin winter</strong>. You take the Seed Vault and five computer governors fill the city. To play with friends, follow ${link('multiplayer','the room guide')} before starting.</p>
        <p>Bookmark the winter URL. Your wallet controls your seat, and the number in the link identifies the game.</p>`],
      ['shifts','Work your first day',`
        <p>You start with 12 energy, 10 food, 10 water and 6 materials. Try <strong>Run dynamo</strong> to turn two materials into four energy. Then <strong>Insulate vault</strong> with the remaining four materials to save one energy every night.</p>
        <p>That leaves you with 16 energy and no materials. Open <strong>Council</strong> to check on your neighbors or <strong>Trade</strong> to replenish your stock. Both actions are optional.</p>`],
      ['dispatch','Seal your first order',`
        <p>Open <strong>Furnace</strong>. Night one needs ten energy across the city. Try sending two and decide whether to reserve a third as a conditional pledge. Review your remaining energy, then choose <strong>Encrypt &amp; dispatch</strong>. This closes your daytime actions.</p>
        <p>When all orders are in, one governor selects <strong>Verify risk</strong>. If the city is short, seal an emergency order, even if your choice is to hold back. See ${link('furnace','how the furnace resolves pledges')}.</p>`],
      ['receipt','Read the result',`
        <p>Select <strong>Verify night</strong> once the final result is ready. Any one governor can do this for the group. Your receipt shows your shipment, any emergency fuel and whether the pledge was drawn. Compare your losses with the city census before starting day two.</p>`]
    ]),

    chapter('multiplayer','Play','Multiplayer rooms','One governor hosts the winter. Each friend takes a different district from their own device, and computer governors fill the open seats.',[
      ['host','Host a room',`
        <ol><li>Choose <strong>Create online room</strong>. The host occupies the Seed Vault.</li><li>Select <strong>Copy link</strong> and send the invitation to your group.</li><li>Check the roster before choosing <strong>Start winter</strong>. Once the winter starts, no new wallets can join.</li></ol>
        ${note('Public lobby','Anyone can claim an open seat before the host starts. The link identifies the room and does not guarantee a private invitation.')}`],
      ['guest','Join a friend',`
        <p>Open the invitation in a wallet-enabled browser, select <strong>Open winter</strong> and choose <strong>Claim district</strong>. Seats fill in order from the Power Station to the Infirmary. Each wallet can occupy one seat per winter.</p>
        <p>Governors plan simultaneously. Check the roster for locked orders. Once a player dispatches, they can no longer work or accept a swap that day.</p>`],
      ['deadlines','When a player is away',`
        ${table(['Phase','Time','What happens'],[
          ['Planning','15 minutes','After the deadline, anyone can close missing seats. A skipped governor sends zero and still pays upkeep.'],
          ['Emergency','5 minutes','Only initial participants can reply. After the deadline, anyone can close the phase. Missing replies send no extra fuel.']
        ])}
        <p>Both phases close early when all required decisions arrive. A deadline makes a closing transaction available. The chain needs someone to submit it.</p>`],
      ['resume','Resume a winter',`
        <p>Reopen the original invite or saved winter link and reconnect with the same wallet. You may need to authorize another private read. A confirmed shipment stays sealed through a reload.</p>
        <p>If the wallet changed or a transaction appears delayed, follow the ${link('network','connection checklist','#troubleshooting')}.</p>`]
    ]),

    chapter('districts','Play','Districts & trade','Every governor manages four resources. Where you sit determines your role in the city and which automated suppliers are available.',[
      ['roster','The six districts',`
        <p>The host always controls the Seed Vault. Joining players take the remaining seats in the order below. An automated governor trades its specialty. A human governor negotiates a direct swap instead.</p>
        ${table(['District','Automated offer','Payment'],[
          ['Seed Vault','Host and seed reserve','—'],['Power Station','5 energy','Materials'],['Foundry','4 materials','Water'],['Greenhouse','6 food','Energy'],['Reservoir','6 water','Food'],['Infirmary','Up to 22 morale','Food']
        ])}`],
      ['council','One radio call',`
        <p>Open <strong>Council</strong> to see population, morale and reported outages. Inspecting a district is free. You can make one call per day.</p>
        <ul><li><strong>Send aid.</strong> Transfer two units to another open district and raise its morale by up to eight.</li><li><strong>Request supplies.</strong> Ask an automated governor for two units. They must have enough to keep a reserve.</li><li><strong>Rally.</strong> Ask a bot to increase its planned shipment by one cell, limited by available energy.</li></ul>`],
      ['swaps','Trading with a player',`
        <p>Offer two units of one resource for two of another. The recipient can accept or decline. Both sides need enough stock when the swap settles. Either player dispatching ends an outstanding proposal.</p>
        <p>The resource types and response are public. The two inventories stay encrypted. A refusal still spends the proposer’s daily trading opportunity.</p>`],
      ['bids','Bidding with a bot',`
        <p>You get one trade per day, separate from your radio call. A bot draws an encrypted minimum price between one and four. Trust can lower the price by one, down to one.</p>
        <p>For example, offer three water for four materials at the Foundry. If the private minimum is two and both sides can afford the exchange, you pay all three water. A failed bid moves no stock.</p>
        <p>${link('privacy','How sealed bids work','#randomness')}</p>`]
    ]),

    chapter('survival','Play','Surviving five nights','A steady furnace can still leave a district hungry. Check the morning bulletin and budget for both the city and your own shelter.',[
      ['work','Two work shifts',`
        <p>Each job consumes one shift. The table shows normal conditions. Weather can change both production and upkeep.</p>
        ${table(['Work order','Cost','Effect'],[
          ['Grow food','2 water, 1 energy','+5 food'],['Recycle water','1 energy','+5 water'],['Run dynamo','2 materials','+4 energy'],['Salvage parts','1 energy','+3 materials'],['Insulate vault','4 materials','Reduce heating by 1 every night'],['Serve hot meals','1 food, 1 water','Up to +14 morale'],['Repair furnace','3 materials','Restore 1 integrity at settlement, once per city']
        ])}`],
      ['weather','Demand and upkeep',`
        <p>Base furnace demand rises from <strong>10 to 14 cells</strong> over five nights. Grid overload adds one to that night’s target. Each active district normally uses three food, two water and one energy after dispatch.</p>
        <p>Deep freeze adds one energy to heating. A burst pipe costs two more water. Double shift consumes one extra food but adds two materials to salvage. Poor light cuts harvests by two, ice melt adds two water to recycling, and a supply cache gives two materials.</p>`],
      ['losses','When supplies run out',`
        <p>The furnace starts with three integrity. A miss costs one integrity, three residents and 12 morale in every active district. Meeting demand restores three morale. Each missing unit of upkeep costs a further two residents and eight morale in the affected district.</p>
        ${note('A hard night','If the furnace misses and you are short two water, your district loses seven people and 28 morale. Zero people or zero morale shuts a district down.')}`],
      ['endings','Five endings',`
        ${table(['Ending','Condition'],[
          ['Blackout','The furnace reaches zero integrity.'],['Empty vault','The Seed Vault shuts down.'],['The sacrifice','The city survives night five but the Vault has fewer than two energy left.'],['The survivors','The seeds are safe, but a district is offline or the Vault falls below 20 people or 50 morale.'],['A new dawn','All six districts survive. The Vault has at least two energy, 20 people and 50 morale after upkeep.']
        ])}`]
    ]),

    chapter('furnace','Play','The furnace','You can send fuel now, save a cell for a conditional pledge, or keep enough in reserve to respond to an emergency.',[
      ['dispatch','Initial dispatch',`
        <p>Choose zero to four energy. Once per winter you can offer one extra cell if needed, within the four-cell limit. Sending three and pledging one is valid. Sending four already fills the shipment.</p>
        <p>Dispatch closes your daytime actions and spends the initial shipment. Offering the pledge uses your opportunity even if the cell stays in storage.</p>`],
      ['risk','One risk assessment',`
        <p>Once all initial shipments are sealed, any governor can select <strong>Verify risk</strong>. The contract checks a signed result for the combined supply. With a target of ten, these are the possible readings.</p>
        ${table(['Reading','Initial fuel','Response'],[
          ['<span class="critical">Critical</span>','0–6','Below 70%. Active bots may also release one spare cell each.'],
          ['<span class="amber">At risk</span>','7–9','At least 70% but below target. Governors decide whether to send more.'],
          ['<span class="stable">Stable</span>','10+','Target met. Skip directly to settlement.']
        ])}
        <p>The lower bound for At risk is 70% of the current target rounded up. If the city needs 12 cells, that threshold rises to nine.</p>`],
      ['emergency','Emergency fuel',`
        <p>When the city falls short and at least one human dispatched, those who dispatched have five minutes to seal one extra order of zero, one or two cells. The risk reading stays fixed. Choosing zero sends an encrypted response just like sending aid.</p>
        <p>Extra fuel is spent even if another player covers the gap. A pledged cell stays reserved. After emergency orders, the contract checks pledges in rotating seat order and draws only enough to cover the remaining shortage.</p>`],
      ['worked-example','When does a pledge get used?',`
        <p>This example shows the numbers so you can see the effect of each choice. In the game you would only see <strong>At risk</strong>.</p>${example}
        <p>When everyone has replied, or the expired emergency has been closed, select <strong>Verify night</strong>. The public result determines city losses. Your receipt also shows your own emergency shipment and whether your pledge fired.</p>`]
    ],'booth'),

    chapter('privacy','Confidentiality','What stays private','The city needs a shared outcome. Each governor needs a private inventory. Fully homomorphic encryption lets the contract compute the first while keeping the second encrypted.',[
      ['visibility','Who can see what?',`
        ${table(['Information','Visibility'],[
          ['Wallet, seat, order timing, job, radio action and swap terms','Public on Sepolia.'],['Balances, insulation, bid outcome, remaining pledge and fuel receipt','The governor can request a private read.'],['Bid amount, bot minimum, individual shipments and exact city total','No public decryption grant.'],['Initial risk','One public category after the first shipments.'],['Heat, repair, shortages, morale and seed threshold','Public settlement outputs. Population changes and the ending are public too.']
        ])}
        <p>Public actions can give clues. Running a dynamo reveals the intention to produce four energy. A shortage can narrow the range of possible balances. Wallet activity is identifiable.</p>`],
      ['inputs','Submitting an encrypted order',`
        <p>The browser encrypts private bids, dispatch amounts, pledge choices and emergency orders with the Zama Relayer SDK. The relayer receives the ciphertext and input proof along with request metadata, including the wallet, chain and contract.</p>
        <p>The contract imports verified inputs with <code>FHE.fromExternal</code>. It caps the order against encrypted stock, updates balances and adds shipments without opening the amounts.</p>`],
      ['reads','Reading your inventory',`
        <p>The contract grants the governor access to their personal ciphertexts. Your wallet signs a request that binds a temporary public key to the contract. The response is encrypted for that key. The browser keeps the corresponding secret in memory and decrypts the result.</p>
        <p>Reloading may require a new authorization. The private key used by the wallet to sign never needs to be entered into the game.</p>`],
      ['randomness','Encrypted randomness',`
        <p>Empty seats are assigned in a fixed order. The bot decisions use <code>FHE.randEuint8</code>. Two encrypted coin flips plus one give an initial plan of one, two or three cells. A rally adds one. Stock limits the shipment.</p>
        <p>For trades, a separate draw sets the minimum price. In a Critical emergency, a bot can release zero or one extra cell if it can keep two for heating. These draws feed the encrypted calculations directly.</p>`]
    ]),

    chapter('verification','Confidentiality','Verifying a night','Two signed results move the city through a night. Any governor can relay them, and the contract checks both before it applies the outcome.',[
      ['assessment','Verify risk',`
        <p>The contract compares the encrypted supply with the 70% threshold and the full target. It combines the two encrypted answers into one category and grants public decryption to that category.</p>
        <p>The client requests a signed decryption from the relayer. <code>verifyRisk</code> checks the proof against the stored ciphertext handle for this phase and night. A successful call emits <code>Assessed</code>. Emergency contributions cannot trigger a second reading.</p>`],
      ['night','Verify night',`
        <p>After pledges and upkeep, the contract authorizes the public outputs needed for settlement. These include the heat result, repair result, seed threshold, and six pairs of shortage and morale values.</p>
        <p>The client requests each distinct handle once. <code>finalize</code> reconstructs the same order and uses <code>FHE.checkSignatures</code> to check the returned values. It applies the verified results, emits <code>NightVerified</code> and advances the day or ends the game.</p>`],
      ['inspect','Check a receipt',`
        <ol><li>Open your confirmed transaction in the Sepolia explorer and compare its destination with the ${link('network','deployment record')}.</li>
        <li>For the initial assessment, look for the <code>Assessed</code> event. For settlement, look for <code>NightVerified</code>. Both include the winter number and night.</li>
        <li>Compare the public outcome with the report in the game. Your individual shipment and pledge receipt require your own wallet.</li></ol>
        <p>See the <a href="${contract}">Solidity implementation</a> and the <a href="${repo}/blob/main/zama/test/furnace.js">tests for altered proofs, repeated submissions and timeouts</a>.</p>`]
    ]),

    chapter('network','Reference','Network & wallet','The game runs on Ethereum Sepolia. Each governor uses a wallet to control one seat per winter.',[
      ['deployment','Deployment record',`
        ${table(['Field','Value'],[
          ['Network','Ethereum Sepolia · '+deployment.chainId],
          ['Contract','<a class="address" href="https://sepolia.etherscan.io/address/'+deployment.address+'">'+deployment.address+'</a>'],
          ['Deployment','<a href="https://sepolia.etherscan.io/tx/'+deployment.transaction+'">Transaction in block '+deployment.block.toLocaleString('en-US')+'</a>'],
          ['Runtime hash','<code class="address">'+deployment.runtimeHash+'</code>']
        ])}
        <p>Before connecting a signer, the browser checks that the contract code at this address matches the expected runtime hash.</p>`],
      ['fees','Signatures and fees',`
        <p>Creating a room, claiming a seat and submitting orders are transactions that cost Sepolia test ETH. Each risk assessment and final settlement requires one verification transaction for the whole city. Fees and confirmation times vary.</p>
        <p>A private inventory read asks for a typed signature. Check the contract and network. You do not need to deploy a contract or enter a recovery phrase to play.</p>`],
      ['troubleshooting','If you cannot continue',`
        <ul><li><strong>Wallet warning.</strong> Pause before connecting or signing. Use the wallet provider’s review process if the site is flagged.</li>
        <li><strong>Wrong network.</strong> Select Ethereum Sepolia, then reopen the winter with the wallet that claimed your seat.</li>
        <li><strong>Waiting on other orders.</strong> Check the roster and the deadlines in the ${link('multiplayer','room guide','#deadlines')}.</li>
        <li><strong>Proof pending.</strong> Allow time for the relayer. Refresh the city and check your wallet activity before retrying.</li>
        <li><strong>Winter not found.</strong> Check the link and contract address. Winter numbers belong to a specific deployment.</li></ul>`]
    ]),

    chapter('architecture','Reference','Architecture','The browser renders the city. The Sepolia contract enforces the rules. The Zama protocol handles encrypted operations and authorized decryption.',[
      ['components','Components',`
        ${table(['Component','Responsibility'],[
          ['<a href="'+repo+'/blob/main/zama/browser.mjs">Room controller</a>','Tracks the connected seat, polls the contract and presents the current phase.'],
          ['<a href="'+repo+'/blob/main/zama/client.mjs">Wallet client</a>','Encrypts orders, submits transactions and obtains authorized results.'],
          ['<a href="'+repo+'/blob/main/zama/view.mjs">City view</a>','Combines a public snapshot with the governor’s decrypted fields.'],
          ['<a href="'+contract+'">ConfidentialFurnace</a>','Keeps the six districts, checks permissions, computes risk and settles each night.']
        ])}`],
      ['api','Contract calls',`
        ${table(['Stage','Functions'],[
          ['Seats','<code>open</code>, <code>join</code>, <code>begin</code>'],['Snapshot','<code>city</code> returns public fields and encrypted handles.'],
          ['Daytime','<code>work</code>, <code>contact</code>, <code>trade</code>, <code>propose</code>, <code>respond</code>'],
          ['Initial orders','<code>dispatch</code>, <code>closeAfterTimeout</code>'],['Assessment','<code>verifyRisk</code>'],['Emergency','<code>reinforce</code>, <code>closeEmergency</code>'],['Settlement','<code>finalize</code>']
        ])}
        <p>The state machine checks phase, night and seat for each order. Only the matching wallet can spend a district’s actions. Proof submission and closing expired phases are permissionless.</p>`],
      ['review','Review the implementation',`
        <p>Start with the <a href="${repo}/blob/main/zama/test/loop.js">five-night walkthrough</a> for a six-wallet victory. The <a href="${repo}/blob/main/zama/test/client.js">client tests</a> trace inventory changes through aid and trades. The <a href="${repo}/blob/main/zama/test/furnace.js">contract tests</a> cover decryption permissions and risk thresholds.</p>
        <p>The tests simulate FHE operations. For the deployed version, compare the ${link('network','network record')} with the <a href="${repo}/blob/main/zama/sepolia.json">pinned deployment</a>.</p>`]
    ])
  ];
}
