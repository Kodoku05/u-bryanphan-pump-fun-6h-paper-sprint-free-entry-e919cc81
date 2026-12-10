import type {BotState, Batch, OrderInput} from './vendor/makefun-bot.ts';

export const defaultParams = {
  buyers: 70, minTrades: 200, flow: 4, window: 120, medium: 480,
  creatorExit: .04, minSlots: 4, sellRatio: .8, creatorTolerance: .3, minAge: 20, highWindow: 480, reversal: .07, collapse: .65, minReserve: 6, maxReserve: 90, nearHigh: .94, acceleration: .65,
  target: 1.8, dipTarget: .65, tranche: .4, addGain: .04, addDelay: 16,
  stop: .22, trail: .24, arm: .10, hold: 2400, stale: 240,
  dipBuyers: 40, dipReserve: 18, dipStop: .16, dipProfit: .26,
  cooldown: 2400, harvest: .15, harvestReserve: 90, exposure: .44,
};
export type Params = typeof defaultParams;
type Tick = {s:number; q:number; buy:boolean; user:string; creator:boolean; p:number; r:number};
type Coin = {born:number; creator:string; last:number; price:number; reserve:number; reserveHigh:number;
  count:number; tape:Tick[]; prices:{s:number; hi:number; lo:number}[]; creatorSell:number; creatorBuy:number;
  exit:number; action:number; sleeve:string; opened:number; entryPrice:number; peak:number; entryReserve:number;
  harvested:boolean; bought:number; realized:number; trips:number};
