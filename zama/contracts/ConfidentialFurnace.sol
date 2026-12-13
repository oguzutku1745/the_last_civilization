// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.28;

import {FHE, ebool, euint8, externalEbool, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// Five-night furnace challenge. Public membership, timing and nightly heat.
/// The contract never grants public decryption of a contribution or reserve.
contract ConfidentialFurnace is ZamaEthereumConfig {
    enum Phase { Missing, Planning, AwaitingProof, Finished }

    struct District {
        address governor; // zero denotes an automated district
        euint8 reserve;
        ebool unused;
        ebool eligible;
        uint8 sentOn;
    }
    struct Winter {
        Phase phase;
        uint8 night;
        uint8 integrity;
        uint8 humans;
        uint8 submitted;
        uint64 deadline;
        euint8 total;
        ebool outcome;
        District[6] seats;
    }
    uint256 public count;
    mapping(uint256 => Winter) private winters;

    error InvalidCouncil();
    error WrongPhase();
    error WrongNight();
    error NotGovernor();
    error AlreadySent();
    error TooEarly();
    error MissingInputProof();

    event Opened(uint256 indexed id, address indexed creator, uint8 humans);
    event Dispatched(uint256 indexed id, uint8 indexed night, address indexed governor);
    event ProofNeeded(uint256 indexed id, uint8 indexed night, bytes32 handle);
    event NightVerified(uint256 indexed id, uint8 indexed night, bool steady, uint8 integrity);

    function open(address[] calldata guests) external returns (uint256 id) {
        if (guests.length > 5) revert InvalidCouncil();
        id = ++count;
        Winter storage w = winters[id];
        w.humans = uint8(guests.length + 1);
        w.integrity = 3;
        for (uint8 i; i < 6; ++i) {
            District storage d = w.seats[i];
            if (i < w.humans) {
                address player = i == 0 ? msg.sender : guests[i-1];
                if (player == address(0) || player == address(this)) revert InvalidCouncil();
                for (uint8 j; j < i; ++j) {
                    if (w.seats[j].governor == player) revert InvalidCouncil();
                }
                d.governor = player;
                d.unused = FHE.asEbool(true);
            }
            d.reserve = FHE.asEuint8(12);
            _keep(d);
        }
        _planning(w);
        emit Opened(id, msg.sender, w.humans);
    }

    function _planning(Winter storage w) private {
        ++w.night;
        w.phase = Phase.Planning;
        w.deadline = uint64(block.timestamp + 15 minutes);
        w.submitted = 0;
        w.total = FHE.asEuint8(0);
        FHE.allowThis(w.total);
        w.outcome = ebool.wrap(bytes32(0));
    }

    function _keep(District storage d) private {
        FHE.allowThis(d.reserve);
        if (d.governor != address(0)) {
            FHE.allow(d.reserve, d.governor);
            FHE.allowThis(d.unused);
            FHE.allow(d.unused, d.governor);
        }
    }

    function status(uint256 id) external view returns (
        Phase phase, uint8 night, uint8 integrity, uint8 humans, uint8 submitted,
        uint64 deadline, bytes32 outcome
    ) {
        Winter storage w = winters[id];
        return (w.phase, w.night, w.integrity, w.humans, w.submitted, w.deadline, ebool.unwrap(w.outcome));
    }

    function district(uint256 id, uint8 seat) external view returns (
        address governor, uint8 sentOn, bytes32 reserve, bytes32 unused
    ) {
        District storage d = winters[id].seats[seat];
        return (d.governor, d.sentOn, euint8.unwrap(d.reserve), ebool.unwrap(d.unused));
    }

    function dispatch(uint256 id, uint8 night, uint8 seat, externalEuint8 amount,
        externalEbool pledge, bytes calldata inputProof) external {
        Winter storage w = winters[id];
        if (w.phase != Phase.Planning) revert WrongPhase();
        if (night != w.night) revert WrongNight();
        if (seat >= w.humans) revert NotGovernor();
        District storage d = w.seats[seat];
        if (msg.sender != d.governor) revert NotGovernor();
        if (d.sentOn == night) revert AlreadySent();
        if (inputProof.length == 0) revert MissingInputProof();

        euint8 base = FHE.min(FHE.min(FHE.fromExternal(amount, inputProof), 4), d.reserve);
        ebool offer = FHE.and(d.unused, FHE.fromExternal(pledge, inputProof));
        // A pledge is spent on that night even when sufficient heat arrives.
        d.eligible = FHE.and(offer, FHE.and(FHE.lt(base, 4), FHE.gt(d.reserve, base)));
        FHE.allowThis(d.eligible);
        d.unused = FHE.and(d.unused, FHE.not(offer));
        d.reserve = FHE.sub(d.reserve, base);
        FHE.allowThis(d.reserve);
        FHE.allowThis(d.unused);
        w.total = FHE.add(w.total, base);
        FHE.allowThis(w.total);
        d.sentOn = night;
        ++w.submitted;
        emit Dispatched(id, night, msg.sender);
        if (w.submitted == w.humans) _resolve(id, w);
    }

    /// Missing wallets abstain. A timeout never spends their reserves or reuses old pledges.
    function closeAfterTimeout(uint256 id) external {
        Winter storage w = winters[id];
        if (w.phase != Phase.Planning) revert WrongPhase();
        if (block.timestamp < w.deadline) revert TooEarly();
        _resolve(id, w);
    }

    function _resolve(uint256 id, Winter storage w) private {
        euint8 total = w.total;
        for (uint8 i = w.humans; i < 6; ++i) {
            District storage bot = w.seats[i];
            // Two encrypted coin flips give 1, 2 or 3 cells, limited by persistent reserves.
            euint8 plan = FHE.add(FHE.add(FHE.randEuint8(2), FHE.randEuint8(2)), 1);
            euint8 gift = FHE.min(plan, bot.reserve);
            bot.reserve = FHE.sub(bot.reserve, gift);
            FHE.allowThis(bot.reserve);
            total = FHE.add(total, gift);
        }
        for (uint8 j; j < w.humans; ++j) {
            District storage d = w.seats[(j + w.night - 1) % w.humans];
            if (d.sentOn != w.night) continue;
            ebool draw = FHE.and(d.eligible, FHE.lt(total, 9 + w.night));
            euint8 extra = FHE.asEuint8(draw);
            d.reserve = FHE.sub(d.reserve, extra);
            _keep(d);
            total = FHE.add(total, extra);
        }
        w.outcome = FHE.ge(total, 9 + w.night);
        w.phase = Phase.AwaitingProof;
        FHE.makePubliclyDecryptable(w.outcome);
        emit ProofNeeded(id, w.night, ebool.unwrap(w.outcome));
    }

    /// Anyone can relay the single verified result. Never accept a client-calculated winner.
    function finalize(uint256 id, uint8 night, bool steady, bytes calldata proof) external {
        Winter storage w = winters[id];
        if (w.phase != Phase.AwaitingProof) revert WrongPhase();
        if (night != w.night) revert WrongNight();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(w.outcome);
        FHE.checkSignatures(handles, abi.encode(steady), proof);
        if (!steady) --w.integrity;
        emit NightVerified(id, night, steady, w.integrity);
        if (w.integrity == 0 || night == 5) w.phase = Phase.Finished;
        else _planning(w);
    }
}
