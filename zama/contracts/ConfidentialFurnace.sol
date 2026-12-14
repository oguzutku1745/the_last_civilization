// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.28;

import {FHE, ebool, euint8, externalEbool, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// The six districts share one city for five nights. Seat zero runs the Seed Vault.
/// Resource indices are energy, food, water, materials. Slot four holds daytime morale.
contract ConfidentialFurnace is ZamaEthereumConfig {
    enum Phase { Missing, Planning, AwaitingProof, Finished, Lobby, AwaitingRisk, Emergency }
    enum Risk { Unknown, Critical, AtRisk, Stable }
    enum Ending { None, Blackout, Deserted, Sacrifice, Survivors, Dawn }
    enum Job { Grow, Filter, Power, Recover, Insulate, Rest, Repair }
    enum Call { Give, Ask, Rally }
    struct District {
        address governor;
        uint8 sentOn;
        uint8 respondedOn;
        euint8 reinforcement;
        uint8 people;
        uint8 morale;
        uint8 lost;
        uint8 shortfall;
        uint8 shifts;
        uint8 contact;
        uint8 trade;
        uint8 give;
        uint8 take;
        bool rallied;
        bool pending;
        euint8[5] stock;
        ebool unused;
        ebool eligible;
        euint8 shipment;
        ebool offered;
        ebool drawn;
        ebool insulated;
        ebool accepted;
        ebool delivered;
        ebool trust;
    }
    struct Winter {
        Phase phase;
        Ending ending;
        uint8 night;
        uint8 integrity;
        uint8 humans;
        uint8 submitted;
        uint8 replies;
        Risk[5] risks;
        bytes32 riskHandle;
        uint8 required;
        uint8 weather;
        uint8 distress;
        uint8 repairer;
        bool repaired;
        uint64 deadline;
        euint8 total;
        ebool repair;
        bytes32[15] results;
        uint8[5] history;
        uint8[5] forecasts;
        District[6] seats;
    }
    uint256 public count;
    mapping(uint256 => Winter) private winters;

    event Opened(uint256 indexed id, address indexed creator);
    event Dispatched(uint256 indexed id, uint8 indexed night, address indexed governor);
    event Assessed(uint256 indexed id, uint8 indexed night, Risk risk);
    event NightVerified(uint256 indexed id, uint8 indexed night, bool steady, uint8 integrity);

    function open(bool lobby) external returns (uint256 id) {
        id = ++count;
        Winter storage w = winters[id];
        w.humans = 1;
        w.seats[0].governor = msg.sender;
        w.integrity = 3;
        w.phase = Phase.Lobby;
        if (!lobby) _start(id, w);
        emit Opened(id, msg.sender);
    }
    function join(uint256 id) external {
        Winter storage w = winters[id];
        require(w.phase == Phase.Lobby && w.humans < 6);
        for (uint8 i; i < w.humans; ++i) require(w.seats[i].governor != msg.sender);
        w.seats[w.humans++].governor = msg.sender;
    }
    function begin(uint256 id) external {
        Winter storage w = winters[id];
        require(w.phase == Phase.Lobby && w.seats[0].governor == msg.sender);
        _start(id, w);
    }
    function _start(uint256 id, Winter storage w) private {
        for (uint8 i; i < 6; ++i) {
            District storage d = w.seats[i];
            d.people = 30;
            d.morale = 80;
            _set(d, 0, FHE.asEuint8(i < w.humans ? 12 : 7));
            _set(d, 1, FHE.asEuint8(i < w.humans ? 10 : 4));
            _set(d, 2, FHE.asEuint8(i < w.humans ? 10 : 4));
            _set(d, 3, FHE.asEuint8(i < w.humans ? 6 : 3));
            d.unused = _own(d, FHE.asEbool(true));
            d.insulated = _own(d, FHE.asEbool(false));
            d.trust = _own(d, FHE.asEbool(false));
        }
        // Public forecast without replacement. First frost is always day one.
        for (uint8 n = 1; n < 5; ++n) w.forecasts[n] = uint8((id + 3*n) % 7 + 1);
        _planning(id,w);
    }
    function _own(District storage d, ebool value) private returns (ebool) {
        FHE.allowThis(value);
        if (d.governor != address(0)) FHE.allow(value,d.governor);
        return value;
    }
    function _set(District storage d, uint8 k, euint8 value) private {
        d.stock[k] = value;
        FHE.allowThis(value);
        if (d.governor != address(0)) FHE.allow(value,d.governor);
    }
    function _alive(District storage d) private view returns (bool) {
        return d.people > 0 && d.morale > 0;
    }
    function _planning(uint256 id, Winter storage w) private {
        ++w.night;
        w.phase = Phase.Planning;
        w.deadline = uint64(block.timestamp + 15 minutes);
        w.submitted = 0;
        w.replies = 0;
        w.riskHandle = bytes32(0);
        w.required = 0;
        w.repairer = 0;
        w.total = FHE.asEuint8(0);
        FHE.allowThis(w.total);
        w.weather = w.forecasts[w.night-1];
        w.distress = uint8((id+w.night)%5+1);
        for (uint8 i; i < 6; ++i) {
            District storage d = w.seats[i];
            d.pending = false;
            d.trade = 0;
            d.contact = 0;
            d.shifts = 2;
            d.rallied = false;
            if (!_alive(d)) continue;
            _set(d,4,FHE.asEuint8(d.morale));
            if (w.weather == 7) _set(d,3,FHE.add(d.stock[3],2));
            if (i < w.humans) { ++w.required; continue; }
            // Automated day shift and specialty production. One workshop loses supplies.
            _set(d,0,FHE.add(d.stock[0],i == 1 ? 7 : 3));
            _set(d,1,i == w.distress && i == 4 ? FHE.asEuint8(1) : FHE.add(d.stock[1],i == 3 ? 9 : 3));
            _set(d,2,i == w.distress && i != 4 ? FHE.asEuint8(0) : FHE.add(d.stock[2],i == 4 ? 8 : 2));
            _set(d,3,FHE.add(d.stock[3],i == 2 ? 5 : 1));
        }
    }

    // One coherent RPC read. Encrypted fields here are handles, never clear values.
    function city(uint256 id) external view returns (Winter memory) { return winters[id]; }

    function _actor(Winter storage w, uint8 night, uint8 seat) private view returns (District storage d) {
        require(w.phase == Phase.Planning && w.night == night && seat < w.humans);
        d = w.seats[seat];
        require(d.governor == msg.sender && d.sentOn != night && _alive(d));
    }
    function _amount(ebool ok, uint8 n) private returns (euint8) {
        return FHE.select(ok,FHE.asEuint8(n),FHE.asEuint8(0));
    }
    function _gain(District storage d, uint8 k, euint8 n) private {
        euint8 sum = FHE.add(d.stock[k],n);
        _set(d,k,k == 4 ? FHE.min(sum,100) : sum);
    }
    function _pay(District storage d, uint8 k, euint8 n) private {
        _set(d,k,FHE.sub(d.stock[k],n));
    }
    // Invalid private costs consume the action but confer no benefit.
    function work(uint256 id, uint8 night, uint8 seat, Job job) external {
        Winter storage w = winters[id];
        District storage d = _actor(w,night,seat);
        require(d.shifts > 0);
        --d.shifts;
        uint8 k = job == Job.Rest ? 1 : job == Job.Grow || job == Job.Filter || job == Job.Recover ? 0 : 3;
        uint8 n = job == Job.Power ? 2 : job == Job.Insulate ? 4 : job == Job.Repair ? 3 : 1;
        ebool ok = FHE.ge(d.stock[k],n);
        if (job == Job.Insulate) ok = FHE.and(ok,FHE.not(d.insulated));
        if (job == Job.Grow || job == Job.Rest) {
            uint8 water = job == Job.Grow ? 2 : 1;
            ok = FHE.and(ok,FHE.ge(d.stock[2],water));
            _pay(d,2,_amount(ok,water));
        }
        _pay(d,k,_amount(ok,n));
        if (job == Job.Grow) _gain(d,1,_amount(ok,w.weather == 4 ? 3 : 5));
        if (job == Job.Filter) _gain(d,2,_amount(ok,w.weather == 5 ? 7 : 5));
        if (job == Job.Power) _gain(d,0,_amount(ok,4));
        if (job == Job.Recover) _gain(d,3,_amount(ok,w.weather == 3 ? 5 : 3));
        if (job == Job.Insulate) d.insulated = _own(d,FHE.or(d.insulated,ok));
        if (job == Job.Rest) _gain(d,4,_amount(ok,14));
        if (job == Job.Repair) {
            require(!w.repaired && w.integrity < 3 && w.repairer == 0);
            w.repairer = seat+1;
            w.repair = ok;
            FHE.allowThis(ok);
        }
    }
    function _transfer(District storage a, District storage b, uint8 k, euint8 n) private {
        _pay(a,k,n);
        _gain(b,k,n);
    }
    function contact(uint256 id, uint8 night, uint8 seat, uint8 peer, Call kind, uint8 k) external {
        Winter storage w = winters[id];
        District storage a = _actor(w,night,seat);
        District storage b = w.seats[peer];
        require(a.contact == 0 && seat != peer && _alive(b) && b.sentOn != night && k < 4);
        a.contact = peer+1;
        ebool ok;
        if (kind == Call.Give) {
            ok = FHE.ge(a.stock[k],2);
            _transfer(a,b,k,_amount(ok,2));
            _gain(b,4,_amount(ok,8));
            if (peer >= w.humans) b.trust = _own(b,FHE.or(b.trust,ok));
        } else {
            require(peer >= w.humans);
            if (kind == Call.Ask) {
                uint8 keep = k == 0 ? 2 : k == 1 ? (w.weather == 3 ? 4 : 3) : k == 2 ? (w.weather == 2 ? 4 : 2) : 0;
                ok = FHE.ge(b.stock[k],keep+2);
                _transfer(b,a,k,_amount(ok,2));
            } else {
                require(!b.rallied);
                b.rallied = true;
                ok = FHE.asEbool(true);
            }
        }
        a.delivered = _own(a,ok);
    }
    function trade(uint256 id, uint8 night, uint8 seat, uint8 peer, externalEuint8 price, bytes calldata proof) external {
        Winter storage w = winters[id];
        District storage a = _actor(w,night,seat);
        District storage b = w.seats[peer];
        require(a.trade == 0 && peer >= w.humans && _alive(b) && proof.length > 0);
        a.trade = peer+1;
        uint8 pay = [0,3,2,0,1,1][peer];
        uint8 goods = [0,0,3,1,2,4][peer];
        uint8 size = [0,5,4,6,6,22][peer];
        euint8 bid = FHE.min(FHE.fromExternal(price,proof),4);
        euint8 ask = FHE.add(FHE.randEuint8(4),1);
        ask = FHE.max(FHE.sub(ask,FHE.asEuint8(b.trust)),1);
        ebool ok = FHE.and(FHE.ge(bid,ask),FHE.ge(a.stock[pay],bid));
        if (goods < 4) ok = FHE.and(ok,FHE.ge(b.stock[goods],size+2));
        _transfer(a,b,pay,FHE.select(ok,bid,FHE.asEuint8(0)));
        if (goods < 4) _transfer(b,a,goods,_amount(ok,size));
        else _gain(a,4,_amount(ok,size));
        a.accepted = _own(a,ok);
        b.trust = _own(b,FHE.or(b.trust,ok));
    }
    function propose(uint256 id,uint8 night,uint8 seat,uint8 peer,uint8 give,uint8 take) external {
        Winter storage w = winters[id];
        District storage a = _actor(w,night,seat);
        require(a.trade == 0 && peer != seat && peer < w.humans && _alive(w.seats[peer]));
        require(w.seats[peer].sentOn != night && give != take && give < 4 && take < 4);
        a.trade = peer+1;
        a.pending = true;
        a.give = give;
        a.take = take;
    }
    function respond(uint256 id,uint8 night,uint8 seat,uint8 from,bool yes) external {
        Winter storage w = winters[id];
        District storage b = _actor(w,night,seat);
        District storage a = w.seats[from];
        require(a.pending && a.trade == seat+1 && a.sentOn != night);
        a.pending = false;
        ebool ok = FHE.asEbool(false);
        if (yes) {
            ok = FHE.and(FHE.ge(a.stock[a.give],2),FHE.ge(b.stock[a.take],2));
            _transfer(a,b,a.give,_amount(ok,2));
            _transfer(b,a,a.take,_amount(ok,2));
        }
        a.accepted = _own(a,ok);
    }
    function dispatch(uint256 id,uint8 night,uint8 seat,externalEuint8 amount,
        externalEbool pledge,bytes calldata inputProof) external {
        Winter storage w = winters[id];
        District storage d = _actor(w,night,seat);
        require(inputProof.length > 0);
        euint8 base = FHE.min(FHE.min(FHE.fromExternal(amount,inputProof),4),d.stock[0]);
        ebool offer = FHE.and(d.unused,FHE.fromExternal(pledge,inputProof));
        // The governor can recover their own dispatch receipt after a reload.
        d.shipment = base;
        FHE.allowThis(base);
        FHE.allow(base,d.governor);
        d.offered = _own(d,offer);
        d.eligible = FHE.and(offer,FHE.and(FHE.lt(base,4),FHE.gt(d.stock[0],base)));
        FHE.allowThis(d.eligible);
        d.unused = _own(d,FHE.and(d.unused,FHE.not(offer)));
        _pay(d,0,base);
        w.total = FHE.add(w.total,base);
        FHE.allowThis(w.total);
        d.sentOn = night;
        ++w.submitted;
        emit Dispatched(id,night,msg.sender);
        if (w.submitted == w.required) _assess(w);
    }
    function closeAfterTimeout(uint256 id,uint8 night) external {
        Winter storage w = winters[id];
        require(w.phase == Phase.Planning && w.night == night && block.timestamp >= w.deadline);
        _assess(w);
    }
    function _consume(District storage d,uint8 k,euint8 cost) private returns (euint8) {
        euint8 paid = FHE.min(d.stock[k],cost);
        _pay(d,k,paid);
        return FHE.sub(cost,paid);
    }
    function _publish(ebool flag) private returns (bytes32) {
        FHE.makePubliclyDecryptable(flag);
        return ebool.unwrap(flag);
    }
    function _publish(euint8 value) private returns (bytes32) {
        FHE.makePubliclyDecryptable(value);
        return euint8.unwrap(value);
    }
    function _demand(Winter storage w) private view returns (uint8) {
        return 9+w.night+(w.weather == 6 ? 1 : 0);
    }

    // Only the ternary category gets a public grant. No prefix, sum or individual shipment does.
    function _assess(Winter storage w) private {
        uint8 need = _demand(w);
        euint8 total = w.total;
        for (uint8 i = w.humans; i < 6; ++i) {
            District storage b = w.seats[i];
            if (!_alive(b)) continue;
            euint8 plan = FHE.add(FHE.add(FHE.randEuint8(2),FHE.randEuint8(2)),b.rallied ? 2 : 1);
            euint8 gift = FHE.min(plan,b.stock[0]);
            _pay(b,0,gift);
            total = FHE.add(total,gift);
        }
        w.total = total;
        FHE.allowThis(total);
        uint8 threshold = (need*7+9)/10; // round 70% up to the nearest whole cell
        euint8 near = FHE.asEuint8(FHE.ge(total,threshold));
        euint8 covered = FHE.asEuint8(FHE.ge(total,need));
        w.riskHandle = _publish(FHE.add(FHE.add(near,covered),1));
        w.phase = Phase.AwaitingRisk;
    }

    function verifyRisk(uint256 id,uint8 night,Risk risk,bytes calldata proof) external {
        Winter storage w = winters[id];
        require(w.phase == Phase.AwaitingRisk && w.night == night && risk != Risk.Unknown);
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = w.riskHandle;
        FHE.checkSignatures(handles,abi.encode(risk),proof);
        w.risks[night-1] = risk;
        emit Assessed(id,night,risk);
        if (risk == Risk.Stable || w.submitted == 0) {
            _resolve(w);
            return;
        }
        w.phase = Phase.Emergency;
        w.deadline = uint64(block.timestamp + 5 minutes);
        // In a critical shortage each surviving bot may release one more cell,
        // keeping two for its own heat. This never updates the public assessment.
        if (risk == Risk.Critical) {
            for (uint8 i=w.humans; i<6; ++i) {
                District storage b = w.seats[i];
                if (!_alive(b)) continue;
                euint8 spare = FHE.sub(b.stock[0],FHE.min(b.stock[0],2));
                euint8 gift = FHE.min(spare,FHE.randEuint8(2));
                _pay(b,0,gift);
                w.total = FHE.add(w.total,gift);
            }
            FHE.allowThis(w.total);
        }
    }

    /// The same encrypted path handles holding back and sending aid.
    function reinforce(uint256 id,uint8 night,uint8 seat,externalEuint8 amount,bytes calldata proof) external {
        Winter storage w = winters[id];
        require(w.phase == Phase.Emergency && w.night == night && block.timestamp < w.deadline);
        require(seat < w.humans && proof.length > 0);
        District storage d = w.seats[seat];
        require(msg.sender == d.governor && d.sentOn == night && d.respondedOn != night);
        euint8 available = FHE.sub(d.stock[0],FHE.asEuint8(d.eligible));
        euint8 extra = FHE.min(available,FHE.min(FHE.fromExternal(amount,proof),2));
        d.reinforcement = extra;
        FHE.allowThis(extra);
        FHE.allow(extra,d.governor);
        d.respondedOn = night;
        _pay(d,0,extra);
        w.total = FHE.add(w.total,extra);
        FHE.allowThis(w.total);
        ++w.replies;
        if (w.replies == w.submitted) _resolve(w);
    }

    function closeEmergency(uint256 id,uint8 night) external {
        Winter storage w = winters[id];
        require(w.phase == Phase.Emergency && w.night == night && block.timestamp >= w.deadline);
        _resolve(w);
    }

    function _resolve(Winter storage w) private {
        uint8 need = _demand(w);
        euint8 total = w.total;
        // Rotate the first pledge. Missing wallets abstain, including after a timeout.
        for (uint8 j; j < w.humans; ++j) {
            District storage d = w.seats[(j+w.night-1)%w.humans];
            if (d.sentOn != w.night) continue;
            d.drawn = _own(d,FHE.and(d.eligible,FHE.lt(total,need)));
            euint8 extra = FHE.asEuint8(d.drawn);
            _pay(d,0,extra);
            total = FHE.add(total,extra);
        }
        w.results[0] = _publish(FHE.ge(total,need));
        w.results[1] = _publish(w.repairer == 0 ? FHE.asEbool(false) : w.repair);
        for (uint8 i; i < 6; ++i) {
            District storage d = w.seats[i];
            euint8 gap = FHE.asEuint8(0);
            if (_alive(d)) {
                euint8 heat = FHE.sub(FHE.asEuint8(w.weather == 1 ? 2 : 1),FHE.asEuint8(d.insulated));
                gap = _consume(d,0,heat);
                gap = FHE.add(gap,_consume(d,1,FHE.asEuint8(w.weather == 3 ? 4 : 3)));
                gap = FHE.add(gap,_consume(d,2,FHE.asEuint8(w.weather == 2 ? 4 : 2)));
            }
            w.results[3+i] = _publish(gap);
            w.results[9+i] = _publish(FHE.add(d.stock[4],0));
        }
        w.results[2] = _publish(w.night == 5 ? FHE.ge(w.seats[0].stock[0],2) : FHE.asEbool(false));
        w.phase = Phase.AwaitingProof;
    }
    function _minus(uint8 a,uint8 b) private pure returns (uint8) { return a > b ? a-b : 0; }

    /// The public fields have fixed order and width. Only a signed result can advance time.
    function finalize(uint256 id,uint8 night,bytes calldata clear,bytes calldata proof) external {
        Winter storage w = winters[id];
        require(w.phase == Phase.AwaitingProof && night == w.night);
        // Equal FHE operations can produce identical handles. The relayer signs
        // each distinct handle once, in first appearance order.
        uint8[15] memory positions;
        uint8 countUnique;
        for (uint8 i; i < 15; ++i) {
            uint8 j;
            while (j < i && w.results[i] != w.results[j]) ++j;
            positions[i] = j == i ? countUnique++ : positions[j];
        }
        bytes32[] memory handles = new bytes32[](countUnique);
        for (uint8 i; i < 15; ++i) handles[positions[i]] = w.results[i];
        require(clear.length == 32 * uint256(countUnique));
        FHE.checkSignatures(handles,clear,proof);
        uint8[15] memory values;
        for (uint8 i; i < 15; ++i) values[i] = uint8(clear[32 * uint256(positions[i]) + 31]);
        bool steady = values[0] == 1;
        bool repaired = values[1] == 1;
        bool seeds = values[2] == 1;
        if (repaired) { w.repaired = true; ++w.integrity; }
        if (!steady) --w.integrity;
        w.history[night-1] = steady ? 1 : w.integrity == 0 ? 3 : 2;
        bool all = true;
        for (uint8 i; i < 6; ++i) {
            District storage d = w.seats[i];
            d.lost = 0;
            d.shortfall = values[3+i];
            if (_alive(d)) {
                uint8 left = _minus(d.people,(steady ? 0 : 3)+2*d.shortfall);
                d.lost = d.people-left;
                d.people = left;
                d.morale = _minus(values[9+i]+(steady ? 3 : 0),(steady ? 0 : 12)+8*d.shortfall);
                if (d.morale > 100) d.morale = 100;
            }
            if (!_alive(d)) all = false;
        }
        emit NightVerified(id,night,steady,w.integrity);
        District storage vault = w.seats[0];
        if (w.integrity == 0) w.ending = Ending.Blackout;
        else if (!_alive(vault)) w.ending = Ending.Deserted;
        else if (night == 5) w.ending = !seeds ? Ending.Sacrifice :
            !all || vault.people < 20 || vault.morale < 50 ? Ending.Survivors : Ending.Dawn;
        if (w.ending != Ending.None) w.phase = Phase.Finished;
        else _planning(id,w);
    }
}