const SOL=1e9;
export function createStrategy(overrides:Partial<Params>={}) {
  const p={...defaultParams,...overrides};
  const coins=new Map<string,Coin>(), qualified=new Set<string>();
  const liquidationMarks=new Map<string,{virtual_token_reserves:bigint;virtual_quote_reserves:bigint;real_quote_reserves:bigint}>();
  let firstSlot=0, firstTime=0, nowTime=0, peakEquity=10, batches=0;
  function stats(c:Coin,slot:number) {
    let buy=0,sell=0,prior=0,medium=0,large=0,cs=0,cb=0,hi=0,lo=Infinity;
    const buyers=new Set<string>(),sellers=new Set<string>(),slots=new Set<number>();
    for(let i=c.tape.length-1;i>=0;i--) {
      const t=c.tape[i],age=slot-t.s; if(age>p.medium)break;
      medium+=t.buy?t.q:-t.q;
      if(age<=p.window) {if(t.buy){buy+=t.q;buyers.add(t.user);slots.add(t.s);if(t.creator)cb+=t.q;}
        else {sell+=t.q;sellers.add(t.user);large=Math.max(large,t.q);if(t.creator)cs+=t.q;}
        hi=Math.max(hi,t.p);lo=Math.min(lo,t.p);
      } else if(age<=p.window*2)prior+=t.buy?t.q:-t.q;
    }
    let high=0,dipHigh=0;for(const b of c.prices){if(slot-b.s<=p.highWindow)high=Math.max(high,b.hi);if(slot-b.s<=2400)dipHigh=Math.max(dipHigh,b.hi);}
    return {buy,sell,net:buy-sell,prior,medium,large,cs,cb,hi,lo,high,dipHigh,buyers:buyers.size,sellers:sellers.size,slots:slots.size};
  }
  function liquidation(s:BotState,mint:string) {
    const h=s.positions.get(mint),c=liquidationMarks.get(mint)??s.curves.get(mint);if(!h||!c)return 0;
    const gross=h.token_amount*c.virtual_quote_reserves/(c.virtual_token_reserves+h.token_amount);
    const capped=gross<c.real_quote_reserves?gross:c.real_quote_reserves;
    const fee=s.hello.fees.protocol_bps_fallback+s.hello.fees.creator_bps_fallback;
    return Math.max(0,Number(capped)*(1-fee/10000)-Number(s.txFeeLamports()))/SOL;
  }
  const diagnostics:Record<string,number>={};
  return {diagnostics,onBatch(s:BotState,b:Batch):OrderInput[] {
    if(!firstSlot)firstSlot=b.slot;
    for(const mark of b.marks)liquidationMarks.set(mark.mint,{virtual_token_reserves:BigInt(mark.virtual_token_reserves),virtual_quote_reserves:BigInt(mark.virtual_quote_reserves),real_quote_reserves:BigInt(mark.real_quote_reserves)});
    for(const mint of liquidationMarks.keys())if(!s.positions.has(mint))liquidationMarks.delete(mint);
    const touched=new Set<string>();
    for(const e of b.events) {
      if(e.block_time!==null){if(!firstTime)firstTime=e.block_time;nowTime=Math.max(nowTime,e.block_time);}
      let c=coins.get(e.mint);
      if(!c){c={born:e.slot,creator:'creator' in e?e.creator:'',last:e.slot,price:0,reserve:0,reserveHigh:0,count:0,tape:[],prices:[],creatorSell:0,creatorBuy:0,exit:0,action:0,sleeve:'momentum',opened:0,entryPrice:0,peak:0,entryReserve:0,harvested:false,bought:0,realized:0,trips:0};coins.set(e.mint,c);}
      if(e.event==='CreateEvent'){c.born=e.slot;c.creator=e.creator;}
      if(e.event==='TradeEvent') {
        const price=Number(e.virtual_quote_reserves)/Number(e.virtual_token_reserves),r=Number(e.real_quote_reserves)/SOL,q=Number(e.quote_amount)/SOL;
        c.price=price;c.reserve=r;c.reserveHigh=Math.max(c.reserveHigh,r);c.last=e.slot;c.count++;
        const creator=e.user===c.creator;
        if(creator){if(e.is_buy)c.creatorBuy+=q;else c.creatorSell+=q;}
        c.tape.push({s:e.slot,q,buy:e.is_buy,user:e.user,creator,p:price,r});
        if(c.tape.length>1600)c.tape.splice(0,400);
        const bucket=Math.floor(e.slot/8)*8,last=c.prices[c.prices.length-1];
        if(last?.s===bucket){last.hi=Math.max(last.hi,price);last.lo=Math.min(last.lo,price);}else c.prices.push({s:bucket,hi:price,lo:price});
        while(c.prices.length&&e.slot-c.prices[0].s>2600)c.prices.shift();
        touched.add(e.mint);
      }
    }
    for(const f of b.fills){const c=coins.get(f.mint);if(!c)continue;
      if(f.status!=='filled'){c.action=b.slot+24;continue;}
      if(f.side==='buy'){if(!c.opened){c.opened=f.slot;c.entryPrice=c.price;c.peak=c.price;c.entryReserve=c.reserve;c.harvested=false;}c.bought+=Number(f.quote_lamports)/SOL;}
      else {c.realized+=Number(f.quote_lamports)/SOL;if(!s.positions.has(f.mint)){if(c.bought>=.01){qualified.add(f.mint);c.trips++;}c.bought=0;c.opened=0;c.exit=b.slot;c.action=b.slot+p.cooldown;}}
    }
    const pending=new Set<string>();let exposure=0;
    for(const h of s.positions.values())exposure+=Number(h.cost_lamports)/SOL;
    for(const o of s.pending.values()){pending.add(o.order.mint);if(o.order.side==='buy')exposure+=Number(o.order.quote_lamports)/SOL;}
    let equity=Number(s.cash)/SOL;for(const mint of s.positions.keys())equity+=liquidation(s,mint);
    peakEquity=Math.max(peakEquity,equity);const dd=1-equity/peakEquity;
    const orders:OrderInput[]=[],selling=new Set<string>();
    for(const [mint,h]of s.positions){const c=coins.get(mint);if(!c||pending.has(mint)||s.curves.get(mint)?.complete)continue;
      const st=stats(c,b.slot),value=liquidation(s,mint),cost=Number(h.cost_lamports)/SOL,gain=value/cost-1;
      c.peak=Math.max(c.peak,c.price);c.entryReserve=Math.max(c.entryReserve,c.reserve);
      const held=b.slot-c.opened,probe=c.sleeve==='probe',dip=c.sleeve==='dip';
      const invalid=gain<-(dip?p.dipStop:p.stop),trail=c.peak>c.entryPrice*(1+p.arm)&&c.price<c.peak*(1-p.trail);
      const reversal=held>25&&st.net< -Math.max(1,c.reserve*p.reversal)&&st.sell>st.buy*1.5;
      const creator=st.cs>Math.max(.6,c.reserve*p.creatorExit);
      const exit=invalid||trail||reversal||creator||c.reserve<c.entryReserve*p.collapse||b.slot-c.last>p.stale||held>(probe?80:dip?1000:p.hold)||(dip&&gain>p.dipProfit);
      const harvest=!probe&&!dip&&!c.harvested&&p.harvest>0&&(gain>p.harvest||c.reserve>p.harvestReserve);
      if(exit||harvest){const reason=invalid?"stop":trail?"trail":reversal?"flow":creator?"creator":c.reserve<c.entryReserve*p.collapse?"collapse":b.slot-c.last>p.stale?"stale":harvest?"harvest":"hold";diagnostics[reason]=(diagnostics[reason]||0)+1;orders.push({side:'sell',mint,token_amount:harvest&&!exit?h.token_amount/2n:h.token_amount,max_slippage_bps:10000});selling.add(mint);c.action=b.slot+12;if(harvest)c.harvested=true;}
    }
    const elapsed=firstTime?nowTime-firstTime:(b.slot-firstSlot)*.4;
    const behind=qualified.size<Math.min(24,Math.max(4,Math.ceil(elapsed/3600*5)));
    const candidates:{mint:string;score:number;kind:string;target:number}[]=[];
    for(const mint of touched){const c=coins.get(mint)!;if(pending.has(mint)||selling.has(mint)||b.slot<c.action||s.curves.get(mint)?.complete||b.slot-c.born<p.minAge||c.reserve<3)continue;
      const st=stats(c,b.slot),h=s.positions.get(mint);
      const base=c.count>=p.minTrades&&st.slots>=p.minSlots&&st.cs<p.creatorTolerance&&st.large<Math.max(1.5,c.reserve*.12);
      const momentum=base&&c.reserve>=p.minReserve&&c.reserve<=p.maxReserve&&st.buyers>=p.buyers&&st.net>=p.flow&&st.medium>0&&st.net>st.prior*p.acceleration&&st.sell<st.buy*p.sellRatio&&c.price>=st.high*p.nearHigh;
      const dip=base&&c.reserve>=p.dipReserve&&st.buyers>=p.dipBuyers&&c.price<st.dipHigh*.78&&c.price>st.dipHigh*.55&&c.price>st.lo*1.04&&st.net>.5&&st.medium>=0;
      const probe=behind&&!qualified.has(mint)&&st.buyers>=4&&st.net>.3&&c.reserve>=5&&st.slots>=3;
      if(!momentum&&!dip&&!probe)continue;
      const kind=momentum?'momentum':dip?'dip':'probe';if(dd>.4&&kind!=='probe')continue;
      let target=kind==='momentum'?p.target:kind==='dip'?p.dipTarget:.02;
      target*=dd>.3?.5:1;
      if(h){if(c.sleeve==='probe'||c.harvested||b.slot-c.opened<20||b.slot-c.action<p.addDelay||liquidation(s,mint)/ (Number(h.cost_lamports)/SOL)<1+p.addGain||c.price<c.peak*.98)continue;target= c.sleeve==='dip'?p.dipTarget:target;}
      candidates.push({mint,score:(kind==='momentum'?100:kind==='dip'?50:0)+Math.min(40,st.net*2)+Math.min(30,st.buyers/3)+c.reserve/10,kind,target});
    }
    candidates.sort((a,b)=>b.score-a.score||(a.mint<b.mint?-1:1));
    let free=Number(s.freeCashLamports()-s.txFeeLamports())/SOL,slots=s.committedPositionCount();
    for(const x of candidates){if(orders.length>=s.hello.caps.max_orders_per_batch)break;const c=coins.get(x.mint)!,h=s.positions.get(x.mint);if(!h&&slots>=s.hello.caps.max_open_positions)continue;
      const cost=h?Number(h.cost_lamports)/SOL:0,room=Math.min(equity*.65,peakEquity*p.exposure)-exposure;
      const tranche=c.reserve>=20?p.tranche:c.reserve>=5?.18:.06;
      const amount=Math.min(Number(s.maxBuyLamports(x.mint))/SOL*.97,tranche,x.target-cost,free-.001,room);
      if(amount<.01)continue;
      orders.push({side:'buy',mint:x.mint,quote_lamports:BigInt(Math.floor(amount*SOL)),max_slippage_bps:x.kind==='dip'?800:1300});
      if(!h){slots++;c.sleeve=x.kind;}c.action=b.slot;exposure+=amount;free-=amount+Number(s.txFeeLamports())/SOL;
    }
    if(++batches%512===0)for(const[m,c]of coins)if(b.slot-c.last>12000&&!s.positions.has(m)&&!pending.has(m)){coins.delete(m);s.curves.delete(m);}
    return orders;
  }};
}
