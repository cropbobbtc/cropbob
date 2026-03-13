import React, { useState, useEffect, useCallback, useRef } from "react";
import { useWalletConnect } from "@btc-vision/walletconnect";
import {
  saveGameState,
  loadGameState,
  waitForDayAdvance,
  waterAllCrops,
  harvestAllCrops,
  sleepOnChain,
  waitForHarvestConfirm,
  waitForWaterConfirm,
  waitForTxConfirmed,
  getBobGoldBalance,
  withdrawGold,
  depositGold,
  increaseAllowance,
  getAllowance,
  queryLegacyBalance,
  claimLegacyCoins,
  plantSeedOnChain,
  plantSeedsOnChain,
  removeDeadOnChain,
  sellCropsOnChain,
  upgradeFarmOnChain,
  buySkillPointOnChain,
  spendSkillPointOnChain,
  buyGearOnChain,
  lockVaultOnChain,
  claimVaultOnChain,
  buyAutoWaterOnChain,
  buyYieldBoostOnChain,
  buyAutoPlantOnChain,
  setAutoPlantCropOnChain,
  CROP_BOB_CONTRACT_ADDRESS,
  BOBGOLD_CONTRACT_ADDRESS,
  CROP_ORDER,
  type ChainGameState,
  type PlotState,
  type VaultState,
} from "./cropBobContract";

// CROPS: split into fruits and vegetables, added orange + mango, already have onion
const FRUITS = {
  tomato: { name: "Tomato", emoji: "\u{1F345}", growthDays: 4, yieldAmount: [1,3], basePrice: 12, seedCost: 5, rarity: 1.2, stages: ["\u00b7",".","\u2663","\u{1F33F}","\u{1F345}"] },
  orange: { name: "Orange", emoji: "\u{1F34A}", growthDays: 5, yieldAmount: [2,4], basePrice: 14, seedCost: 6, rarity: 1.2, stages: ["\u00b7",".","\u{1F33F}","\u{1F333}","\u{1F34A}"] },
  strawberry: { name: "Strawberry", emoji: "\u{1F353}", growthDays: 5, yieldAmount: [2,5], basePrice: 18, seedCost: 8, rarity: 1.5, stages: ["\u00b7",".","\u2663","\u{1F338}","\u{1F353}"] },
  grapes: { name: "Grapes", emoji: "\u{1F347}", growthDays: 6, yieldAmount: [2,6], basePrice: 20, seedCost: 9, rarity: 1.5, stages: ["\u00b7",".","\u2663","\u{1F343}","\u{1F347}"] },
  banana: { name: "Banana", emoji: "\u{1F34C}", growthDays: 7, yieldAmount: [2,5], basePrice: 22, seedCost: 10, rarity: 1.6, stages: ["\u00b7",".","\u{1F33F}","\u{1F334}","\u{1F34C}"] },
  mango: { name: "Mango", emoji: "\u{1F96D}", growthDays: 8, yieldAmount: [1,4], basePrice: 28, seedCost: 12, rarity: 1.8, stages: ["\u00b7",".","\u{1F33F}","\u{1F334}","\u{1F96D}"] },
};
const VEGETABLES = {
  wheat: { name: "Wheat", emoji: "\u{1F33E}", growthDays: 2, yieldAmount: [3,5], basePrice: 5, seedCost: 2, rarity: 1, stages: ["\u00b7",".","\u2663","\u{1F33E}","\u{1F33E}"] },
  carrot: { name: "Carrot", emoji: "\u{1F955}", growthDays: 3, yieldAmount: [2,6], basePrice: 6, seedCost: 2, rarity: 1, stages: ["\u00b7",".","\u2663","\u{1F331}","\u{1F955}"] },
  onion: { name: "Onion", emoji: "\u{1F9C5}", growthDays: 3, yieldAmount: [2,5], basePrice: 7, seedCost: 3, rarity: 1, stages: ["\u00b7",".","\u2663","\u{1F331}","\u{1F9C5}"] },
  potato: { name: "Potato", emoji: "\u{1F954}", growthDays: 3, yieldAmount: [2,4], basePrice: 8, seedCost: 3, rarity: 1, stages: ["\u00b7",".","\u2663","\u{1F331}","\u{1F954}"] },
  corn: { name: "Corn", emoji: "\u{1F33D}", growthDays: 6, yieldAmount: [4,6], basePrice: 10, seedCost: 4, rarity: 1.1, stages: ["\u00b7",".","\u2663","\u{1F33E}","\u{1F33D}"] },
  sweetpotato: { name: "Sweet Potato", emoji: "\u{1F360}", growthDays: 5, yieldAmount: [2,4], basePrice: 15, seedCost: 6, rarity: 1.3, stages: ["\u00b7",".","\u2663","\u{1F331}","\u{1F360}"] },
};
const CROPS = {...FRUITS,...VEGETABLES};

// ============= SKILL TREE ENGINE =============
// Reusable engine: define trees via config, handles prereqs, exclusivity, ranks
const SKILL_TREE_1 = {
  id: "smoothie_factory",
  name: "Smoothie Factory",
  icon: "\u{1F964}",
  nodes: {
    T1_ALL_PRICE:         { tier:1, maxRank:1, name:"Market Mastery",       icon:"\u{1F4B0}", desc:"+10% price to ALL fruits",                   effects:[{type:"price",fruits:["strawberry","grapes","banana","tomato","orange","mango"],perRank:0.10}], prereqs:[], exGroup:null },
    T2_BERRY_PRICE:       { tier:2, maxRank:1, name:"Berry Broker",         icon:"\u{1F353}", desc:"+10% price to Berry fruits",                  effects:[{type:"price",fruits:["strawberry","grapes","banana"],perRank:0.10}], prereqs:[{node:"T1_ALL_PRICE",rank:1}], exGroup:"tier2_branch" },
    T2_TROPICAL_PRICE:    { tier:2, maxRank:1, name:"Tropical Trader",      icon:"\u{1F96D}", desc:"+10% price to Tropical fruits",               effects:[{type:"price",fruits:["tomato","orange","mango"],perRank:0.10}], prereqs:[{node:"T1_ALL_PRICE",rank:1}], exGroup:"tier2_branch" },
    T3_BERRY_PRICE:       { tier:3, maxRank:1, name:"Berry Expert",         icon:"\u{1F347}", desc:"+20% price to Berry fruits",                  effects:[{type:"price",fruits:["strawberry","grapes","banana"],perRank:0.20}], prereqs:[{node:"T2_BERRY_PRICE",rank:1}], exGroup:null },
    T3_TROPICAL_PRICE:    { tier:3, maxRank:1, name:"Tropical Expert",      icon:"\u{1F34A}", desc:"+20% price to Tropical fruits",               effects:[{type:"price",fruits:["tomato","orange","mango"],perRank:0.20}], prereqs:[{node:"T2_TROPICAL_PRICE",rank:1}], exGroup:null },
    T4_STRAWBERRY_FOCUS:  { tier:4, maxRank:3, name:"Strawberry Kingpin",   icon:"\u{1F353}", desc:"+20%/rank price to Strawberry",               effects:[{type:"price",fruits:["strawberry"],perRank:0.20}], prereqs:[{node:"T3_BERRY_PRICE",rank:1}], exGroup:"tier4_berry" },
    T4_GRAPES_BANANA:     { tier:4, maxRank:3, name:"Vine & Palm Baron",    icon:"\u{1F34C}", desc:"+20%/rank price to Grapes & Banana",          effects:[{type:"price",fruits:["grapes","banana"],perRank:0.20}], prereqs:[{node:"T3_BERRY_PRICE",rank:1}], exGroup:"tier4_berry" },
    T4_TOMATO_ORANGE:     { tier:4, maxRank:3, name:"Citrus Mogul",         icon:"\u{1F345}", desc:"+20%/rank price to Tomato & Orange",          effects:[{type:"price",fruits:["tomato","orange"],perRank:0.20}], prereqs:[{node:"T3_TROPICAL_PRICE",rank:1}], exGroup:"tier4_tropical" },
    T4_MANGO_FOCUS:       { tier:4, maxRank:3, name:"Mango Tycoon",         icon:"\u{1F96D}", desc:"+20%/rank price to Mango",                   effects:[{type:"price",fruits:["mango"],perRank:0.20}], prereqs:[{node:"T3_TROPICAL_PRICE",rank:1}], exGroup:"tier4_tropical" },
    T5_ALL_GROWTH:        { tier:5, maxRank:1, name:"Smoothie Surge",       icon:"\u26A1",    desc:"+30% growth speed to ALL fruits",             effects:[{type:"growth",fruits:["strawberry","grapes","banana","tomato","orange","mango"],perRank:0.30}], prereqs:[{node:"T4_STRAWBERRY_FOCUS",rank:3,or:true},{node:"T4_GRAPES_BANANA",rank:3,or:true},{node:"T4_TOMATO_ORANGE",rank:3,or:true},{node:"T4_MANGO_FOCUS",rank:3,or:true}], exGroup:null },
  },
  // Visual layout: which nodes appear on each tier row, and column positions
  layout: [
    { tier:1, nodes:[{id:"T1_ALL_PRICE",col:1}] },
    { tier:2, nodes:[{id:"T2_BERRY_PRICE",col:0},{id:"T2_TROPICAL_PRICE",col:2}] },
    { tier:3, nodes:[{id:"T3_BERRY_PRICE",col:0},{id:"T3_TROPICAL_PRICE",col:2}] },
    { tier:4, nodes:[{id:"T4_STRAWBERRY_FOCUS",col:0},{id:"T4_GRAPES_BANANA",col:1},{id:"T4_TOMATO_ORANGE",col:1},{id:"T4_MANGO_FOCUS",col:2}] },
    { tier:5, nodes:[{id:"T5_ALL_GROWTH",col:1}] },
  ],
  connections: [
    ["T1_ALL_PRICE","T2_BERRY_PRICE"],["T1_ALL_PRICE","T2_TROPICAL_PRICE"],
    ["T2_BERRY_PRICE","T3_BERRY_PRICE"],["T2_TROPICAL_PRICE","T3_TROPICAL_PRICE"],
    ["T3_BERRY_PRICE","T4_STRAWBERRY_FOCUS"],["T3_BERRY_PRICE","T4_GRAPES_BANANA"],
    ["T3_TROPICAL_PRICE","T4_TOMATO_ORANGE"],["T3_TROPICAL_PRICE","T4_MANGO_FOCUS"],
    ["T4_STRAWBERRY_FOCUS","T5_ALL_GROWTH"],["T4_GRAPES_BANANA","T5_ALL_GROWTH"],
    ["T4_TOMATO_ORANGE","T5_ALL_GROWTH"],["T4_MANGO_FOCUS","T5_ALL_GROWTH"],
  ],
};

const SKILL_TREE_2 = {
  id: "veggie_master",
  name: "Veggie Master",
  icon: "\u{1F966}",
  nodes: {
    V1_ALL_GROWTH:        { tier:1, maxRank:1, name:"Green Thumb",          icon:"\u{1F331}", desc:"+10% growth speed ALL veggies",              effects:[{type:"growth",fruits:["onion","potato","corn","wheat","carrot","sweetpotato"],perRank:0.10}], prereqs:[], exGroup:null },
    V2_ROOT_GROWTH:       { tier:2, maxRank:1, name:"Root Whisperer",       icon:"\u{1F954}", desc:"+10% growth Onion, Potato, Corn",            effects:[{type:"growth",fruits:["onion","potato","corn"],perRank:0.10}], prereqs:[{node:"V1_ALL_GROWTH",rank:1}], exGroup:"v_tier2_branch" },
    V2_GRAIN_GROWTH:      { tier:2, maxRank:1, name:"Grain Guardian",       icon:"\u{1F33E}", desc:"+10% growth Wheat, Carrot, S.Potato",        effects:[{type:"growth",fruits:["wheat","carrot","sweetpotato"],perRank:0.10}], prereqs:[{node:"V1_ALL_GROWTH",rank:1}], exGroup:"v_tier2_branch" },
    V3_ROOT_GROWTH:       { tier:3, maxRank:1, name:"Root Expert",          icon:"\u{1F9C5}", desc:"+20% growth Onion, Potato, Corn",            effects:[{type:"growth",fruits:["onion","potato","corn"],perRank:0.20}], prereqs:[{node:"V2_ROOT_GROWTH",rank:1}], exGroup:null },
    V3_GRAIN_GROWTH:      { tier:3, maxRank:1, name:"Grain Expert",         icon:"\u{1F955}", desc:"+20% growth Wheat, Carrot, S.Potato",        effects:[{type:"growth",fruits:["wheat","carrot","sweetpotato"],perRank:0.20}], prereqs:[{node:"V2_GRAIN_GROWTH",rank:1}], exGroup:null },
    V4_ONION_FOCUS:       { tier:4, maxRank:3, name:"Onion Overlord",       icon:"\u{1F9C5}", desc:"+20%/rank growth Onion",                     effects:[{type:"growth",fruits:["onion"],perRank:0.20}], prereqs:[{node:"V3_ROOT_GROWTH",rank:1}], exGroup:"v_tier4_root" },
    V4_POTATO_CORN:       { tier:4, maxRank:3, name:"Tuber & Stalk King",   icon:"\u{1F33D}", desc:"+20%/rank growth Potato & Corn",             effects:[{type:"growth",fruits:["potato","corn"],perRank:0.20}], prereqs:[{node:"V3_ROOT_GROWTH",rank:1}], exGroup:"v_tier4_root" },
    V4_WHEAT_CARROT:      { tier:4, maxRank:3, name:"Harvest Herald",       icon:"\u{1F33E}", desc:"+20%/rank growth Wheat & Carrot",            effects:[{type:"growth",fruits:["wheat","carrot"],perRank:0.20}], prereqs:[{node:"V3_GRAIN_GROWTH",rank:1}], exGroup:"v_tier4_grain" },
    V4_SWEETPOTATO_FOCUS: { tier:4, maxRank:3, name:"Sweet Potato Sultan",  icon:"\u{1F360}", desc:"+20%/rank growth Sweet Potato",              effects:[{type:"growth",fruits:["sweetpotato"],perRank:0.20}], prereqs:[{node:"V3_GRAIN_GROWTH",rank:1}], exGroup:"v_tier4_grain" },
    V5_ALL_PRICE:         { tier:5, maxRank:1, name:"Veggie Fortune",       icon:"\u{1F4B0}", desc:"+40% price ALL vegetables",                  effects:[{type:"price",fruits:["onion","potato","corn","wheat","carrot","sweetpotato"],perRank:0.40}], prereqs:[{node:"V4_ONION_FOCUS",rank:3,or:true},{node:"V4_POTATO_CORN",rank:3,or:true},{node:"V4_WHEAT_CARROT",rank:3,or:true},{node:"V4_SWEETPOTATO_FOCUS",rank:3,or:true}], exGroup:null },
  },
  layout: [
    { tier:1, nodes:[{id:"V1_ALL_GROWTH",col:1}] },
    { tier:2, nodes:[{id:"V2_ROOT_GROWTH",col:0},{id:"V2_GRAIN_GROWTH",col:2}] },
    { tier:3, nodes:[{id:"V3_ROOT_GROWTH",col:0},{id:"V3_GRAIN_GROWTH",col:2}] },
    { tier:4, nodes:[{id:"V4_ONION_FOCUS",col:0},{id:"V4_POTATO_CORN",col:1},{id:"V4_WHEAT_CARROT",col:1},{id:"V4_SWEETPOTATO_FOCUS",col:2}] },
    { tier:5, nodes:[{id:"V5_ALL_PRICE",col:1}] },
  ],
  connections: [
    ["V1_ALL_GROWTH","V2_ROOT_GROWTH"],["V1_ALL_GROWTH","V2_GRAIN_GROWTH"],
    ["V2_ROOT_GROWTH","V3_ROOT_GROWTH"],["V2_GRAIN_GROWTH","V3_GRAIN_GROWTH"],
    ["V3_ROOT_GROWTH","V4_ONION_FOCUS"],["V3_ROOT_GROWTH","V4_POTATO_CORN"],
    ["V3_GRAIN_GROWTH","V4_WHEAT_CARROT"],["V3_GRAIN_GROWTH","V4_SWEETPOTATO_FOCUS"],
    ["V4_ONION_FOCUS","V5_ALL_PRICE"],["V4_POTATO_CORN","V5_ALL_PRICE"],
    ["V4_WHEAT_CARROT","V5_ALL_PRICE"],["V4_SWEETPOTATO_FOCUS","V5_ALL_PRICE"],
  ],
};

const SKILL_TREE_3 = {
  id: "the_juice",
  name: "The Juice",
  icon: "\u{1F9C3}",
  nodes: {
    J1_DISCOUNT:    { tier:1, maxRank:1, name:"Bargain Hunter",     icon:"\u{1F4B8}", desc:"+10% discount on upgrades & gear",
      effects:[{type:"discount",perRank:0.10}], prereqs:[], exGroup:null },
    J2_DISC_BANK:   { tier:2, maxRank:1, name:"Smart Investor",     icon:"\u{1F3E6}", desc:"+10% discount, +10% bank interest",
      effects:[{type:"discount",perRank:0.10},{type:"bankInterest",perRank:0.10}], prereqs:[{node:"J1_DISCOUNT",rank:1}], exGroup:null },
    J3_DISC_BANK2:  { tier:3, maxRank:1, name:"Financial Guru",     icon:"\u{1F4C8}", desc:"+10% discount, +20% bank interest",
      effects:[{type:"discount",perRank:0.10},{type:"bankInterest",perRank:0.20}], prereqs:[{node:"J2_DISC_BANK",rank:1}], exGroup:null },
    J4_VAULT_FOCUS: { tier:4, maxRank:3, name:"Vault Lord",         icon:"\u{1F512}", desc:"+bank interest per rank (10/30/70%)",
      effects:[{type:"bankInterestScaled",ranks:[0.10,0.30,0.70]}], prereqs:[{node:"J3_DISC_BANK2",rank:1}], exGroup:"j_tier4" },
    J4_BALANCED:    { tier:4, maxRank:3, name:"Jack of All Trades", icon:"\u2728",    desc:"+interest, +discount, +charisma per rank",
      effects:[{type:"bankInterestScaled",ranks:[0.10,0.20,0.30]},{type:"discountScaled",ranks:[0.10,0.20,0.30]},{type:"charismaScaled",ranks:[0.10,0.20,0.30]}], prereqs:[{node:"J3_DISC_BANK2",rank:1}], exGroup:"j_tier4" },
    J5_ALL_BOOST:   { tier:5, maxRank:1, name:"The Juice",          icon:"\u{1F525}", desc:"+30% price & +30% growth ALL crops",
      effects:[{type:"priceAll",perRank:0.30},{type:"growthAll",perRank:0.30}], prereqs:[{node:"J4_VAULT_FOCUS",rank:3,or:true},{node:"J4_BALANCED",rank:3,or:true}], exGroup:null },
  },
  layout: [
    { tier:1, nodes:[{id:"J1_DISCOUNT",col:1}] },
    { tier:2, nodes:[{id:"J2_DISC_BANK",col:1}] },
    { tier:3, nodes:[{id:"J3_DISC_BANK2",col:1}] },
    { tier:4, nodes:[{id:"J4_VAULT_FOCUS",col:0},{id:"J4_BALANCED",col:2}] },
    { tier:5, nodes:[{id:"J5_ALL_BOOST",col:1}] },
  ],
  connections: [
    ["J1_DISCOUNT","J2_DISC_BANK"],["J2_DISC_BANK","J3_DISC_BANK2"],
    ["J3_DISC_BANK2","J4_VAULT_FOCUS"],["J3_DISC_BANK2","J4_BALANCED"],
    ["J4_VAULT_FOCUS","J5_ALL_BOOST"],["J4_BALANCED","J5_ALL_BOOST"],
  ],
};

function mkTreeState(tree){ const s={}; Object.keys(tree.nodes).forEach(id=>{s[id]=0;}); return s; }

function canSpendPoint(tree,state,nodeId){
  const node=tree.nodes[nodeId];
  if(!node)return{ok:false,reason:"Unknown node"};
  if(state[nodeId]>=node.maxRank)return{ok:false,reason:"Max rank reached"};
  // Check prereqs (supports OR logic for T5)
  const hasOrPrereqs=node.prereqs.some(p=>p.or);
  if(hasOrPrereqs){
    const anyMet=node.prereqs.filter(p=>p.or).some(p=>state[p.node]>=p.rank);
    if(!anyMet)return{ok:false,reason:"Need Tier 4 at MAX rank"};
  } else {
    for(const p of node.prereqs){
      if(state[p.node]<p.rank)return{ok:false,reason:"Need "+tree.nodes[p.node].name+" rank "+p.rank};
    }
  }
  // Check exclusivity group
  if(node.exGroup){
    const rivals=Object.entries(tree.nodes).filter(([id,n])=>n.exGroup===node.exGroup&&id!==nodeId);
    for(const [rid]of rivals){
      if(state[rid]>0)return{ok:false,reason:"Locked — chose "+tree.nodes[rid].name+" instead"};
    }
  }
  return{ok:true};
}

function computeTreeModifiers(tree,state){
  const price={}; const growth={};
  // Initialize all crops that appear in this tree's effects
  Object.values(tree.nodes).forEach(node=>{
    node.effects.forEach(eff=>{eff.fruits.forEach(f=>{if(!(f in price)){price[f]=0;growth[f]=0;}});});
  });
  Object.entries(tree.nodes).forEach(([id,node])=>{
    const rank=state[id]||0;
    if(rank<=0)return;
    node.effects.forEach(eff=>{
      const bonus=eff.perRank*rank;
      eff.fruits.forEach(f=>{
        if(!(f in price)){price[f]=0;growth[f]=0;}
        if(eff.type==="price")price[f]+=bonus;
        if(eff.type==="growth")growth[f]+=bonus;
      });
    });
  });
  return{price,growth};
}

// Skill points: purchasable every 15 days, escalating price per tier
const SP_INTERVAL = 15;
// SP_PRICES per tree: 7 points each. Combined purchase order.
const SP_PRICES = [2000, 4000, 8000, 16000, 16000, 16000, 50000]; // 7 skill points total

const WEATHER = [
  { name: "Sunny", icon: "\u2600\uFE0F", effect: 1, desc: "Normal growing conditions.", rain: false },
  { name: "Rainy", icon: "\u{1F327}\uFE0F", effect: 1.3, desc: "Crops grow 30% faster! Auto-watered!", rain: true },
  { name: "Cloudy", icon: "\u26C5", effect: 0.9, desc: "Slightly slower growth.", rain: false },
  { name: "Warm", icon: "\u{1F324}\uFE0F", effect: 1.15, desc: "Crops grow 15% faster!", rain: false },
  { name: "Cold Snap", icon: "\u2744\uFE0F", effect: 0.7, desc: "Crops grow 30% slower!", rain: false },
];
const TIPS = [
  "Diversify crops for variety bonus!", "Check TV daily for price changes!", "Wheat grows fastest but sells cheap.",
  "Strawberries are rare and valuable!", "Rain auto-waters all crops!", "Click fast for combo harvest bonus!",
  "Auto-Workers save time and coins!", "Sweet Potatoes have great margins.", "Sell when prices spike!",
  "Upgrade farm for more plots!", "Unwatered crops die after 2 days!", "Harvested crops last forever — no spoilage!",
  "Auto-Plant replants after harvest!", "Bananas are slow but valuable!", "Grapes yield huge amounts!",
  "Mangoes are the rarest and most valuable!", "Oranges are a solid mid-tier fruit!",
  "Yield Boost adds +10% per level, up to +50% more crops per harvest!", "Buy Auto-Water early to protect crops!",
  "Harvest All and Water All save time — one TX does everything!",
];
// Farm upgrade costs: start at 200, double each time
const FARM_UPG = [
  { plots: 9, cost: 0, name: "Starter Farm" },
  { plots: 16, cost: 400, name: "Small Farm" },
  { plots: 25, cost: 800, name: "Medium Farm" },
  { plots: 36, cost: 1600, name: "Large Farm" },
  { plots: 49, cost: 3200, name: "Grand Farm" },
];
const AW_COST = 1000;
const AP_COST = 1500;
// Yield Boost: 5 levels, starts at 500 — +10% harvest yield per level (max +50%)
const YB_COSTS = [500, 1000, 2000, 4000, 8000];

// GEAR SYSTEM
const GEAR_SLOTS = [
  { id: "head", name: "Head", icon: "\u{1F451}" },
  { id: "chest", name: "Chest", icon: "\u{1F455}" },
  { id: "waist", name: "Waist", icon: "\u{1FA73}" },
  { id: "wrist", name: "Wrist", icon: "\u231A" },
  { id: "legs", name: "Legs", icon: "\u{1F456}" },
  { id: "feet", name: "Feet", icon: "\u{1F462}" },
];
const GEAR_TIERS = [
  { id: "rare", name: "Rare", color: "#5B9BD5", speedBonus: 0.05, charismaBonus: 0, cost: 3000 },
  { id: "epic", name: "Epic", color: "#9B59B6", speedBonus: 0.15, charismaBonus: 0, cost: 9000 },
  { id: "mythic", name: "Mythic", color: "#FF6B81", speedBonus: 0.30, charismaBonus: 0.30, cost: 18000 },
];

function rand(a,b){ return Math.floor(Math.random()*(b-a+1))+a; }
function mkWeather(){ return WEATHER[rand(0,WEATHER.length-1)]; }
function mkPlot(){ return {crop:null,growthDay:0,watered:false,ready:false,dww:0,dead:false}; }

const PF = '"Press Start 2P","Courier New",monospace';
const GF = "https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap";

// ── Session snapshot helper ──────────────────────────────────────────────────
// Saves a confirmed-day snapshot to localStorage so that on the next page load
// the correct post-night state is restored rather than the stale chain state.
function _saveConfirmedSnapshot(addr: string, s: import('./cropBobContract').ChainGameState): void {
  const targetPlots = FARM_UPG[s.fLvl]?.plots ?? 9;
  const plots = Array.from({length: targetPlots}, (_, i) => i < s.plots.length ? s.plots[i] : mkPlot());
  const snap = { day: s.day, coins: s.coins, plots, inv: s.inv };
  try { localStorage.setItem(`cropbob_session_${addr}`, JSON.stringify(snap)); } catch { /* ignore */ }
}

export default function CropBob(){
  const [day,setDay]=useState(1);
  const [coins,setCoins]=useState(6);
  const [earned,setEarned]=useState(0);
  const [fLvl,setFLvl]=useState(0);
  const [plots,setPlots]=useState(Array.from({length:9},mkPlot));
  const [inv,setInv]=useState<Record<string,number>>({});
  const [seed,setSeed]=useState(null);
  const [wx,setWx]=useState(mkWeather());
  const [forecast,setForecast]=useState([mkWeather(),mkWeather(),mkWeather()]);
  const [scr,setScr]=useState("farm");
  const [hasAW,setHasAW]=useState(false);
  const [ahLv,setAhLv]=useState(0);
  const [hasAP,setHasAP]=useState(false);
  const [apCrop,setApCrop]=useState(null);
  const [notifs,setNotifs]=useState([]);
  const [harvTot,setHarvTot]=useState(0);
  const [harvLog,setHarvLog]=useState({});
  const [tut,setTut]=useState(true);
  const [combo,setCombo]=useState(0);
  // Gear: { head: null|"rare"|"epic"|"mythic", chest: ..., etc }
  const [gear,setGear]=useState({head:null,chest:null,waist:null,wrist:null,legs:null,feet:null});
  // Degen House state
  const [dgCard,setDgCard]=useState(null); // current card 1-13
  const [dgBet,setDgBet]=useState(null); // current bet amount
  const [dgResult,setDgResult]=useState(null); // {won:bool, newCard:int, payout:int, mult:string}
  const [dgPhase,setDgPhase]=useState("bet"); // "bet" | "guess" | "result"
  const [dgStats,setDgStats]=useState({wins:0,losses:0,netGold:0});
  // Bank vaults: array of 3, each tracks: locked gold, lock day, status
  // status: "idle" | "locked" | "claimable" | "cooldown"
  const [vaults,setVaults]=useState([
    {status:"idle",amount:0,lockDay:0,cooldownEnd:0},
    {status:"idle",amount:0,lockDay:0,cooldownEnd:0},
    {status:"idle",amount:0,lockDay:0,cooldownEnd:0},
    {status:"idle",amount:0,lockDay:0,cooldownEnd:0},
  ]);
  // Skill tree state
  const [tree1,setTree1]=useState(mkTreeState(SKILL_TREE_1));
  const [tree2,setTree2]=useState(mkTreeState(SKILL_TREE_2));
  const [tree3,setTree3]=useState(mkTreeState(SKILL_TREE_3));
  const [skillPts,setSkillPts]=useState(0);
  const [skillPtsBought,setSkillPtsBought]=useState(0); // total bought ever
  const [skillTab,setSkillTab]=useState(0); // 0 = tree1, 1 = tree2, 2 = tree3
  const [chosenTree,setChosenTree]=useState(null); // null = not chosen, 0/1/2 = locked
  const ct=useRef(null);
  const dayR=useRef(day); dayR.current=day;
  const coinR=useRef(coins); coinR.current=coins;
  const plotsR=useRef(plots); plotsR.current=plots;
  const invRef=useRef(inv); invRef.current=inv;
  const vaultsRef=useRef(vaults); vaultsRef.current=vaults;
  // Track which wallet we already loaded chain state for — prevents re-loading on wallet reconnects
  const chainLoadedForRef=useRef<string|null>(null);
  // Gate: only save session snapshot AFTER chain state has been loaded at least once.
  // Without this, the useEffect fires on wallet connect with default state (day=1) and
  // overwrites the real snapshot before loadStateFromChain has a chance to run.
  const chainStateLoaded=useRef(false);

  // ── OPNet wallet + chain state ──
  const { walletAddress, network, openConnectModal, disconnect, publicKey, address: walletAddressObj } = useWalletConnect();
  const isWalletConnected = publicKey !== null;
  // chainPhase: null | 'broadcasting' | 'confirming' | 'confirmed' | 'error'
  const [chainPhase, setChainPhase] = useState(null);
  const [chainTxid, setChainTxid] = useState(null);
  const [chainError, setChainError] = useState(null);
  const [confirmCountdown, setConfirmCountdown] = useState(60);
  const [pendingAction, setPendingAction] = useState<'harvest'|'water'|'sleep'|'plant'|'removeDead'|'sell'|'upgFarm'|'buySkillPt'|'spendSkill'|'gear'|'vault'|'autoWater'|'autoHarvest'|'autoPlant'|'autoPlantCrop'|null>(null);

  // ── Legacy BGOLD migration ──
  const [legacyBalance, setLegacyBalance] = useState<bigint>(0n);
  const [legacyClaimed, setLegacyClaimed] = useState(false);
  const [legacyClaiming, setLegacyClaiming] = useState(false);

  // ── Join flow: landing page state ──
  const [joined, setJoined] = useState(false);
  const [joinPhase, setJoinPhase] = useState<'broadcasting'|'confirming'|'confirmed'|null>(null);
  const [joinTxid, setJoinTxid] = useState<string|null>(null);
  const [joinError, setJoinError] = useState<string|null>(null);
  // onChainCoins: the coin value that was last saved to chain (-1 = not loaded yet).
  // Used to prevent withdrawGold from sending an amount the contract would reject.
  const [onChainCoins, setOnChainCoins] = useState(-1);
  const [bgBalance, setBgBalance] = useState<bigint>(0n);
  const [bgModal, setBgModal] = useState<null | 'withdraw' | 'deposit'>(null);
  const [bgAmount, setBgAmount] = useState('');
  // bgPending: tracks an in-flight BGOLD TX so Sleep is blocked (prevents slot1 conflict)
  // type: 'withdraw' | 'deposit-step1' (allowance) | 'deposit-step2' (actual deposit)
  const [bgPending, setBgPending] = useState<{type: string; amount: bigint} | null>(null);
  // Refs for bgBalance and bgPending — needed to access current values in async callbacks
  const bgBalanceRef=useRef(bgBalance); bgBalanceRef.current=bgBalance;
  const bgPendingRef=useRef(bgPending); bgPendingRef.current=bgPending;
  // Track chainPhase in a ref so the useEffect can read it without adding it as a dependency
  const chainPhaseRef=useRef(chainPhase); chainPhaseRef.current=chainPhase;

  const noti=useCallback((m)=>{ const id=Date.now()+Math.random(); setNotifs(p=>[...p.slice(-4),{id,m}]); setTimeout(()=>setNotifs(p=>p.filter(n=>n.id!==id)),3000); },[]);
  const click=useCallback(()=>{ setCombo(c=>c+1); if(ct.current)clearTimeout(ct.current); ct.current=setTimeout(()=>setCombo(0),2000); },[]);

  // Gear bonus calculations
  const gearSpeedBonus=useCallback(()=>{
    let bonus=0;
    Object.values(gear).forEach(tier=>{
      if(tier){const t=GEAR_TIERS.find(g=>g.id===tier); if(t)bonus+=t.speedBonus;}
    });
    return bonus;
  },[gear]);
  const gearCharisma=useCallback(()=>{
    let bonus=0;
    Object.values(gear).forEach(tier=>{
      if(tier){const t=GEAR_TIERS.find(g=>g.id===tier); if(t)bonus+=t.charismaBonus;}
    });
    return Math.round(bonus*100);
  },[gear]);
  const equippedCount=Object.values(gear).filter(Boolean).length;

  // DEGEN HOUSE: High-Low card game logic
  const CARD_NAMES=["","A","2","3","4","5","6","7","8","9","10","J","Q","K"];
  const CARD_SUITS=["\u2660","\u2665","\u2666","\u2663"];
  // Payout multipliers with ~12% house edge. Key = shown card, value = {hi: multiplier, lo: multiplier}
  // 0 means that direction is not allowed (e.g., can't go lower than Ace)
  const PAYOUTS={
    1:{hi:1.05,lo:0},  2:{hi:1.08,lo:0},  3:{hi:1.15,lo:8.0},
    4:{hi:1.2,lo:4.2},  5:{hi:1.35,lo:3.0}, 6:{hi:1.5,lo:2.3},
    7:{hi:1.7,lo:1.7},  8:{hi:2.3,lo:1.5},  9:{hi:3.0,lo:1.35},
    10:{hi:4.2,lo:1.2}, 11:{hi:8.0,lo:1.15},12:{hi:0,lo:1.08},13:{hi:0,lo:1.05},
  };
  const dgStartRound=useCallback((betAmt)=>{
    if(coins<betAmt){noti("Need "+betAmt+"g to bet!");return;}
    setCoins(c=>c-betAmt);
    setDgBet(betAmt);
    setDgCard(rand(1,13));
    setDgResult(null);
    setDgPhase("guess");
  },[coins,noti]);

  const dgGuess=useCallback((dir)=>{ // dir = "hi" or "lo"
    const newCard=rand(1,13);
    const won=(dir==="hi"&&newCard>dgCard)||(dir==="lo"&&newCard<dgCard);
    const mult=PAYOUTS[dgCard][dir];
    const payout=won?Math.floor(dgBet*mult):0;
    if(won){
      setCoins(c=>c+payout);
      setDgStats(s=>({wins:s.wins+1,losses:s.losses,netGold:s.netGold+payout-dgBet}));
    } else {
      setDgStats(s=>({wins:s.wins,losses:s.losses+1,netGold:s.netGold-dgBet}));
    }
    setDgResult({won,newCard,payout,mult:mult.toFixed(2)+"x"});
    setDgPhase("result");
  },[dgCard,dgBet]);

  const dgCardDisplay=useCallback((val)=>{
    const suit=CARD_SUITS[val%4];
    const isRed=val%4===1||val%4===2;
    return{name:CARD_NAMES[val],suit,isRed};
  },[]);

  // Node ID → index mapping for skill tree spending (must be before spendOnTree)
  const TREE1_NODE_INDEX: Record<string,number> = {
    T1_ALL_PRICE:0, T2_BERRY_PRICE:1, T2_TROPICAL_PRICE:2, T3_BERRY_PRICE:3,
    T3_TROPICAL_PRICE:4, T4_STRAWBERRY_FOCUS:5, T4_GRAPES_BANANA:6,
    T4_TOMATO_ORANGE:7, T4_MANGO_FOCUS:8, T5_ALL_GROWTH:9,
  };
  const TREE2_NODE_INDEX: Record<string,number> = {
    V1_ALL_GROWTH:0, V2_ROOT_GROWTH:1, V2_GRAIN_GROWTH:2, V3_ROOT_GROWTH:3,
    V3_GRAIN_GROWTH:4, V4_ONION_FOCUS:5, V4_POTATO_CORN:6,
    V4_WHEAT_CARROT:7, V4_SWEETPOTATO_FOCUS:8, V5_ALL_PRICE:9,
  };
  const TREE3_NODE_INDEX: Record<string,number> = {
    J1_DISCOUNT:0, J2_DISC_BANK:1, J3_DISC_BANK2:2,
    J4_VAULT_FOCUS:3, J4_BALANCED:4, J5_ALL_BOOST:5,
  };

  // ── Generic TX helper: guards, broadcasts, waits, and notifies ──
  const sendGameTx = useCallback(async (
    action: 'harvest'|'water'|'sleep'|'plant'|'removeDead'|'sell'|'upgFarm'|'buySkillPt'|'spendSkill'|'gear'|'vault'|'autoWater'|'autoHarvest'|'autoPlant'|'autoPlantCrop'|null,
    label: string,
    fn: () => Promise<{success: boolean; txid?: string; error?: string}>,
    onSuccess?: () => void,
  ) => {
    if (!isWalletConnected || !walletAddress || !walletAddressObj || !network) {
      noti("Connect wallet!"); return;
    }
    if (chainPhase !== null) { noti("TX already in progress — wait for confirmation"); return; }
    setChainPhase('broadcasting'); setChainError(null); setChainTxid(null);
    setPendingAction(action);
    try {
      const result = await fn();
      if (!result.success) {
        setChainPhase('error'); setChainError(result.error ?? 'TX failed');
        setPendingAction(null); return;
      }
      const txid = result.txid ?? '';
      setChainTxid(txid);
      setChainPhase('confirming');
      noti(`⛓ ${label} TX sent! Waiting for block (~10 min)...`);
      if (txid) {
        const confirmed = await waitForTxConfirmed(txid, network);
        if (confirmed) {
          setChainPhase('confirmed');
          noti(`✅ ${label} confirmed!`);
          onSuccess?.();
        } else {
          setChainPhase('error');
          setChainError(`${label} timed out — TX may still confirm. Refresh in a few minutes.`);
        }
      }
      setPendingAction(null);
    } catch(e) {
      setChainPhase('error'); setChainError(String(e).slice(0, 120));
      setPendingAction(null);
    }
  }, [isWalletConnected, walletAddress, walletAddressObj, network, chainPhase, noti]);

  // BANK VAULT SYSTEM
  const VAULT_OPTS=[
    {deposit:1000,days:10,interest:0.05,label:"Starter Vault"},
    {deposit:10000,days:30,interest:0.10,label:"Bronze Vault"},
    {deposit:25000,days:50,interest:0.30,label:"Silver Vault"},
    {deposit:65000,days:100,interest:0.80,label:"Gold Vault"},
  ];
  const VAULT_CD=7; // cooldown days after claiming

  const vaultLock=useCallback(async (vi: number)=>{
    const opt=VAULT_OPTS[vi];
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    await sendGameTx('vault','🔒 Lock Vault',()=>lockVaultOnChain(vi, walletAddress, walletAddressObj, network));
  },[noti,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  const vaultClaim=useCallback(async (vi: number)=>{
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    await sendGameTx('vault','💰 Claim Vault',()=>claimVaultOnChain(vi, walletAddress, walletAddressObj, network));
  },[noti,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  // Skill tree functions - lock to ONE tree on first spend (all on-chain now)
  const spendOnTree=useCallback(async (treeIdx: number, treeConfig, treeState, nodeId: string)=>{
    if(skillPts<=0){noti("No skill points!");return;}
    if(chosenTree!==null&&chosenTree!==treeIdx){noti("You've committed to "+[SKILL_TREE_1,SKILL_TREE_2,SKILL_TREE_3][chosenTree].name+"!");return;}
    const check=canSpendPoint(treeConfig,treeState,nodeId);
    if(!check.ok){noti(check.reason);return;}
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    const nodeIndexMap = [TREE1_NODE_INDEX, TREE2_NODE_INDEX, TREE3_NODE_INDEX][treeIdx] ?? {};
    const nodeIdx = nodeIndexMap[nodeId];
    if(nodeIdx === undefined){noti("Unknown node: "+nodeId);return;}
    const node=treeConfig.nodes[nodeId];
    await sendGameTx('spendSkill','🌟 Skill: '+node.name,()=>spendSkillPointOnChain(treeIdx, nodeIdx, walletAddress, walletAddressObj, network));
  },[skillPts,noti,chosenTree,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx,TREE1_NODE_INDEX,TREE2_NODE_INDEX,TREE3_NODE_INDEX]);

  const spendT1=useCallback((nodeId)=>spendOnTree(0,SKILL_TREE_1,tree1,nodeId),[spendOnTree,tree1]);
  const spendT2=useCallback((nodeId)=>spendOnTree(1,SKILL_TREE_2,tree2,nodeId),[spendOnTree,tree2]);
  const spendT3=useCallback((nodeId)=>spendOnTree(2,SKILL_TREE_3,tree3,nodeId),[spendOnTree,tree3]);

  // Skill point purchase system - 7 points max
  const maxSPAvailable=Math.floor(day/SP_INTERVAL);
  const spCanBuy=skillPtsBought<maxSPAvailable&&skillPtsBought<7;
  const spNextPrice=SP_PRICES[Math.min(skillPtsBought,SP_PRICES.length-1)];
  const spNextUnlockDay=(skillPtsBought+1)*SP_INTERVAL;

  // Compute modifiers from ALL 3 trees, merge additively
  const tree1Mods=computeTreeModifiers(SKILL_TREE_1,tree1);
  const tree2Mods=computeTreeModifiers(SKILL_TREE_2,tree2);

  // Tree 3 special computation (discount, bankInterest, charisma, priceAll, growthAll)
  const tree3Mods=(()=>{
    let discount=0, bankInterest=0, charisma=0, priceAll=0, growthAll=0;
    Object.entries(SKILL_TREE_3.nodes).forEach(([id,node])=>{
      const rank=tree3[id]||0; if(rank<=0)return;
      node.effects.forEach(eff=>{
        if(eff.type==="discount")discount+=eff.perRank*rank;
        else if(eff.type==="bankInterest")bankInterest+=eff.perRank*rank;
        else if(eff.type==="bankInterestScaled")bankInterest+=(eff.ranks[rank-1]||0);
        else if(eff.type==="discountScaled")discount+=(eff.ranks[rank-1]||0);
        else if(eff.type==="charismaScaled")charisma+=(eff.ranks[rank-1]||0);
        else if(eff.type==="priceAll")priceAll+=eff.perRank*rank;
        else if(eff.type==="growthAll")growthAll+=eff.perRank*rank;
      });
    });
    return{discount,bankInterest,charisma,priceAll,growthAll};
  })();

  // Merge all tree modifiers
  const treeMods={price:{},growth:{}};
  Object.keys(CROPS).forEach(k=>{
    treeMods.price[k]=(tree1Mods.price[k]||0)+(tree2Mods.price[k]||0)+tree3Mods.priceAll;
    treeMods.growth[k]=(tree1Mods.growth[k]||0)+(tree2Mods.growth[k]||0)+tree3Mods.growthAll;
  });
  const totalT1Spent=Object.values(tree1).reduce((s,v)=>s+v,0);
  const totalT2Spent=Object.values(tree2).reduce((s,v)=>s+v,0);
  const totalT3Spent=Object.values(tree3).reduce((s,v)=>s+v,0);
  const totalTreePtsSpent=totalT1Spent+totalT2Spent+totalT3Spent;

  // Discount helper: apply tree3 discount to any cost
  const applyDiscount=useCallback((cost)=>Math.max(1,Math.round(cost*(1-tree3Mods.discount))),[tree3Mods.discount]);

  const buySkillPt=useCallback(async ()=>{
    if(skillPtsBought>=7){noti("All 7 skill points purchased!");return;}
    if(!spCanBuy){noti("Next skill point unlocks on Day "+spNextUnlockDay+"!");return;}
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    await sendGameTx('buySkillPt','⭐ Buy Skill Point',()=>buySkillPointOnChain(walletAddress, walletAddressObj, network));
  },[spCanBuy,noti,spNextUnlockDay,skillPtsBought,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  // ── Apply a loaded ChainGameState into React state ──
  const applyChainState = useCallback((saved: ChainGameState) => {
    setDay(saved.day);
    setCoins(saved.coins);
    setOnChainCoins(saved.coins);
    setEarned(saved.earned);
    setFLvl(saved.fLvl);
    setHasAW(saved.hasAW);
    setAhLv(saved.ahLv);
    setHasAP(saved.hasAP);
    setApCrop(saved.apCrop);
    setSkillPts(saved.skillPts);
    setSkillPtsBought(saved.skillPtsBought);
    setChosenTree(saved.chosenTree);
    setGear(saved.gear);
    setTree1(saved.tree1);
    setTree2(saved.tree2);
    setTree3(saved.tree3);

    // Restore plots (trim/extend to farm level)
    const targetPlots = FARM_UPG[saved.fLvl]?.plots ?? 9;
    setPlots(Array.from({length: targetPlots}, (_, i) =>
      i < saved.plots.length ? saved.plots[i] : mkPlot()
    ));

    // Restore inventory — simple counts (no spoilage)
    setInv(saved.inv);

    // Restore vaults — recalculate any status transitions based on saved.day
    const newVaults = saved.vaults.map((v, vi) => {
      const opt = VAULT_OPTS[vi];
      if (v.status === 'locked' && opt && saved.day - v.lockDay >= opt.days) {
        return {...v, status: 'claimable' as const};
      }
      if (v.status === 'cooldown' && saved.day >= v.cooldownEnd) {
        return {status: 'idle' as const, amount: 0, lockDay: 0, cooldownEnd: 0};
      }
      return {...v, status: v.status as 'idle'|'locked'|'claimable'|'cooldown'};
    });
    // Ensure we always have 4 vaults
    while (newVaults.length < 4) newVaults.push({status:'idle',amount:0,lockDay:0,cooldownEnd:0});
    setVaults(newVaults);

    // Genesis state: player just joined (day=1, coins=0, empty farm) → grant starting coins
    if (saved.day === 1 && saved.coins === 0 &&
        saved.plots.every(p => !p.crop) &&
        Object.keys(saved.inv).length === 0) {
      setCoins(6);
    }

    // Signal that chain state has been loaded — allows session snapshot saves to begin
    chainStateLoaded.current = true;
  }, []);

  // ── Chain: restore game state from blockchain on wallet connect ──
  const loadStateFromChain = useCallback(async (addr, addrObj, net) => {
    if (!addr || !addrObj || !net) return;

    // ── Check for a pending TX from a previous session ──
    const pendingKey = `cropbob_pending_${addr}`;
    const pendingRaw = localStorage.getItem(pendingKey);
    if (pendingRaw) {
      try {
        const pending = JSON.parse(pendingRaw) as {txid: string|null; targetDay: number};
        noti("Checking pending transaction...");

        // Quick check: did the TX already confirm while we were away?
        // Import getProvider at module level; use loadGameState which we know works
        const savedNow = await loadGameState(addr, addrObj, net);
        if (savedNow && savedNow.day >= pending.targetDay) {
          // TX confirmed! Save session snapshot then reload for a clean start
          localStorage.removeItem(pendingKey);
          _saveConfirmedSnapshot(addr, savedNow);
          setChainPhase('confirmed');
          noti("Transaction confirmed! Day "+savedNow.day+" \u2705 Reloading...");
          setTimeout(() => { window.location.reload(); }, 1500);
          return;
        }

        // TX not yet confirmed — resume polling silently in background
        noti("Block not confirmed yet. Waiting... (~5-15 min)");
        setChainPhase('confirming');
        if (pending.txid) setChainTxid(pending.txid);

        const deadline = Date.now() + 900_000;
        const poll = async () => {
          const s = await loadGameState(addr, addrObj, net);
          if (s && s.day >= pending.targetDay) {
            localStorage.removeItem(pendingKey);
            _saveConfirmedSnapshot(addr, s);
            setChainPhase('confirmed');
            noti("Block confirmed! Day "+s.day+" \u2705 Reloading...");
            setTimeout(() => { window.location.reload(); }, 1500);
          } else if (Date.now() < deadline) {
            setTimeout(poll, 15_000);
          } else {
            setChainPhase('error');
            setChainError('Block confirmation timed out. Please refresh.');
            localStorage.removeItem(pendingKey);
          }
        };
        setTimeout(poll, 15_000);
        return; // don't load old state while TX is pending
      } catch {
        localStorage.removeItem(pendingKey);
      }
    }

    // ── Check for a pending join TX (player closed browser mid-join) ──
    const joinPendKey = `cropbob_pending_join_${addr}`;
    const joinPendRaw = localStorage.getItem(joinPendKey);
    if (joinPendRaw) {
      try {
        const { txid } = JSON.parse(joinPendRaw) as { txid: string };
        const already = await loadGameState(addr, addrObj, net);
        if (already && already.day >= 1) {
          localStorage.removeItem(joinPendKey);
          applyChainState(already);
          setJoined(true);
          noti("Joined! Day "+already.day+" \u2705");
          return;
        }
        // TX not yet confirmed — resume polling
        noti("Join TX still pending... waiting for block");
        setJoinPhase('confirming');
        setJoinTxid(txid);
        const confirmed = await waitForTxConfirmed(txid, net);
        localStorage.removeItem(joinPendKey);
        if (confirmed) {
          setJoinPhase('confirmed');
          // No auto-reload — player clicks Enter the Farm button
        } else {
          setJoinPhase(null);
          setJoinError('TX may still confirm — refresh to check.');
        }
        return;
      } catch {
        localStorage.removeItem(joinPendKey);
      }
    }

    // ── Normal load ──
    noti("Loading save from chain...");
    try {
      const saved = await loadGameState(addr, addrObj, net);
      // No save at all, OR save exists but player hasn't joined yet (day=0) → show landing
      if (!saved || saved.day < 1) {
        noti("Welcome, new farmer!");
        setJoined(false);
        return;
      }
      applyChainState(saved);
      setJoined(true);

      // Restore intra-day progress (harvests, coins earned, planting since last Sleep)
      // Clear stale harvest/water pending keys — these are never resumed on reload
      localStorage.removeItem(`cropbob_pending_harvest_${addr}`);
      localStorage.removeItem(`cropbob_pending_water_${addr}`);

      const sessionKey = `cropbob_session_${addr}`;
      const sessionRaw = localStorage.getItem(sessionKey);
      if (sessionRaw) {
        try {
          const snap = JSON.parse(sessionRaw) as {day: number; coins: number; plots: PlotState[]; inv: Record<string, number>; bgBalance?: string};
          if (snap.day === saved.day) {
            // Coins: chain is authoritative. All coin mutations (plantSeed, sellCrops,
            // withdrawGold, depositGold) go through on-chain TXs that write slot1.
            // Restoring stale snapshot coins would hide gold earned from selling crops.
            // Plots, inventory: also always from chain (harvestAll/sellCrops write slots).
            if (snap.bgBalance) setBgBalance(BigInt(snap.bgBalance));
          } else {
            localStorage.removeItem(sessionKey);
          }
        } catch {
          localStorage.removeItem(sessionKey);
        }
      }

      // Check for a pending BGOLD operation from a previous session
      const bgPendKey = `cropbob_pending_bgold_${addr}`;
      const bgPendRaw = localStorage.getItem(bgPendKey);
      if (bgPendRaw) {
        try {
          const bgPend = JSON.parse(bgPendRaw) as {type: string; amount: string};
          setBgPending({ type: bgPend.type, amount: BigInt(bgPend.amount) });
          noti("BGOLD operation still pending — Sleep blocked until TX confirms.");
        } catch {
          localStorage.removeItem(bgPendKey);
        }
      }

      noti("Game restored from chain! Day "+saved.day+" \u2705");

      // ── Check for unclaimed BGOLD from old contract deployments ──
      // Only check if not already claimed this session
      const claimKey = `cropbob_legacy_claimed_${addr}`;
      if (!localStorage.getItem(claimKey)) {
        try {
          const legacy = await queryLegacyBalance(addrObj, net);
          if (legacy > 0n) setLegacyBalance(legacy);
        } catch { /* silently skip */ }
      }
    } catch(e) {
      noti("Chain load error: "+String(e).slice(0,40));
    }
  },[noti, applyChainState]);

  // Load from chain ONCE per wallet address — DO NOT reload during an active TX
  useEffect(()=>{
    if(isWalletConnected && walletAddress && walletAddressObj && network){
      if(chainLoadedForRef.current !== walletAddress){
        // If mid-transaction, mark as "loaded" but skip state reload to avoid wiping in-flight state
        if(chainPhaseRef.current === 'broadcasting' || chainPhaseRef.current === 'confirming' || chainPhaseRef.current === 'confirmed'){
          chainLoadedForRef.current = walletAddress;
          return;
        }
        chainLoadedForRef.current = walletAddress;
        loadStateFromChain(walletAddress, walletAddressObj, network);
      }
    } else if(!isWalletConnected){
      // Only reset the guard if NOT mid-transaction (wallet can temporarily disconnect during TX wait)
      if(chainPhaseRef.current === null || chainPhaseRef.current === 'error'){
        chainLoadedForRef.current = null;
      }
    }
  },[isWalletConnected, walletAddress, walletAddressObj, network, loadStateFromChain]);

  // ── Session snapshot: persist intra-day state to localStorage so reloads don't lose progress ──
  // IMPORTANT: only saves after chain state has loaded (chainStateLoaded.current).
  // Without this guard the effect fires immediately on wallet connect with default
  // state (day=1, empty plots) and OVERWRITES the real snapshot before the chain loads.
  useEffect(() => {
    if (!walletAddress || day <= 0 || !chainStateLoaded.current) return;
    // Include bgBalance so reloads show the correct (possibly optimistic) balance
    const snap = { day, coins, plots, inv, bgBalance: bgBalanceRef.current.toString() };
    try {
      localStorage.setItem(`cropbob_session_${walletAddress}`, JSON.stringify(snap));
    } catch { /* storage full — ignore */ }
  }, [day, coins, plots, inv, bgBalance, walletAddress]);

  // ── BobGold balance loader ──
  const bgLoadBalance = useCallback(async () => {
    if (!isWalletConnected || !walletAddressObj || !network) return;
    try {
      const bal = await getBobGoldBalance(walletAddressObj, network);
      setBgBalance(bal);
    } catch { /* silently fail */ }
  }, [isWalletConnected, walletAddressObj, network]);

  // Load BGOLD balance whenever wallet connects
  useEffect(() => { void bgLoadBalance(); }, [bgLoadBalance]);

  // Periodic bgBalance refresh:
  //  - Every 30s when a BGOLD TX is pending (fast confirmation detection)
  //  - Every 90s otherwise (keeps displayed balance fresh)
  useEffect(() => {
    if (!isWalletConnected) return;
    const interval = bgPending ? 30_000 : 90_000;
    const iv = setInterval(() => { void bgLoadBalance(); }, interval);
    return () => clearInterval(iv);
  }, [isWalletConnected, bgPending, bgLoadBalance]);

  // ── BobGold withdraw: coins → BGOLD tokens ──
  const handleWithdraw = useCallback(async (amountStr: string) => {
    if (!isWalletConnected || !walletAddress || !walletAddressObj || !network) {
      noti("Connect wallet first!"); return;
    }
    if (bgPendingRef.current) {
      noti("BGOLD operation already pending — wait for TX confirmation!"); return;
    }
    const amount = BigInt(Math.floor(Number(amountStr)));
    if (amount <= 0n) { noti("Enter a valid amount!"); return; }
    // Use on-chain balance as the authority — all coin mutations go through on-chain TXs
    // so onChainCoins (set by applyChainState + sell/plant optimistic updates) is always current.
    // Falling back to the UI coins state when onChainCoins hasn't loaded yet.
    const effectiveBal = onChainCoins >= 0 ? onChainCoins : coins;
    if (Number(amount) > effectiveBal) {
      noti(`Not enough coins. On-chain balance: ${effectiveBal}g`);
      return;
    }
    setChainPhase('broadcasting');
    setChainError(null);
    try {
      const result = await withdrawGold(amount, walletAddress, walletAddressObj, network);
      if (!result.success) {
        setChainPhase('error');
        setChainError(result.error ?? 'Withdraw failed');
        return;
      }
      setChainPhase(null);

      // Optimistically reduce coins and increase bgBalance immediately.
      // Use onChainCoins as the source so client-side degen losses don't
      // compound into a negative display balance.
      const newOnChain = Math.max(0, onChainCoins - Number(amount));
      setCoins(newOnChain);
      setOnChainCoins(newOnChain);
      const optimisticBal = bgBalanceRef.current + amount;
      setBgBalance(optimisticBal);

      // Mark as pending to BLOCK SLEEP until confirmed (prevents slot1 conflict)
      const pending = { type: 'withdraw', amount };
      setBgPending(pending);
      localStorage.setItem(`cropbob_pending_bgold_${walletAddress}`, JSON.stringify({
        type: 'withdraw', amount: amount.toString(),
      }));

      noti(`⛓ Withdraw TX sent! ${amount} BGOLD being minted (~10 min). Sleep blocked.`);

      // Poll for BGOLD balance to update on-chain, then clear pending
      const deadline = Date.now() + 900_000; // 15 min
      const pollWithdraw = async () => {
        try {
          const bal = await getBobGoldBalance(walletAddressObj, network);
          if (bal >= optimisticBal) {
            setBgBalance(bal);
            setBgPending(null);
            localStorage.removeItem(`cropbob_pending_bgold_${walletAddress}`);
            noti(`✅ ${amount} BGOLD confirmed in your wallet! Sleep is now enabled.`);
            return;
          }
        } catch { /* ignore — keep polling */ }
        if (Date.now() < deadline) {
          setTimeout(pollWithdraw, 30_000);
        } else {
          // Timed out — clear pending anyway, BGOLD is probably in wallet
          setBgPending(null);
          localStorage.removeItem(`cropbob_pending_bgold_${walletAddress}`);
          noti("BGOLD TX timed out polling — check your wallet balance.");
          void bgLoadBalance();
        }
      };
      setTimeout(pollWithdraw, 30_000);
    } catch(e) {
      setChainPhase('error');
      setChainError(String(e).slice(0, 120));
    }
  }, [isWalletConnected, walletAddress, walletAddressObj, network, coins, onChainCoins, noti, bgLoadBalance]);

  // ── BobGold deposit: BGOLD tokens → coins (2 separate Bitcoin TXs) ──
  // Step 1: BobGold.increaseAllowance(CropBobGame, amount) — must confirm first
  // Step 2: CropBobGame.depositGold(amount) — sent after allowance confirms
  const handleDeposit = useCallback(async (amountStr: string) => {
    if (!isWalletConnected || !walletAddress || !walletAddressObj || !network) {
      noti("Connect wallet first!"); return;
    }
    if (bgPendingRef.current) {
      noti("BGOLD operation already pending — wait for TX confirmation!"); return;
    }
    const amount = BigInt(Math.floor(Number(amountStr)));
    if (amount <= 0n) { noti("Enter a valid amount!"); return; }
    if (amount > bgBalance) { noti("Not enough BGOLD!"); return; }

    // ── STEP 1: Send allowance TX ──
    setChainPhase('broadcasting');
    setChainError(null);
    let approveResult;
    try {
      approveResult = await increaseAllowance(amount, walletAddress, walletAddressObj, network);
    } catch(e) {
      setChainPhase('error');
      setChainError(String(e).slice(0, 120));
      return;
    }
    if (!approveResult.success) {
      setChainPhase('error');
      setChainError(approveResult.error ?? 'Allowance TX failed');
      return;
    }
    setChainPhase(null);

    // Mark as pending step 1 (blocks sleep)
    setBgPending({ type: 'deposit-step1', amount });
    localStorage.setItem(`cropbob_pending_bgold_${walletAddress}`, JSON.stringify({
      type: 'deposit-step1', amount: amount.toString(),
    }));
    noti(`⛓ Deposit step 1/2: Allowance TX sent. Waiting for block (~10 min)...`);

    // ── Poll for allowance to confirm, then send step 2 ──
    const deadline = Date.now() + 900_000; // 15 min
    const pollAllowance = async () => {
      try {
        const allowance = await getAllowance(walletAddressObj, network);
        if (allowance >= amount) {
          // Allowance confirmed — send step 2
          setBgPending({ type: 'deposit-step2', amount });
          localStorage.setItem(`cropbob_pending_bgold_${walletAddress}`, JSON.stringify({
            type: 'deposit-step2', amount: amount.toString(),
          }));
          noti(`⛓ Deposit step 2/2: Sending deposit TX...`);

          let depositResult;
          try {
            depositResult = await depositGold(amount, walletAddress, walletAddressObj, network);
          } catch(e) {
            setBgPending(null);
            localStorage.removeItem(`cropbob_pending_bgold_${walletAddress}`);
            noti("Deposit step 2 failed: " + String(e).slice(0, 80));
            return;
          }
          if (!depositResult.success) {
            setBgPending(null);
            localStorage.removeItem(`cropbob_pending_bgold_${walletAddress}`);
            noti("Deposit step 2 failed: " + (depositResult.error ?? 'unknown'));
            return;
          }

          // Optimistically update coins and bgBalance
          setCoins(c => c + Number(amount));
          setOnChainCoins(prev => prev >= 0 ? prev + Number(amount) : prev);
          setBgBalance(prev => prev >= amount ? prev - amount : 0n);
          setBgPending(null);
          localStorage.removeItem(`cropbob_pending_bgold_${walletAddress}`);
          noti(`✅ Deposited ${amount} BGOLD → ${amount}g coins! Sleep is now enabled.`);
          void bgLoadBalance();
          return;
        }
      } catch { /* ignore */ }

      if (Date.now() < deadline) {
        setTimeout(pollAllowance, 30_000);
      } else {
        setBgPending(null);
        localStorage.removeItem(`cropbob_pending_bgold_${walletAddress}`);
        noti("Deposit allowance timed out. Try again.");
      }
    };
    setTimeout(pollAllowance, 30_000);
  }, [isWalletConnected, walletAddress, walletAddressObj, network, bgBalance, noti, bgLoadBalance]);

  // Bank interest bonus from tree3
  const bankInterestBonus=tree3Mods.bankInterest;

  // Tree3 charisma bonus (adds to gear charisma)
  const tree3Charisma=tree3Mods.charisma;

  // Helper: get effective sell price for a crop (market price + all skill tree bonuses)
  const getEffectivePrice=useCallback((k,baseP)=>{
    const bonus=treeMods.price[k]||0;
    return Math.round(baseP*(1+bonus));
  },[treeMods]);

  // Helper: get skill tree growth bonus for a crop (all trees combined)
  const treeGrowthBonus=useCallback((k)=>{
    return treeMods.growth[k]||0;
  },[treeMods]);

  const totalInv=useCallback(()=>Object.values(inv).reduce((s,v)=>s+v,0),[inv]);
  const addInv=useCallback((k: string,a: number)=>setInv((p: Record<string,number>)=>({...p,[k]:Math.min(127,(p[k]??0)+a)})),[]);

  const plant=useCallback(async (i: number)=>{
    if(!seed){noti("Select a seed from Shop first!");return;}
    const c=CROPS[seed];
    const p=plots[i];
    if(p.crop&&!p.dead){noti("Plot occupied!");return;}
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    // Optimistic deduction — TX will enforce on-chain; reloading restores correct balance if TX fails
    setCoins(prev=>Math.max(0, prev-c.seedCost));
    await sendGameTx('plant', '🌱 Plant', ()=>plantSeedOnChain(i, seed, walletAddress, walletAddressObj, network), ()=>{ /* reload on confirm */ });
    click();
  },[seed,plots,noti,click,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  // Plant all empty (or dead) plots with the selected seed — one TX
  const handlePlantAll=useCallback(async ()=>{
    if(!seed){noti("Select a seed in Shop first!");return;}
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    const c=CROPS[seed];
    // Collect all empty/dead plots (up to 48)
    const targets=plots
      .map((p,i)=>({p,i}))
      .filter(({p})=>!p.crop||p.dead)
      .slice(0,48);
    if(targets.length===0){noti("No empty plots to plant!");return;}
    const totalCost=targets.length*c.seedCost;
    if(coins<totalCost){noti(`Need ${totalCost}g (have ${coins}g)`);return;}
    // Optimistic deduction
    setCoins(prev=>Math.max(0,prev-totalCost));
    const seedList=targets.map(({i})=>({plotIndex:i,cropKey:seed}));
    await sendGameTx('plant',`🌱 Plant All (${targets.length})`,
      ()=>plantSeedsOnChain(seedList,walletAddress,walletAddressObj,network));
    click();
  },[seed,plots,coins,noti,click,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  const removeDead=useCallback(async (i: number)=>{
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    await sendGameTx('removeDead','🗑 Remove Dead',()=>removeDeadOnChain(i, walletAddress, walletAddressObj, network));
  },[noti,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  const sell=useCallback(async (k: string)=>{
    const amt=(inv[k]??0); if(!amt){noti("No crops to sell!");return;}
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    const c=CROPS[k];
    // Optimistic update — contract uses base price (no skill bonus on-chain)
    const revenue = amt * c.basePrice;
    setInv((p: Record<string,number>)=>{const n={...p};delete n[k];return n;});
    setCoins(prev=>prev+revenue);
    setEarned(prev=>prev+revenue);
    setOnChainCoins(prev=>Math.max(0,prev)+revenue);
    await sendGameTx('sell','💰 Sell Crops',()=>sellCropsOnChain(k, walletAddress, walletAddressObj, network));
  },[inv,noti,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  // ── sleep: broadcast sleepOnChain TX → wait for block → reload ──
  const sleep=useCallback(async()=>{
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){
      noti("Connect your wallet!"); return;
    }
    if(chainPhase!==null){ noti("TX already in progress"); return; }
    if(bgPendingRef.current){
      const t=bgPendingRef.current.type;
      const label=t==='withdraw'?'Withdraw':'Deposit';
      noti(`⛓ BGOLD ${label} TX pending — wait for block confirmation before sleeping!`);
      return;
    }
    const targetDay=day+1;
    setChainPhase('broadcasting'); setChainError(null); setChainTxid(null);
    setPendingAction('sleep');
    const pendingKey=`cropbob_pending_${walletAddress}`;
    localStorage.setItem(pendingKey, JSON.stringify({txid:null, targetDay}));
    try {
      const result=await sleepOnChain(walletAddress, walletAddressObj, network);
      if(!result.success){
        localStorage.removeItem(pendingKey);
        setChainPhase('error'); setChainError(result.error??'Transaction rejected');
        setPendingAction(null);
        noti("Tx failed: "+(result.error??'unknown'));
        return;
      }
      const txid=result.txid??'';
      setChainTxid(txid);
      setChainPhase('confirming');
      localStorage.setItem(pendingKey, JSON.stringify({txid, targetDay}));
      noti("\u{1F6CF}\uFE0F Tx sent! Waiting for block (~5-15 min)...");
      const confirmed=await waitForDayAdvance(targetDay, walletAddressObj, network);
      localStorage.removeItem(pendingKey);
      if(!confirmed){
        setChainPhase('error');
        setChainError('Block confirmation timed out. Your TX may still confirm — refresh in a few minutes.');
        setPendingAction(null);
        noti('Timed out waiting for block. TX may still confirm.');
        return;
      }
      setChainPhase('confirmed');
      noti("Block confirmed! Day "+targetDay+" \u2705");
      const snap={
        day: targetDay,
        coins: coinR.current,
        plots: plotsR.current,
        inv: invRef.current,
        bgBalance: bgBalanceRef.current.toString(),
      };
      if(walletAddress){
        try { localStorage.setItem(`cropbob_session_${walletAddress}`, JSON.stringify(snap)); } catch { /* ignore */ }
      }
      // No auto-reload — player clicks the reload button
    } catch(e){
      localStorage.removeItem(pendingKey);
      const errMsg=String(e).includes('Insufficient UTXOs')||String(e).includes('Available: 0')
        ?'Insufficient UTXOs — fund your wallet at https://signet.bc-2.jp/'
        :String(e).slice(0,120);
      setChainPhase('error'); setChainError(errMsg);
      setPendingAction(null);
      noti('Sleep failed: '+errMsg.slice(0,60));
    }
  },[isWalletConnected,walletAddress,walletAddressObj,network,chainPhase,day,bgPendingRef,noti]);

  // ── harvestAll: harvest all ready crops on-chain ──
  const handleHarvestAll=useCallback(async()=>{
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){
      noti("Connect wallet to harvest!"); return;
    }
    if(chainPhase!==null){ noti("TX already in progress"); return; }
    setChainPhase('broadcasting'); setChainError(null); setChainTxid(null);
    setPendingAction('harvest');
    try {
      const result=await harvestAllCrops(walletAddress, walletAddressObj, network);
      if(!result.success){
        setChainPhase('error'); setChainError(result.error??'Failed');
        setPendingAction(null); return;
      }
      const txid=result.txid??'';
      setChainTxid(txid);
      setChainPhase('confirming');
      noti("\u{1F33E} Harvest TX sent! Waiting for Bitcoin block (~10 min)...");
      localStorage.setItem(`cropbob_pending_harvest_${walletAddress}`, JSON.stringify({txid}));
      const confirmed=await waitForHarvestConfirm(txid, network);
      localStorage.removeItem(`cropbob_pending_harvest_${walletAddress}`);
      if(confirmed){
        noti("\u2705 Harvest confirmed!");
        setChainPhase('confirmed'); setPendingAction(null);
        // No auto-reload — player clicks reload button
      } else {
        setChainPhase('error'); setChainError('Harvest timed out — TX may still confirm. Refresh in a few minutes.');
        setPendingAction(null);
      }
    } catch(e){
      const errMsg=String(e).includes('Insufficient UTXOs')||String(e).includes('Available: 0')
        ?'Insufficient UTXOs — fund your wallet at https://signet.bc-2.jp/'
        :String(e).slice(0,120);
      setChainPhase('error'); setChainError(errMsg);
      setPendingAction(null);
    }
  },[isWalletConnected,walletAddress,walletAddressObj,network,chainPhase,noti]);

  // ── waterAll: water all eligible crops on-chain ──
  const handleWaterAll=useCallback(async()=>{
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){
      noti("Connect wallet to water!"); return;
    }
    if(chainPhase!==null){ noti("TX already in progress"); return; }
    setChainPhase('broadcasting'); setChainError(null); setChainTxid(null);
    setPendingAction('water');
    try {
      const result=await waterAllCrops(walletAddress, walletAddressObj, network);
      if(!result.success){
        setChainPhase('error'); setChainError(result.error??'Failed');
        setPendingAction(null); return;
      }
      const txid=result.txid??'';
      setChainTxid(txid);
      setChainPhase('confirming');
      noti("\u{1F4A7} Water TX sent! Waiting for Bitcoin block (~10 min)...");
      localStorage.setItem(`cropbob_pending_water_${walletAddress}`, JSON.stringify({txid}));
      const confirmed=await waitForWaterConfirm(txid, network);
      localStorage.removeItem(`cropbob_pending_water_${walletAddress}`);
      if(confirmed){
        noti("\u2705 Water confirmed!");
        setChainPhase('confirmed'); setPendingAction(null);
        // No auto-reload — player clicks reload button
      } else {
        setChainPhase('error'); setChainError('Water timed out — TX may still confirm. Refresh in a few minutes.');
        setPendingAction(null);
      }
    } catch(e){
      const errMsg=String(e).includes('Insufficient UTXOs')||String(e).includes('Available: 0')
        ?'Insufficient UTXOs — fund your wallet at https://signet.bc-2.jp/'
        :String(e).slice(0,120);
      setChainPhase('error'); setChainError(errMsg);
      setPendingAction(null);
    }
  },[isWalletConnected,walletAddress,walletAddressObj,network,chainPhase,noti]);

  // ── handleJoin: first-time join via sleep TX (day 0→1) ──
  const handleJoin=useCallback(async()=>{
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){
      openConnectModal(); return;
    }
    setJoinPhase('broadcasting'); setJoinError(null); setJoinTxid(null);
    try {
      const result=await sleepOnChain(walletAddress, walletAddressObj, network);
      if(!result.success){
        setJoinPhase(null); setJoinError(result.error??'Join failed — try again');
        return;
      }
      const txid=result.txid??'';
      setJoinTxid(txid);
      setJoinPhase('confirming');
      localStorage.setItem(`cropbob_pending_join_${walletAddress}`, JSON.stringify({txid}));
      const confirmed=await waitForTxConfirmed(txid, network);
      localStorage.removeItem(`cropbob_pending_join_${walletAddress}`);
      if(confirmed){
        setJoinPhase('confirmed');
        // No auto-reload — player clicks Enter the Farm button
      } else {
        setJoinPhase(null);
        setJoinError('TX timed out — it may still confirm. Refresh to check.');
      }
    } catch(e){
      setJoinPhase(null);
      setJoinError(String(e).slice(0,120));
    }
  },[isWalletConnected,walletAddress,walletAddressObj,network,openConnectModal]);

  const upgFarm=useCallback(async ()=>{
    const nl=fLvl+1; if(nl>=FARM_UPG.length){noti("Max level!");return;}
    if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
    await sendGameTx('upgFarm','🏡 Farm Upgrade',()=>upgradeFarmOnChain(walletAddress, walletAddressObj, network));
  },[fLvl,noti,isWalletConnected,walletAddress,walletAddressObj,network,sendGameTx]);

  // Auto-water (max power once bought)
  useEffect(()=>{
    if(!hasAW)return;
    const iv=setInterval(()=>{
      setPlots(p=>{let ch=false;const n=p.map(pl=>{
        if(!pl.crop||pl.dead||pl.watered||pl.ready)return pl;
        if(Math.random()<0.95){ch=true;return{...pl,watered:true,dww:0};}
        return pl;
      });return ch?n:p;});
    },2000);
    return()=>clearInterval(iv);
  },[hasAW]);

  useEffect(()=>{if(wx.rain)setPlots(p=>p.map(pl=>pl.crop&&!pl.watered&&!pl.ready&&!pl.dead?{...pl,watered:true,dww:0}:pl));},[wx]);

  const gs=Math.ceil(Math.sqrt(plots.length));
  const Btn=({cls,children,...rest})=><button className={"pixel-btn pixel-btn-"+(cls||"dark")} {...rest}>{children}</button>;

  // Pixel art robot cat farmer (CSS pixel art)
  const RobotCat=({size=48})=>{
    const s=size/12; // pixel scale
    const px=(x,y,c)=>({position:"absolute",left:x*s,top:y*s,width:s,height:s,background:c});
    return(<div style={{position:"relative",width:size,height:size,imageRendering:"pixelated",flexShrink:0}}>
      {/* Ears */}
      <div style={px(2,0,"#2a5a2a")}/><div style={px(3,0,"#2a5a2a")}/><div style={px(8,0,"#2a5a2a")}/><div style={px(9,0,"#2a5a2a")}/>
      <div style={px(1,1,"#2a5a2a")}/><div style={px(2,1,"#3a7a3a")}/><div style={px(3,1,"#3a7a3a")}/><div style={px(8,1,"#3a7a3a")}/><div style={px(9,1,"#3a7a3a")}/><div style={px(10,1,"#2a5a2a")}/>
      {/* Head */}
      <div style={px(3,2,"#2a5a2a")}/><div style={px(4,2,"#2a5a2a")}/><div style={px(5,2,"#2a5a2a")}/><div style={px(6,2,"#2a5a2a")}/><div style={px(7,2,"#2a5a2a")}/><div style={px(8,2,"#2a5a2a")}/>
      <div style={px(2,3,"#2a5a2a")}/><div style={px(3,3,"#1a1a2e")}/><div style={px(4,3,"#1a1a2e")}/><div style={px(5,3,"#2a5a2a")}/><div style={px(6,3,"#2a5a2a")}/><div style={px(7,3,"#1a1a2e")}/><div style={px(8,3,"#1a1a2e")}/><div style={px(9,3,"#2a5a2a")}/>
      {/* Eyes (green visor) */}
      <div style={px(3,4,"#00ff88")}/><div style={px(4,4,"#00ff88")}/><div style={px(7,4,"#00ff88")}/><div style={px(8,4,"#00ff88")}/>
      <div style={px(2,4,"#2a5a2a")}/><div style={px(5,4,"#2a5a2a")}/><div style={px(6,4,"#2a5a2a")}/><div style={px(9,4,"#2a5a2a")}/>
      {/* Mouth area */}
      <div style={px(3,5,"#3a7a3a")}/><div style={px(4,5,"#3a7a3a")}/><div style={px(5,5,"#FACC15")}/><div style={px(6,5,"#FACC15")}/><div style={px(7,5,"#3a7a3a")}/><div style={px(8,5,"#3a7a3a")}/>
      {/* Body (dark suit) */}
      <div style={px(3,6,"#1a1a3e")}/><div style={px(4,6,"#1a1a3e")}/><div style={px(5,6,"#2a2a5e")}/><div style={px(6,6,"#2a2a5e")}/><div style={px(7,6,"#1a1a3e")}/><div style={px(8,6,"#1a1a3e")}/>
      <div style={px(2,7,"#1a1a3e")}/><div style={px(3,7,"#1a1a3e")}/><div style={px(4,7,"#FACC15")}/><div style={px(5,7,"#1a1a3e")}/><div style={px(6,7,"#1a1a3e")}/><div style={px(7,7,"#FACC15")}/><div style={px(8,7,"#1a1a3e")}/><div style={px(9,7,"#1a1a3e")}/>
      <div style={px(2,8,"#1a1a3e")}/><div style={px(3,8,"#2a2a5e")}/><div style={px(4,8,"#2a2a5e")}/><div style={px(5,8,"#2a2a5e")}/><div style={px(6,8,"#2a2a5e")}/><div style={px(7,8,"#2a2a5e")}/><div style={px(8,8,"#2a2a5e")}/><div style={px(9,8,"#1a1a3e")}/>
      {/* Legs */}
      <div style={px(3,9,"#8B6914")}/><div style={px(4,9,"#8B6914")}/><div style={px(7,9,"#8B6914")}/><div style={px(8,9,"#8B6914")}/>
      <div style={px(3,10,"#6B4F10")}/><div style={px(4,10,"#6B4F10")}/><div style={px(7,10,"#6B4F10")}/><div style={px(8,10,"#6B4F10")}/>
    </div>);
  };

  // === DESIGN TOKENS ===
  const T={bg:"#0B0F1A",panel:"#131A2A",panel2:"#0F1524",border:"#2A334A",text:"#E6EAF2",muted:"#AAB3C5",green:"#4ADE80",gold:"#FACC15",cyan:"#22D3EE"};
  const pn={background:T.panel,border:`1px solid ${T.border}`};
  const pn2={background:T.panel2,border:`1px solid ${T.border}`};
  const boxStyle={background:T.panel,border:`1px solid ${T.border}`,padding:14,borderRadius:0};

  // ── LANDING PAGE — shown until player has a blockchain footprint (day ≥ 1) ──
  if(!joined){
    return(
      <>
        <link href={GF} rel="stylesheet"/>
        <style>{`
          @keyframes pulse{0%,100%{opacity:.6}50%{opacity:1}}
          @keyframes twinkle{0%,100%{opacity:.04}50%{opacity:.14}}
          *{box-sizing:border-box;margin:0;padding:0}
          body{background:#05081A;overflow:hidden}
          .pixel-btn{font-family:${PF};font-size:9px;padding:6px 10px;border:1px solid ${T.border};cursor:pointer;transition:filter .1s,transform .05s;text-transform:uppercase;letter-spacing:.5px;background:${T.panel2};color:${T.muted}}
          .pixel-btn:hover{filter:brightness(1.3)}.pixel-btn:active{transform:translateY(1px)}
          .pixel-btn-primary{background:#122B20;color:${T.green};border-color:${T.green}}
        `}</style>

        <div style={{position:"fixed",inset:0,background:"#05081A",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontFamily:PF,overflow:"hidden"}}>

          {/* Starfield */}
          {Array.from({length:40}).map((_,i)=>(
            <div key={i} style={{position:"absolute",left:((i*31+7)%100)+"%",top:((i*19+3)%100)+"%",width:i%9===0?2:1,height:i%9===0?2:1,background:"#fff",borderRadius:"50%",animation:`twinkle ${2+(i%4)*.7}s ${(i*.3)%2}s infinite`}}/>
          ))}

          {/* ── Join TX overlay ── */}
          {joinPhase&&(
            <div style={{position:"fixed",inset:0,background:"rgba(5,8,20,.97)",zIndex:100,display:"flex",alignItems:"center",justifyContent:"center"}}>
              <div style={{textAlign:"center",padding:40,maxWidth:460}}>
                <div style={{fontSize:40,marginBottom:20}}>{joinPhase==="broadcasting"?"📡":joinPhase==="confirmed"?"✅":"⛓"}</div>
                {joinPhase==="broadcasting"?<>
                  <div style={{color:T.gold,fontSize:11,marginBottom:12,fontFamily:PF}}>BROADCASTING TX</div>
                  <div style={{color:T.muted,fontSize:8,marginBottom:8}}>🌱 Joining the Cropping on-chain...</div>
                  <div style={{color:T.cyan,fontSize:8}}>Signing &amp; sending to OPNet...</div>
                </>:joinPhase==="confirming"?<>
                  <div style={{color:T.gold,fontSize:11,marginBottom:12,fontFamily:PF}}>AWAITING BLOCK</div>
                  <div style={{color:T.muted,fontSize:8,marginBottom:4}}>🌱 Joining the Cropping on-chain...</div>
                  <div style={{color:T.cyan,fontSize:8,marginBottom:12}}>Your transaction is in the mempool.</div>
                  <div style={{color:"#5A6478",fontSize:7,marginBottom:4}}>Your farm begins when the Bitcoin block is mined (~10 min).</div>
                  {joinTxid&&<a href={`https://mempool.opnet.org/testnet4/tx/${joinTxid}`} target="_blank" rel="noopener noreferrer" style={{display:"block",color:T.cyan,fontSize:6,marginTop:12,wordBreak:"break-all",fontFamily:"monospace",padding:"6px 10px",background:T.panel,border:`1px solid ${T.border}`,textDecoration:"none",opacity:0.8}}>
                    🔗 {joinTxid.slice(0,24)}…{joinTxid.slice(-8)}
                    <span style={{display:"block",color:"#5A6478",fontSize:5,marginTop:2}}>View on mempool.opnet.org/testnet4 ↗</span>
                  </a>}
                  <div style={{color:"#374151",fontSize:6,marginTop:16}}>⏳ Polling every 15s — Bitcoin blocks ~10 min</div>
                </>:<>
                  <div style={{color:T.gold,fontSize:11,marginBottom:12,fontFamily:PF}}>WELCOME TO THE FARM!</div>
                  <div style={{fontSize:9,color:T.green,marginTop:4}}>✅ Day 1 begins on Bitcoin!</div>
                  <button onClick={()=>window.location.reload()} style={{marginTop:20,fontFamily:PF,fontSize:9,padding:"8px 24px",background:"#122B20",color:T.green,border:`1px solid ${T.green}`,cursor:"pointer",textTransform:"uppercase",letterSpacing:1}}>
                    🌱 Enter the Farm →
                  </button>
                </>}
                <div style={{marginTop:24,display:"flex",justifyContent:"center",gap:8}}>
                  {[0,1,2].map(i=><div key={i} style={{width:8,height:8,borderRadius:"50%",background:T.cyan,animation:`pulse ${0.8+i*0.2}s infinite`,opacity:0.6+i*0.2}}/>)}
                </div>
              </div>
            </div>
          )}

          {/* ── Landing content ── */}
          {!joinPhase&&(
            <div style={{textAlign:"center",position:"relative",zIndex:1,padding:"0 24px",maxWidth:480,width:"100%"}}>
              <div style={{fontSize:60,marginBottom:8,lineHeight:1}}>🌾</div>
              <div style={{fontSize:22,color:T.gold,fontFamily:PF,letterSpacing:4,marginBottom:6}}>CROP BOB</div>
              <div style={{fontSize:7,color:"#5A6478",letterSpacing:3,marginBottom:36}}>BITCOIN-NATIVE FARMING ON OPNET</div>

              <div style={{maxWidth:320,margin:"0 auto 32px",color:T.muted,fontSize:8,lineHeight:1.9}}>
                Plant crops, water them, and harvest on Bitcoin L1.<br/>
                Every action is an on-chain transaction — no servers, just Bitcoin.<br/>
                <span style={{color:"#5A6478"}}>One sleep = one Bitcoin block. Your farm lives forever on-chain.</span>
              </div>

              {joinError&&(
                <div style={{color:"#F87171",fontSize:7,marginBottom:14,padding:"6px 14px",background:"#2A0E0E",border:"1px solid #F87171",display:"inline-block",marginLeft:"auto",marginRight:"auto"}}>
                  ⚠ {joinError}
                </div>
              )}

              {!isWalletConnected?(
                <>
                  <div style={{color:"#5A6478",fontSize:7,marginBottom:14}}>Connect your OPNet wallet to begin.</div>
                  <Btn cls="primary" style={{fontSize:11,padding:"10px 30px"}} onClick={openConnectModal}>🔗 Connect Wallet</Btn>
                </>
              ):(
                <Btn cls="primary" style={{fontSize:11,padding:"10px 30px"}} onClick={handleJoin}>🌱 Join the Cropping</Btn>
              )}

              {isWalletConnected&&(
                <div style={{marginTop:14,color:"#2A3450",fontSize:6,fontFamily:"monospace"}}>
                  {walletAddress?.slice(0,18)}…{walletAddress?.slice(-6)}
                </div>
              )}

              <div style={{marginTop:48,display:"flex",justifyContent:"center",gap:24}}>
                {["🌱 Plant","💧 Water","⛓ Harvest","😴 Sleep"].map(s=>(
                  <div key={s} style={{textAlign:"center"}}>
                    <div style={{fontSize:16,marginBottom:4}}>{s.split(" ")[0]}</div>
                    <div style={{fontSize:6,color:"#374151"}}>{s.split(" ")[1]}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </>
    );
  }

  return (<>
    <link href={GF} rel="stylesheet"/>
    <style>{`
      @keyframes fadeIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:translateY(0)}}
      @keyframes bounce{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
      @keyframes nightFade{0%{opacity:0}30%{opacity:1}70%{opacity:1}100%{opacity:0}}
      @keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-2px)}75%{transform:translateX(2px)}}
      @keyframes grow{from{transform:scale(.8);opacity:0}to{transform:scale(1);opacity:1}}
      @keyframes slideUp{from{transform:translateY(12px);opacity:0}to{transform:translateY(0);opacity:1}}
      @keyframes pulse{0%,100%{border-color:${T.gold}}50%{border-color:${T.green}}}
      @keyframes deadPulse{0%,100%{opacity:.5}50%{opacity:.8}}
      *{box-sizing:border-box;margin:0;padding:0}
      body{background:${T.bg};overflow-x:hidden}
      .pixel-btn{font-family:${PF};font-size:9px;padding:6px 10px;border:1px solid ${T.border};cursor:pointer;transition:filter .1s,transform .05s;text-transform:uppercase;letter-spacing:.5px;border-radius:0;background:${T.panel2};color:${T.muted}}
      .pixel-btn:hover{filter:brightness(1.25)}.pixel-btn:active{transform:translateY(1px)}
      .pixel-btn:disabled{opacity:.25;cursor:not-allowed}.pixel-btn:disabled:hover{filter:none;transform:none}
      .pixel-btn-primary{background:#122B20;color:${T.green};border-color:${T.green}}
      .pixel-btn-gold{background:#2A1D08;color:${T.gold};border-color:${T.gold}}
      .pixel-btn-blue{background:#0C1E30;color:${T.cyan};border-color:${T.cyan}}
      .pixel-btn-red{background:#2A0E0E;color:#F87171;border-color:#F87171}
      .pixel-btn-purple{background:#1E0E35;color:#A78BFA;border-color:#A78BFA}
      .pixel-btn-dark{background:${T.panel2};color:#5A6478;border-color:${T.border}}
      .pixel-btn-orange{background:#2A1508;color:#FB923C;border-color:#FB923C}
      .plot-tile{width:100%;aspect-ratio:1;border:1px solid ${T.border};background:${T.panel};cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:22px;transition:filter .1s;position:relative}
      .plot-tile:hover{filter:brightness(1.2);border-color:${T.gold}}
      .ntf{animation:slideUp .3s ease-out;font-family:${PF};font-size:7px;padding:4px 8px;background:${T.panel};color:${T.gold};border:1px solid ${T.gold};margin-bottom:2px;white-space:nowrap}
      .nav-tab{font-family:${PF};font-size:7px;padding:4px 8px;border:1px solid transparent;cursor:pointer;text-transform:uppercase;letter-spacing:.3px;background:transparent;color:#5A6478;transition:all .1s}
      .nav-tab:hover{color:${T.muted}}.nav-tab.active{color:${T.text};border-bottom:1px solid ${T.gold}}
    `}</style>

    {/* === APP SHELL === full-screen game container */}
    <div style={{width:"100vw",height:"100vh",background:T.bg,fontFamily:PF,color:T.text,overflow:"auto",position:"relative",display:"flex",flexDirection:"column"}}>

      {/* === BACKGROUND LAYER === fixed, behind everything */}
      <div style={{position:"fixed",inset:0,zIndex:0,pointerEvents:"none"}}>
        {Array.from({length:35}).map((_,i)=><div key={i} style={{
          position:"absolute",left:((i*23+11)%100)+"%",top:((i*17+5)%70)+"%",
          width:i%7===0?2:1,height:i%7===0?2:1,
          background:"#fff",opacity:.06+((i*3)%4)/25,borderRadius:"50%",
        }}/>)}
        <svg style={{position:"absolute",bottom:0,left:0,width:"100%",height:"30%"}} viewBox="0 0 800 200" preserveAspectRatio="none">
          <rect x="0" y="0" width="800" height="200" fill={T.bg}/>
          <path d="M0,200 L0,140 L30,140 L30,120 L50,120 L50,100 L70,100 L70,130 L90,130 L90,80 L100,80 L100,70 L110,70 L110,80 L120,80 L120,110 L140,110 L140,90 L155,90 L155,60 L165,60 L165,50 L175,50 L175,60 L185,60 L185,90 L200,90 L200,120 L220,120 L220,100 L240,100 L240,70 L250,70 L250,55 L260,55 L260,70 L270,70 L270,100 L290,100 L290,130 L310,130 L310,110 L330,110 L330,85 L345,85 L345,65 L355,65 L355,45 L365,45 L365,65 L375,65 L375,85 L390,85 L390,110 L410,110 L410,130 L430,130 L430,100 L445,100 L445,75 L460,75 L460,90 L480,90 L480,120 L500,120 L500,95 L515,95 L515,70 L525,70 L525,55 L535,55 L535,70 L545,70 L545,95 L560,95 L560,120 L580,120 L580,105 L600,105 L600,80 L615,80 L615,65 L630,65 L630,80 L645,80 L645,105 L660,105 L660,125 L680,125 L680,110 L700,110 L700,90 L720,90 L720,130 L740,130 L740,120 L760,120 L760,140 L780,140 L780,130 L800,130 L800,200 Z" fill="#0E1322"/>
          <path d="M0,200 L0,170 L40,170 L40,155 L80,155 L80,165 L120,165 L120,150 L160,150 L160,160 L200,160 L200,170 L240,170 L240,155 L280,155 L280,165 L320,165 L320,175 L360,175 L360,160 L400,160 L400,170 L440,170 L440,165 L480,165 L480,175 L520,175 L520,160 L560,160 L560,170 L600,170 L600,165 L640,165 L640,175 L680,175 L680,170 L720,170 L720,180 L760,180 L760,170 L800,170 L800,200 Z" fill="#101528"/>
        </svg>
      </div>

      {/* === OVERLAYS === */}

      {/* Blockchain confirmation overlay — covers screen while waiting for block */}
      {(chainPhase==="broadcasting"||chainPhase==="confirming"||chainPhase==="confirmed")&&<div style={{position:"fixed",inset:0,background:"rgba(5,8,20,.97)",zIndex:1001,display:"flex",alignItems:"center",justifyContent:"center"}}>
        <div style={{textAlign:"center",padding:40,maxWidth:460}}>
          <div style={{fontSize:40,marginBottom:20}}>{chainPhase==="broadcasting"?"📡":chainPhase==="confirmed"?"✅":"⛓"}</div>
          {chainPhase==="broadcasting"?<>
            <div style={{color:T.gold,fontSize:11,marginBottom:12,fontFamily:PF}}>BROADCASTING TX</div>
            {pendingAction==='harvest'&&<div style={{color:T.muted,fontSize:8,marginBottom:4}}>🌾 Harvesting your crops on-chain...</div>}
            {pendingAction==='water'&&<div style={{color:T.muted,fontSize:8,marginBottom:4}}>💧 Watering your crops on-chain...</div>}
            {pendingAction==='sleep'&&<div style={{color:T.muted,fontSize:8,marginBottom:4}}>🛏️ Ending the day on-chain...</div>}
            <div style={{color:T.cyan,fontSize:8,marginBottom:8}}>Signing &amp; sending to OPNet...</div>
          </>:chainPhase==="confirming"?<>
            <div style={{color:T.gold,fontSize:11,marginBottom:12,fontFamily:PF}}>AWAITING BLOCK</div>
            {pendingAction==='harvest'&&<div style={{color:T.muted,fontSize:8,marginBottom:4}}>🌾 Harvesting your crops on-chain...</div>}
            {pendingAction==='water'&&<div style={{color:T.muted,fontSize:8,marginBottom:4}}>💧 Watering your crops on-chain...</div>}
            {pendingAction==='sleep'&&<div style={{color:T.muted,fontSize:8,marginBottom:4}}>🛏️ Ending the day on-chain...</div>}
            <div style={{color:T.cyan,fontSize:8,marginBottom:12}}>Your transaction is in the mempool.</div>
            <div style={{color:"#5A6478",fontSize:7,marginBottom:4}}>{pendingAction==='sleep'?'New day starts when the Bitcoin block is mined.':'Action confirms when the Bitcoin block is mined.'}</div>
            {chainTxid&&<a href={`https://mempool.opnet.org/testnet4/tx/${chainTxid}`} target="_blank" rel="noopener noreferrer" style={{display:"block",color:T.cyan,fontSize:6,marginTop:12,wordBreak:"break-all",fontFamily:"monospace",padding:"6px 10px",background:T.panel,border:`1px solid ${T.border}`,textDecoration:"none",opacity:0.8}}>
              🔗 {chainTxid.slice(0,24)}…{chainTxid.slice(-8)}
              <span style={{display:"block",color:"#5A6478",fontSize:5,marginTop:2}}>View on mempool.opnet.org/testnet4 ↗</span>
            </a>}
            <div style={{color:"#374151",fontSize:6,marginTop:16}}>⏳ Polling every 15s — Bitcoin blocks ~10 min</div>
          </>:<>
            <div style={{color:T.gold,fontSize:11,marginBottom:12,fontFamily:PF}}>BLOCK CONFIRMED!</div>
            <div style={{fontSize:9,color:T.green,marginTop:4}}>
              {pendingAction==='harvest'?'✅ Crops harvested!':pendingAction==='water'?'✅ Crops watered!':'✅ Day confirmed!'}
            </div>
            <button onClick={()=>window.location.reload()} style={{marginTop:20,fontFamily:PF,fontSize:9,padding:"8px 24px",background:"#122B20",color:T.green,border:`1px solid ${T.green}`,cursor:"pointer",textTransform:"uppercase",letterSpacing:1}}>
              🔄 Reload Farm
            </button>
          </>}
          {/* Animated dots */}
          <div style={{marginTop:24,display:"flex",justifyContent:"center",gap:8}}>
            {[0,1,2].map(i=><div key={i} style={{width:8,height:8,borderRadius:"50%",background:T.cyan,animation:`pulse ${0.8+i*0.2}s infinite`,opacity:0.6+i*0.2}}/>)}
          </div>
          {!isWalletConnected&&(
            <div style={{marginTop:8,color:"#F87171",fontSize:7}}>
              Wallet disconnected.{" "}
              <span style={{color:T.cyan,textDecoration:"underline",cursor:"pointer"}}
                    onClick={openConnectModal}>
                Reconnect →
              </span>
            </div>
          )}
        </div>
      </div>}

      {/* Chain error toast */}
      {chainPhase==="error"&&<div style={{position:"fixed",bottom:70,left:"50%",transform:"translateX(-50%)",zIndex:300,background:"#2A0E0E",border:"1px solid #F87171",padding:"10px 18px",display:"flex",alignItems:"center",gap:12,maxWidth:420}}>
        <span style={{fontSize:7,color:"#F87171",fontFamily:PF}}>⚠ {chainError||"Transaction failed"}</span>
        <button onClick={()=>setChainPhase(null)} style={{background:"transparent",border:"none",color:"#F87171",cursor:"pointer",fontFamily:PF,fontSize:9}}>✕</button>
      </div>}

      {/* BGOLD pending banner — non-blocking, shows during BGOLD TX wait */}
      {bgPending&&chainPhase===null&&<div style={{position:"fixed",bottom:8,left:"50%",transform:"translateX(-50%)",zIndex:200,background:"#0F1525",border:`1px solid ${T.cyan}`,padding:"7px 14px",display:"flex",alignItems:"center",gap:10,maxWidth:480,fontFamily:PF}}>
        <span style={{fontSize:8}}>⛓</span>
        <span style={{fontSize:6,color:T.cyan}}>
          BGOLD {bgPending.type==='withdraw'?'Withdraw':bgPending.type==='deposit-step1'?'Deposit (step 1/2 — allowance)':'Deposit (step 2/2)'} pending (~10 min) — Sleep blocked
        </span>
        <button onClick={()=>{setBgPending(null);if(walletAddress)localStorage.removeItem(`cropbob_pending_bgold_${walletAddress}`);}} style={{background:"transparent",border:"none",color:"#5A6478",cursor:"pointer",fontFamily:PF,fontSize:9,marginLeft:"auto"}}>✕</button>
      </div>}

      <div style={{position:"fixed",top:8,right:8,zIndex:100,display:"flex",flexDirection:"column",alignItems:"flex-end"}}>
        {notifs.map(n=><div key={n.id} className="ntf">{n.m}</div>)}
      </div>

      {tut&&<div style={{position:"fixed",inset:0,background:"rgba(5,5,15,.9)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
        <div style={{...pn,padding:28,maxWidth:500,width:"100%",textAlign:"center",animation:"grow .4s ease-out"}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:12}}><RobotCat size={56}/></div>
          <div style={{fontSize:14,color:T.green,marginBottom:16}}>CROP BOB</div>
          <div style={{fontSize:8,lineHeight:"18px",color:T.muted,marginBottom:20,textAlign:"left"}}>
            <p style={{marginBottom:10}}>Welcome to your farm!</p>
            <p style={{marginBottom:6}}>&#x1F6D2; <b>SHOP</b> to buy seeds (Fruits & Veggies!)</p>
            <p style={{marginBottom:6}}>&#x1F331; Click plots to <b>PLANT</b></p>
            <p style={{marginBottom:6}}>&#x1F4A7; <b>WATER ALL</b> button waters all crops in one TX</p>
            <p style={{marginBottom:6}}>&#x1F6CF;&#xFE0F; <b>SLEEP</b> advances the day on-chain</p>
            <p style={{marginBottom:6}}>&#x1F33E; <b>HARVEST ALL</b> collects all ready crops in one TX</p>
            <p style={{marginBottom:6}}>&#x1F4B0; Sell at <b>MARKET</b> — crops never spoil!</p>
            <div style={{borderTop:`1px solid ${T.border}`,margin:"10px 0",paddingTop:10}}>
              <p style={{color:"#F87171",marginBottom:6}}>&#x26A0;&#xFE0F; <b>WATCH OUT:</b></p>
              <p style={{marginBottom:6}}>&#x2620;&#xFE0F; Crops die if unwatered 2 days!</p>
              <p style={{marginBottom:6}}>&#x26D3;&#xFE0F; Each action (Water/Harvest/Sleep) is a Bitcoin TX!</p>
            </div>
          </div>
          <Btn cls="primary" onClick={()=>setTut(false)} style={{fontSize:11}}>Start Farming!</Btn>
        </div>
      </div>}

      {/* === CLIENT HEADER === slim bar with stats + integrated nav */}
      <div style={{position:"sticky",top:0,zIndex:50,background:T.panel2,borderBottom:`1px solid ${T.border}`,flexShrink:0}}>
        {/* Top row: branding + stats */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 16px",maxWidth:1100,margin:"0 auto"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <RobotCat size={24}/>
            <span style={{fontSize:10,color:T.green}}>CROP BOB</span>
            <span style={{fontSize:7,color:T.muted,opacity:.6}}>|</span>
            <span style={{fontSize:7,color:T.gold}}>Day {day}</span>
            <span style={{fontSize:7,color:T.cyan}}>{wx.icon} {wx.name}</span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:8,color:T.gold}}>{"\u{1F4B0}"} {coins}g</span>
            <span style={{fontSize:7,color:"#5A6478"}}>{"\u{1F4E6}"} {totalInv()}</span>
            {combo>3&&<span style={{fontSize:7,color:"#F87171",animation:"shake .3s infinite"}}>{"\u{1F525}"} x{combo}</span>}
            {/* Wallet connect button + chain status */}
            <div style={{display:"flex",alignItems:"center",gap:6,borderLeft:`1px solid ${T.border}`,paddingLeft:10}}>
              {chainPhase==="confirming"&&<span style={{fontSize:6,color:T.cyan}}>⛓ block...</span>}
              {chainPhase==="broadcasting"&&<span style={{fontSize:6,color:"#FB923C"}}>📡 tx...</span>}
              {chainPhase==="confirmed"&&<span style={{fontSize:6,color:T.green}}>✅ reloading...</span>}
              {chainPhase==="error"&&<span style={{fontSize:6,color:"#F87171"}}>⚠ failed</span>}
              {isWalletConnected
                ?<button onClick={disconnect} style={{fontFamily:PF,fontSize:6,padding:"3px 8px",border:`1px solid ${T.green}`,background:"#0F1A15",color:T.green,cursor:"pointer",borderRadius:0}}>
                    {walletAddress?walletAddress.slice(0,6)+"…"+walletAddress.slice(-4):"Connected"} ✕
                  </button>
                :<button onClick={openConnectModal} style={{fontFamily:PF,fontSize:6,padding:"3px 8px",border:`1px solid ${T.gold}`,background:"#1A1500",color:T.gold,cursor:"pointer",borderRadius:0}}>
                    ⚡ Connect Wallet
                  </button>
              }
            </div>
          </div>
        </div>
        {/* Nav row: flat tabs */}
        <div style={{display:"flex",justifyContent:"center",gap:0,maxWidth:1100,margin:"0 auto",borderTop:`1px solid ${T.border}`}}>
          {[{id:"farm",l:"Farm",ic:"\u{1F33E}"},{id:"house",l:"House",ic:"\u{1F3E0}"},{id:"shop",l:"Shop",ic:"\u{1F6D2}"},{id:"market",l:"Market",ic:"\u{1F4B0}"},{id:"gear",l:"Gear",ic:"\u{1F6E1}\uFE0F"},{id:"bank",l:"Bank",ic:"\u{1F3E6}"},{id:"skills",l:"Skills",ic:"\u{1F4D6}"},{id:"upgrades",l:"Upgrades",ic:"\u2B06\uFE0F"}].map(t=>(
            <div key={t.id} className={`nav-tab${scr===t.id?" active":""}`} onClick={()=>setScr(t.id)}>{t.ic} {t.l}</div>
          ))}
        </div>
      </div>

      {/* === GAME VIEWPORT === centered content area */}
      <div style={{flex:1,position:"relative",zIndex:1}}>
        <div style={{maxWidth:1100,margin:"0 auto",padding:"10px 16px 24px"}}>

        {/* ========== FARM TAB — 2-COLUMN LAYOUT ========== */}
        {scr==="farm"&&<div style={{animation:"fadeIn .2s ease-out"}}>
          {/* Wallet required banner */}
          {!isWalletConnected&&<div style={{textAlign:"center",marginBottom:10,padding:"8px 16px",background:"#1A1505",border:`1px solid ${T.gold}`,fontSize:7,color:T.gold,cursor:"pointer"}} onClick={openConnectModal}>
            ⚡ Connect your OP_WALLET to save progress on-chain — every Sleep broadcasts a Bitcoin transaction
            <span style={{color:T.cyan,marginLeft:8,textDecoration:"underline"}}>Connect now →</span>
          </div>}
          {/* Seed status */}
          <div style={{textAlign:"center",marginBottom:8,fontSize:7,color:T.muted}}>
            {seed?<span style={{color:T.green}}>Planting: {CROPS[seed].emoji} {CROPS[seed].name} <span style={{cursor:"pointer",color:"#F87171",marginLeft:4}} onClick={()=>setSeed(null)}>[X]</span></span>
            :<span style={{color:"#5A6478"}}>Select a seed in Shop, then click a plot</span>}
          </div>
          {/* 2-column: grid (left/center) + resources (right) */}
          <div style={{display:"flex",gap:12,alignItems:"flex-start",justifyContent:"center"}}>
            {/* CENTER: Crop Grid — dominant */}
            <div style={{flex:"0 1 420px",minWidth:0}}>
              <div style={{display:"grid",gridTemplateColumns:`repeat(${gs},1fr)`,gap:2,padding:4,...pn2}}>
                {plots.map((pl,i)=>{
                  const cr=pl.crop?CROPS[pl.crop]:null;
                  const prog=cr&&!pl.dead?Math.min(pl.growthDay/cr.growthDays,1):0;
                  const si=cr&&!pl.dead?Math.min(Math.floor(prog*(cr.stages.length-1)),cr.stages.length-1):0;
                  let bg="#1A1508";
                  if(pl.dead)bg="#2A0C0C"; else if(pl.crop&&pl.watered)bg="#0F1A0C"; else if(pl.ready)bg="#0F2A12";
                  const dw=pl.crop&&!pl.dead&&!pl.ready&&!pl.watered&&pl.dww>=1;
                  return(<div key={i} className="plot-tile" style={{
                    background:bg,
                    animation:pl.dead?"deadPulse 2s infinite":pl.ready?"pulse 1.5s infinite":"none",
                    borderColor:pl.dead?"#7F1D1D":pl.ready?T.gold:pl.watered?T.cyan:dw?"#F87171":T.border,
                  }} onClick={()=>{
                    if(pl.dead)removeDead(i); else if(!pl.crop)plant(i);
                  }} title={pl.dead?"Dead! Click to remove":!pl.crop?"Empty — click to plant":pl.ready?"Ready! Use Harvest All":"Growing ("+Math.round(prog*100)+"%)"+(pl.watered?" \u{1F4A7}":"")}>
                    {pl.dead?<>
                      <span style={{fontSize:20,opacity:.5,filter:"grayscale(1)"}}>{cr?.emoji||"\u{1F480}"}</span>
                      <span style={{position:"absolute",top:0,left:2,fontSize:8}}>{"\u2620\uFE0F"}</span>
                      <span style={{position:"absolute",bottom:1,fontSize:5,color:"#F87171"}}>DEAD</span>
                    </>:cr?<>
                      <span style={{fontSize:pl.ready?26:20,animation:pl.ready?"bounce .6s infinite":"none",filter:!pl.watered&&!pl.ready?"brightness(.65)":"none"}}>{cr.stages[si]}</span>
                      {!pl.ready&&<div style={{position:"absolute",bottom:1,left:2,right:2,height:2,background:"#111"}}>
                        <div style={{width:prog*100+"%",height:"100%",background:pl.watered?T.cyan:dw?"#F87171":T.gold,transition:"width .3s"}}/>
                      </div>}
                      {pl.watered&&!pl.ready&&<span style={{position:"absolute",top:1,right:2,fontSize:7}}>{"\u{1F4A7}"}</span>}
                      {dw&&<span style={{position:"absolute",top:0,left:1,fontSize:6,animation:"shake .5s infinite"}}>{"\u{1F525}"}</span>}
                      {pl.ready&&<span style={{position:"absolute",top:0,right:1,fontSize:6,color:T.gold}}>{"\u2728"}</span>}
                    </>:<span style={{fontSize:10,color:"#2A334A",opacity:.5}}>+</span>}
                  </div>);
                })}
              </div>
            </div>

            {/* RIGHT: Resources & Workers panel */}
            <div style={{flex:"0 0 200px",display:"flex",flexDirection:"column",gap:6}}>
              {/* Farm info */}
              <div style={{...pn,padding:8}}>
                <div style={{fontSize:7,color:T.gold,marginBottom:4}}>{FARM_UPG[fLvl].name}</div>
                <div style={{fontSize:6,color:T.muted}}>{plots.length} plots {"\u2022"} +{Math.round(gearSpeedBonus()*100)}% yield</div>
              </div>
              {/* Workers */}
              <div style={{...pn,padding:8}}>
                <div style={{fontSize:7,color:T.muted,marginBottom:4}}>Workers</div>
                <div style={{fontSize:6,color:hasAW?T.green:"#5A6478",marginBottom:2}}>{"\u{1F4A7}"} Water: {hasAW?"ACTIVE":"—"}</div>
                <div style={{fontSize:6,color:ahLv>0?T.green:"#5A6478",marginBottom:2}}>{"\u{1F33E}"} Yield Boost: {ahLv>0?"Lv"+ahLv+" (+"+Math.min(ahLv*10,50)+"%)":"—"}</div>
                <div style={{fontSize:6,color:hasAP?T.green:"#5A6478"}}>{"\u{1F331}"} Plant: {hasAP?(apCrop?CROPS[apCrop].emoji:"choose"):"—"}</div>
              </div>
              {/* Quick actions */}
              <div style={{...pn,padding:8}}>
                <div style={{fontSize:7,color:T.muted,marginBottom:6}}>Actions</div>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  <Btn cls={isWalletConnected&&chainPhase===null?"primary":"dark"} style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={isWalletConnected?handleHarvestAll:openConnectModal} title={isWalletConnected?"Harvest all ready crops on-chain":"Connect wallet to harvest"} disabled={chainPhase!==null}>
                    {"\u{1F33E}"} Harvest All
                  </Btn>
                  <Btn cls={isWalletConnected&&chainPhase===null?"blue":"dark"} style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={isWalletConnected?handleWaterAll:openConnectModal} title={isWalletConnected?"Water all crops on-chain":"Connect wallet to water"} disabled={chainPhase!==null}>
                    {"\u{1F4A7}"} Water All
                  </Btn>
                  {seed&&<Btn cls={isWalletConnected&&chainPhase===null?"green":"dark"} style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={isWalletConnected?handlePlantAll:openConnectModal} title={seed?`Plant ${CROPS[seed].name} in all empty plots (1 TX)`:"Select a seed first"} disabled={chainPhase!==null||!seed}>
                    {"\u{1F331}"} Plant All {seed?CROPS[seed].emoji:""}
                  </Btn>}
                  <Btn cls={isWalletConnected&&!bgPending&&chainPhase===null?"primary":"dark"} style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={isWalletConnected?sleep:openConnectModal} title={bgPending?`BGOLD ${bgPending.type} pending — wait for block first`:isWalletConnected?"Broadcast tx → wait for block → next day":"Connect wallet to sleep"} disabled={chainPhase!==null||bgPending!==null}>
                    {bgPending?"\u26D3\uFE0F BGOLD Pending...":isWalletConnected?"\u{1F6CF}\uFE0F Sleep":"\u26A1 Connect to Sleep"}
                  </Btn>
                  <Btn cls="blue" style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={()=>setScr("shop")}>{"\u{1F6D2}"} Shop</Btn>
                  <Btn cls="gold" style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={()=>setScr("market")}>{"\u{1F4B0}"} Sell</Btn>
                  <Btn cls="red" style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={()=>{setDgPhase("bet");setDgResult(null);setScr("degen");}}>{"\u{1F3B0}"} Degen</Btn>
                  <Btn cls="green" style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={()=>{ setBgAmount(''); setBgModal('withdraw'); }}>⬆ Withdraw BGOLD</Btn>
                  <Btn cls="blue" style={{fontSize:7,padding:"5px 8px",width:"100%"}} onClick={()=>{ setBgAmount(''); setBgModal('deposit'); }}>⬇ Deposit BGOLD</Btn>
                </div>
              </div>
              {/* Gear bonus */}
              {equippedCount>0&&<div style={{...pn,padding:8}}>
                <div style={{fontSize:7,color:T.muted,marginBottom:2}}>Gear</div>
                <div style={{fontSize:6,color:"#FB923C"}}>{"\u26A1"} +{Math.round(gearSpeedBonus()*100)}% speed</div>
                <div style={{fontSize:6,color:"#FB7185"}}>{"\u2728"} {gearCharisma()+Math.round(tree3Mods.charisma*100)}% charisma</div>
              </div>}
            </div>
          </div>
          {/* BobGold withdraw/deposit modal */}
          {bgModal&&(
            <div style={{...pn,padding:12,marginTop:8,maxWidth:320,margin:"8px auto 0"}}>
              <div style={{fontSize:8,color:T.gold,marginBottom:6}}>
                {bgModal==='withdraw'?'⬆ Withdraw Gold → BGOLD':'⬇ Deposit BGOLD → Gold (2 TXs)'}
              </div>
              <div style={{fontSize:6,color:T.muted,marginBottom:6}}>
                {bgModal==='withdraw'
                  ?<>
                    {`On-chain: ${onChainCoins >= 0 ? onChainCoins : coins}g → BGOLD to your wallet`}
                    {onChainCoins >= 0 && onChainCoins < coins && (
                      <span style={{color:"#FACC15",display:"block",marginTop:2}}>
                        ⚠ {coins - onChainCoins}g unsaved — Sleep first for full balance!
                      </span>
                    )}
                    <span style={{color:"#5A6478",display:"block",marginTop:2}}>
                      Sleep will be blocked ~10 min while TX confirms.
                    </span>
                  </>
                  :<>
                    {`Wallet BGOLD: ${bgBalance.toString()}`}
                    <span style={{color:"#FACC15",display:"block",marginTop:2}}>
                      ⚠ Requires 2 Bitcoin TXs (~20 min total). Sleep blocked until complete.
                    </span>
                  </>}
              </div>
              <input type="number" value={bgAmount} onChange={e=>setBgAmount(e.target.value)}
                style={{fontFamily:"'Press Start 2P',monospace",fontSize:7,padding:"4px 6px",background:"#0A0D1A",border:`1px solid ${T.border}`,color:T.text,width:"100%",boxSizing:"border-box",marginBottom:6}}
                placeholder="Amount" min="1"
                max={bgModal==='withdraw'?(onChainCoins >= 0 ? onChainCoins : coins):Number(bgBalance)} />
              <div style={{display:"flex",gap:6}}>
                <Btn cls={bgModal==='withdraw'?'green':'blue'} style={{flex:1,fontSize:7}}
                     onClick={()=>{ if(bgModal==='withdraw')void handleWithdraw(bgAmount); else void handleDeposit(bgAmount); setBgModal(null); }}>
                  Confirm
                </Btn>
                <Btn cls="dark" style={{flex:1,fontSize:7}} onClick={()=>setBgModal(null)}>Cancel</Btn>
              </div>
            </div>
          )}
          {/* Bottom info strip */}
          <div style={{display:"flex",justifyContent:"center",gap:16,marginTop:8,padding:"5px 0",borderTop:`1px solid ${T.border}`,fontSize:6,color:"#5A6478"}}>
            <span>{FARM_UPG[fLvl].name}</span>
            <span>{plots.length} plots</span>
            <span>Day {day}</span>
            <span>{wx.icon} {wx.name}</span>
            {hasAP&&apCrop&&<span style={{color:"#FB923C"}}>Auto: {CROPS[apCrop].emoji}</span>}
            {isWalletConnected&&<span style={{color:bgPending?'#FACC15':T.cyan}}>
              BGOLD: {bgBalance.toString()}{bgPending?' ⏳':''}
            </span>}
          </div>
        </div>}

        {/* ========== HOUSE TAB ========== */}
        {scr==="house"&&<div style={{animation:"fadeIn .2s ease-out",maxWidth:600,margin:"0 auto"}}>
          <div style={{fontSize:10,color:T.muted,textAlign:"center",marginBottom:12}}>&#x1F3E0; Your Farmhouse</div>
          <div style={{display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap"}}>
            {[
              {ic:"\u{1F6CF}\uFE0F",nm:"BED",desc:"Sleep advances the day on-chain. Contract processes crop growth.",warn:isWalletConnected?"Each sleep is a Bitcoin TX — block ~10 min!":"Connect wallet to sleep!",btn:isWalletConnected?"Sleep":"Connect Wallet",cls:isWalletConnected?"primary":"gold",fn:isWalletConnected?sleep:openConnectModal},
              {ic:"\u{1F4FA}",nm:"TV",desc:"Weather, prices & tips!",btn:"Watch",cls:"blue",fn:()=>setScr("tv")},
              {ic:"\u{1F3B0}",nm:"DEGEN HOUSE",desc:"High-Low card game!",btn:"Enter",cls:"red",fn:()=>{setDgPhase("bet");setDgResult(null);setScr("degen");}},
            ].map((h,i)=>(
              <div key={i} style={{...pn,padding:16,width:170,textAlign:"center"}}>
                <div style={{fontSize:32,marginBottom:6}}>{h.ic}</div>
                <div style={{fontSize:8,color:T.text,marginBottom:4}}>{h.nm}</div>
                <div style={{fontSize:6,color:T.muted,marginBottom:4}}>{h.desc}</div>
                {h.warn&&<div style={{fontSize:5,color:"#F87171",marginBottom:4}}>{h.warn}</div>}
                <Btn cls={h.cls} style={{marginTop:6,fontSize:7}} onClick={h.fn}>{h.btn}</Btn>
              </div>
            ))}
          </div>
          {/* Contract addresses */}
          <div style={{...pn,padding:10,marginTop:10,fontSize:5,color:T.muted}}>
            <div style={{color:T.gold,fontSize:6,marginBottom:6}}>📋 On-Chain Contracts (OPNet Testnet)</div>
            <div style={{marginBottom:4}}>
              <span style={{color:"#5A6478"}}>CropBobGame: </span>
              <span style={{color:T.cyan,fontFamily:"monospace",wordBreak:"break-all"}}>{CROP_BOB_CONTRACT_ADDRESS}</span>
            </div>
            <div>
              <span style={{color:"#5A6478"}}>BobGold (BGOLD): </span>
              <span style={{color:T.green,fontFamily:"monospace",wordBreak:"break-all"}}>{BOBGOLD_CONTRACT_ADDRESS}</span>
            </div>
            <div style={{marginTop:6,color:"#374151"}}>Verify on: testnet.opnet.org</div>
          </div>
        </div>}

        {/* ========== TV TAB ========== */}
        {scr==="tv"&&<div style={{animation:"fadeIn .2s ease-out",maxWidth:520,margin:"0 auto"}}>
          <div style={{...pn,padding:16}}>
            <div style={{color:T.green,fontSize:9,marginBottom:12,textAlign:"center"}}>FARM NEWS NETWORK</div>
            <div style={{marginBottom:12}}>
              <div style={{color:T.gold,fontSize:8,marginBottom:4}}>TODAY'S WEATHER</div>
              <div style={{color:T.text,fontSize:7,lineHeight:"14px",marginBottom:10}}>{wx.icon} {wx.name} {"\u2014"} {wx.desc}</div>
              <div style={{color:T.gold,fontSize:8,marginBottom:4}}>3-DAY FORECAST</div>
              <div style={{display:"flex",gap:6}}>
                {forecast.map((f,i)=>(
                  <div key={i} style={{flex:1,...pn2,padding:6,textAlign:"center"}}>
                    <div style={{fontSize:5,color:"#5A6478",marginBottom:2}}>Day {day+i+1}</div>
                    <div style={{fontSize:16,marginBottom:2}}>{f.icon}</div>
                    <div style={{fontSize:6,color:T.text,marginBottom:2}}>{f.name}</div>
                    <div style={{fontSize:5,color:f.effect>1?T.green:f.effect<1?"#F87171":"#5A6478"}}>
                      {f.effect>1?"+"+Math.round((f.effect-1)*100)+"%":f.effect<1?Math.round((f.effect-1)*100)+"%":"Normal"}
                    </div>
                    {f.rain&&<div style={{fontSize:5,color:T.cyan,marginTop:1}}>Auto-water!</div>}
                  </div>
                ))}
              </div>
            </div>
            <div style={{marginBottom:12}}>
              <div style={{color:T.gold,fontSize:8,marginBottom:4}}>MARKET PRICES</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:4}}>
                {Object.entries(CROPS).map(([k,c])=>{const p=getEffectivePrice(k,c.basePrice);const d=p-c.basePrice;return(
                  <div key={k} style={{...pn2,padding:4,textAlign:"center"}}>
                    <div style={{fontSize:12}}>{c.emoji}</div>
                    <div style={{color:T.text,fontSize:5}}>{p}g</div>
                    <div style={{color:d>0?T.green:d<0?"#F87171":"#5A6478",fontSize:5}}>{d>0?"+"+d:d<0?d:"\u2014"}</div>
                  </div>);
                })}
              </div>
            </div>
            <div style={{color:T.cyan,fontSize:6,lineHeight:"12px",textAlign:"center",padding:"6px 0",borderTop:`1px solid ${T.border}`}}>{TIPS[day%TIPS.length]}</div>
          </div>
          <div style={{textAlign:"center",marginTop:8}}><Btn cls="dark" onClick={()=>setScr("house")} style={{fontSize:7}}>Back to House</Btn></div>
        </div>}

        {scr==="degen"&&<div style={{animation:"fadeIn .3s ease-out",maxWidth:480,margin:"0 auto"}}>
          <div style={{background:T.panel,border:"1px solid #FACC15",borderRadius:0,padding:24,textAlign:"center"}}>
            <div style={{fontSize:12,color:"#FACC15",marginBottom:4}}>{"\u{1F3B0}"} DEGEN HOUSE</div>
            <div style={{fontSize:7,color:"#5A6478",marginBottom:16}}>High-Low Card Game</div>

            {/* Stats bar */}
            <div style={{display:"flex",justifyContent:"center",gap:16,marginBottom:16,padding:"8px 0",borderTop:`1px solid ${T.border}`,borderBottom:`1px solid ${T.border}`}}>
              <div style={{fontSize:7,color:"#4ADE80"}}>W: {dgStats.wins}</div>
              <div style={{fontSize:7,color:"#F87171"}}>L: {dgStats.losses}</div>
              <div style={{fontSize:7,color:dgStats.netGold>=0?"#FACC15":"#F87171"}}>Net: {dgStats.netGold>=0?"+":""}{dgStats.netGold}g</div>
              <div style={{fontSize:7,color:"#FACC15"}}>{"\u{1F4B0}"} {coins}g</div>
            </div>

            {/* BET PHASE */}
            {dgPhase==="bet"&&<div style={{animation:"fadeIn .3s ease-out"}}>
              <div style={{fontSize:9,color:T.text,marginBottom:16}}>Place your bet:</div>
              <div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap"}}>
                {[100,300,1000].map(amt=>(
                  <div key={amt} onClick={()=>coins>=amt&&dgStartRound(amt)}
                    style={{
                      background:coins>=amt?"rgba(255,215,0,.1)":"rgba(255,255,255,.03)",
                      border:`3px solid ${coins>=amt?"#FACC15":T.border}`,
                      borderRadius:0,padding:"14px 20px",cursor:coins>=amt?"pointer":"not-allowed",
                      opacity:coins>=amt?1:.4,transition:"all .15s",minWidth:100,
                    }}
                    onMouseEnter={e=>{if(coins>=amt)e.currentTarget.style.transform="scale(1.05)";}}
                    onMouseLeave={e=>{e.currentTarget.style.transform="scale(1)";}}
                  >
                    <div style={{fontSize:14,color:"#FACC15",fontWeight:"bold"}}>{amt}g</div>
                    <div style={{fontSize:6,color:"#5A6478",marginTop:4}}>{coins>=amt?"Click to bet":"Not enough"}</div>
                  </div>
                ))}
              </div>
              <div style={{fontSize:6,color:"#5A6478",marginTop:16,lineHeight:"12px"}}>
                Guess if the next card is Higher or Lower. Risky guesses pay more!
              </div>
            </div>}

            {/* GUESS PHASE */}
            {dgPhase==="guess"&&dgCard&&<div style={{animation:"fadeIn .3s ease-out"}}>
              <div style={{fontSize:7,color:"#5A6478",marginBottom:8}}>Bet: {dgBet}g {"\u2022"} Your card:</div>
              {/* Card display */}
              <div style={{
                display:"inline-block",background:T.panel,borderRadius:0,padding:"16px 24px",
                border:`1px solid ${T.border}`,boxShadow:"none",marginBottom:16,
                minWidth:100,
              }}>
                <div style={{fontSize:32,color:dgCardDisplay(dgCard).isRed?"#F87171":"#333",fontFamily:"serif",fontWeight:"bold"}}>
                  {CARD_NAMES[dgCard]}
                </div>
                <div style={{fontSize:16,color:dgCardDisplay(dgCard).isRed?"#F87171":"#333"}}>
                  {dgCardDisplay(dgCard).suit}
                </div>
              </div>

              {/* Odds display */}
              <div style={{display:"flex",justifyContent:"center",gap:12,marginBottom:16}}>
                {PAYOUTS[dgCard].hi>0&&<div style={{fontSize:7,color:"#4ADE80"}}>Higher: {PAYOUTS[dgCard].hi}x</div>}
                {PAYOUTS[dgCard].lo>0&&<div style={{fontSize:7,color:"#F87171"}}>Lower: {PAYOUTS[dgCard].lo}x</div>}
              </div>

              {/* Guess buttons */}
              <div style={{display:"flex",gap:12,justifyContent:"center"}}>
                {PAYOUTS[dgCard].hi>0&&<Btn cls="primary" style={{fontSize:9,padding:"10px 24px"}} onClick={()=>dgGuess("hi")}>
                  {"\u2B06\uFE0F"} HIGHER ({PAYOUTS[dgCard].hi}x)
                </Btn>}
                {PAYOUTS[dgCard].lo>0&&<Btn cls="red" style={{fontSize:9,padding:"10px 24px"}} onClick={()=>dgGuess("lo")}>
                  {"\u2B07\uFE0F"} LOWER ({PAYOUTS[dgCard].lo}x)
                </Btn>}
              </div>
            </div>}

            {/* RESULT PHASE */}
            {dgPhase==="result"&&dgResult&&<div style={{animation:"grow .3s ease-out"}}>
              <div style={{fontSize:7,color:"#5A6478",marginBottom:8}}>Bet: {dgBet}g</div>

              {/* Two cards side by side */}
              <div style={{display:"flex",justifyContent:"center",gap:16,marginBottom:16,alignItems:"center"}}>
                {/* Old card */}
                <div style={{
                  display:"inline-block",background:T.panel2,borderRadius:0,padding:"12px 18px",
                  border:`1px solid ${T.border}`,minWidth:70,
                }}>
                  <div style={{fontSize:6,color:"#5A6478",marginBottom:4}}>Your card</div>
                  <div style={{fontSize:24,color:dgCardDisplay(dgCard).isRed?"#F87171":T.text,fontFamily:"serif",fontWeight:"bold"}}>{CARD_NAMES[dgCard]}</div>
                  <div style={{fontSize:12,color:dgCardDisplay(dgCard).isRed?"#F87171":T.text}}>{dgCardDisplay(dgCard).suit}</div>
                </div>

                <div style={{fontSize:16,color:"#FACC15"}}>{"\u2192"}</div>

                {/* New card */}
                <div style={{
                  display:"inline-block",background:T.panel,borderRadius:0,padding:"12px 18px",
                  border:`3px solid ${dgResult.won?"#4ADE80":"#F87171"}`,
                  boxShadow:"none",
                  minWidth:70,animation:"grow .4s ease-out",
                }}>
                  <div style={{fontSize:6,color:"#5A6478",marginBottom:4}}>Drawn</div>
                  <div style={{fontSize:24,color:dgCardDisplay(dgResult.newCard).isRed?"#F87171":T.text,fontFamily:"serif",fontWeight:"bold"}}>{CARD_NAMES[dgResult.newCard]}</div>
                  <div style={{fontSize:12,color:dgCardDisplay(dgResult.newCard).isRed?"#F87171":T.text}}>{dgCardDisplay(dgResult.newCard).suit}</div>
                </div>
              </div>

              {/* Win/lose message */}
              {dgResult.won?<div>
                <div style={{fontSize:14,color:"#4ADE80",marginBottom:4}}>{"\u{1F389}"} YOU WON!</div>
                <div style={{fontSize:10,color:"#FACC15",marginBottom:4}}>+{dgResult.payout}g ({dgResult.mult})</div>
              </div>:<div>
                <div style={{fontSize:14,color:"#F87171",marginBottom:4}}>{"\u{1F4A5}"} YOU LOST!</div>
                <div style={{fontSize:10,color:"#5A6478",marginBottom:4}}>-{dgBet}g</div>
              </div>}

              <div style={{marginTop:16,display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap"}}>
                {[100,300,1000].map(amt=>(
                  <Btn key={amt} cls={coins>=amt?"gold":"dark"} style={{fontSize:7}} disabled={coins<amt}
                    onClick={()=>dgStartRound(amt)}>Again {amt}g</Btn>
                ))}
                <Btn cls="dark" style={{fontSize:7}} onClick={()=>setScr("house")}>Leave</Btn>
              </div>
            </div>}

          </div>

          {/* Odds table */}
          <div style={{background:T.panel,border:`1px solid ${T.border}`,borderRadius:0,padding:14,marginTop:12}}>
            <div style={{fontSize:8,color:T.muted,marginBottom:8,textAlign:"center"}}>Payout Table</div>
            <div style={{display:"grid",gridTemplateColumns:"auto auto auto",gap:"2px 12px",justifyContent:"center",fontSize:6,lineHeight:"14px"}}>
              <div style={{fontWeight:"bold",color:T.muted}}>Card</div>
              <div style={{fontWeight:"bold",color:"#4ADE80",textAlign:"center"}}>Higher</div>
              <div style={{fontWeight:"bold",color:"#F87171",textAlign:"center"}}>Lower</div>
              {[1,2,3,4,5,6,7,8,9,10,11,12,13].map(c=>(
                <React.Fragment key={c}>
                  <div style={{color:T.text}}>{CARD_NAMES[c]}</div>
                  <div style={{color:PAYOUTS[c].hi?"#4ADE80":"#5A6478",textAlign:"center"}}>{PAYOUTS[c].hi?PAYOUTS[c].hi+"x":"\u2014"}</div>
                  <div style={{color:PAYOUTS[c].lo?"#F87171":"#5A6478",textAlign:"center"}}>{PAYOUTS[c].lo?PAYOUTS[c].lo+"x":"\u2014"}</div>
                </React.Fragment>
              ))}
            </div>
            <div style={{fontSize:6,color:"#5A6478",marginTop:8,textAlign:"center"}}>Ties = loss. House edge ~12%.</div>
          </div>

          <div style={{textAlign:"center",marginTop:12}}><Btn cls="dark" onClick={()=>setScr("house")} style={{fontSize:8}}>Back to House</Btn></div>
        </div>}

        {/* SHOP — divided into Fruits and Vegetables */}
        {scr==="shop"&&<div style={{animation:"fadeIn .3s ease-out"}}>
          <div style={{textAlign:"center",fontSize:12,marginBottom:6,color:T.muted}}>Seed Shop</div>
          <div style={{textAlign:"center",fontSize:8,marginBottom:16,color:"#5A6478"}}>Buy seeds then plant on your farm!</div>

          {/* FRUITS */}
          <div style={{marginBottom:20}}>
            <div style={{fontSize:9,color:"#F87171",marginBottom:8,paddingLeft:4,borderLeft:"2px solid #F87171"}}>&#x1F352; Fruits</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:8,maxWidth:700,margin:"0 auto"}}>
              {Object.entries(FRUITS).map(([k,c])=>(
                <div key={k} style={{background:seed===k?"#0F2A15":T.panel,border:`3px solid ${seed===k?"#4ADE80":T.border}`,padding:12,textAlign:"center",cursor:"pointer",transition:"all .15s",borderRadius:0}}
                  onClick={()=>{if(coins>=c.seedCost){setSeed(k);noti("Selected "+c.emoji+"! Go plant.");setScr("farm");}else noti("Need "+c.seedCost+"g!");}}>
                  <div style={{fontSize:26,marginBottom:4}}>{c.emoji}</div>
                  <div style={{fontSize:8,color:T.text,marginBottom:3}}>{c.name}</div>
                  <div style={{fontSize:6,color:"#5A6478",marginBottom:2}}>{c.seedCost}g {"\u2022"} {c.growthDays}d</div>
                  <div style={{fontSize:6,color:"#5A6478",marginBottom:5}}>Yield {c.yieldAmount[0]}-{c.yieldAmount[1]} {"\u2022"} {c.basePrice}g</div>
                  <Btn cls={coins>=c.seedCost?"primary":"dark"} style={{fontSize:6,padding:"5px 10px"}} disabled={coins<c.seedCost}>{coins>=c.seedCost?"Select":"Need "+c.seedCost+"g"}</Btn>
                </div>
              ))}
            </div>
          </div>

          {/* VEGETABLES */}
          <div>
            <div style={{fontSize:9,color:"#4ADE80",marginBottom:8,paddingLeft:4,borderLeft:"2px solid #4ADE80"}}>&#x1F966; Vegetables</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gap:8,maxWidth:700,margin:"0 auto"}}>
              {Object.entries(VEGETABLES).map(([k,c])=>(
                <div key={k} style={{background:seed===k?"#0F2A15":T.panel,border:`3px solid ${seed===k?"#4ADE80":T.border}`,padding:12,textAlign:"center",cursor:"pointer",transition:"all .15s",borderRadius:0}}
                  onClick={()=>{if(coins>=c.seedCost){setSeed(k);noti("Selected "+c.emoji+"! Go plant.");setScr("farm");}else noti("Need "+c.seedCost+"g!");}}>
                  <div style={{fontSize:26,marginBottom:4}}>{c.emoji}</div>
                  <div style={{fontSize:8,color:T.text,marginBottom:3}}>{c.name}</div>
                  <div style={{fontSize:6,color:"#5A6478",marginBottom:2}}>{c.seedCost}g {"\u2022"} {c.growthDays}d</div>
                  <div style={{fontSize:6,color:"#5A6478",marginBottom:5}}>Yield {c.yieldAmount[0]}-{c.yieldAmount[1]} {"\u2022"} {c.basePrice}g</div>
                  <Btn cls={coins>=c.seedCost?"primary":"dark"} style={{fontSize:6,padding:"5px 10px"}} disabled={coins<c.seedCost}>{coins>=c.seedCost?"Select":"Need "+c.seedCost+"g"}</Btn>
                </div>
              ))}
            </div>
          </div>

          {/* GEAR SHOP */}
          <div style={{marginTop:20}}>
            <div style={{fontSize:9,color:"#FB923C",marginBottom:8,paddingLeft:4,borderLeft:"4px solid #E67E22"}}>{"\u{1F6E1}\uFE0F"} Farmer Gear</div>
            <div style={{fontSize:7,color:"#5A6478",marginBottom:10}}>Equip gear to boost crop growth speed! Buy here, view in Gear tab.</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:8,maxWidth:700,margin:"0 auto"}}>
              {GEAR_SLOTS.map(slot=>{
                const current=gear[slot.id];
                const currentIdx=current?GEAR_TIERS.findIndex(t=>t.id===current):-1;
                const nextTier=GEAR_TIERS[currentIdx+1]||null;
                return(
                  <div key={slot.id} style={{background:T.panel,border:`1px solid ${T.border}`,padding:12,textAlign:"center",borderRadius:0}}>
                    <div style={{fontSize:24,marginBottom:4}}>{slot.icon}</div>
                    <div style={{fontSize:8,color:T.text,marginBottom:3}}>{slot.name}</div>
                    {current?<div style={{fontSize:7,marginBottom:4}}>
                      Equipped: <span style={{color:GEAR_TIERS[currentIdx].color,fontWeight:"bold"}}>{GEAR_TIERS[currentIdx].name}</span>
                    </div>:<div style={{fontSize:7,color:"#5A6478",marginBottom:4}}>Empty</div>}
                    {nextTier?(()=>{const dc=applyDiscount(nextTier.cost);return <Btn cls={coins>=dc?"orange":"dark"} style={{fontSize:6,padding:"5px 10px"}} disabled={coins<dc}
                      onClick={async ()=>{
                        if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
                        await sendGameTx('gear','\u{1F6E1}\uFE0F Buy Gear',()=>buyGearOnChain(slot.id,nextTier.id,walletAddress,walletAddressObj,network));
                      }}>
                      {current?"Upgrade ":"Buy "}<span style={{color:nextTier.color}}>{nextTier.name}</span> ({dc}g{tree3Mods.discount>0?" \u2193":""})
                    </Btn>;})()
                    :<div style={{fontSize:6,color:"#FB7185"}}>{"\u{1F4AB}"} MAX TIER</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>}

        {/* GEAR TAB */}
        {scr==="gear"&&<div style={{animation:"fadeIn .3s ease-out"}}>
          <div style={{textAlign:"center",fontSize:12,marginBottom:6,color:T.muted}}>{"\u{1F6E1}\uFE0F"} Farmer Gear</div>
          <div style={{textAlign:"center",fontSize:7,color:"#5A6478",marginBottom:16}}>Equip gear to boost growth speed. Buy gear in the Shop!</div>

          {/* Stats summary */}
          <div style={{background:T.panel,border:`1px solid ${T.border}`,padding:16,maxWidth:500,margin:"0 auto 16px",borderRadius:0,textAlign:"center"}}>
            <div style={{fontSize:9,color:T.muted,marginBottom:10}}>Farmer Stats</div>
            <div style={{display:"flex",justifyContent:"center",gap:20,flexWrap:"wrap"}}>
              <div>
                <div style={{fontSize:20,marginBottom:4}}>{"\u26A1"}</div>
                <div style={{fontSize:8,color:"#FB923C",fontWeight:"bold"}}>+{Math.round(gearSpeedBonus()*100)}%</div>
                <div style={{fontSize:6,color:"#5A6478"}}>Growth Speed</div>
              </div>
              <div>
                <div style={{fontSize:20,marginBottom:4}}>{"\u2728"}</div>
                <div style={{fontSize:8,color:"#FB7185",fontWeight:"bold"}}>{gearCharisma()+Math.round(tree3Mods.charisma*100)}%</div>
                <div style={{fontSize:6,color:"#5A6478"}}>Charisma</div>
              </div>
              <div>
                <div style={{fontSize:20,marginBottom:4}}>{"\u{1F6E1}\uFE0F"}</div>
                <div style={{fontSize:8,color:T.muted,fontWeight:"bold"}}>{equippedCount}/6</div>
                <div style={{fontSize:6,color:"#5A6478"}}>Equipped</div>
              </div>
            </div>
          </div>

          {/* Equipment slots */}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:10,maxWidth:500,margin:"0 auto"}}>
            {GEAR_SLOTS.map(slot=>{
              const current=gear[slot.id];
              const tierData=current?GEAR_TIERS.find(t=>t.id===current):null;
              const currentIdx=current?GEAR_TIERS.findIndex(t=>t.id===current):-1;
              const nextTier=GEAR_TIERS[currentIdx+1]||null;
              return(
                <div key={slot.id} style={{
                  background:T.panel,
                  border:`3px solid ${tierData?tierData.color:T.text}`,
                  padding:16,textAlign:"center",borderRadius:0,
                  boxShadow:tierData?"0 0 12px "+tierData.color+"33":"none",
                }}>
                  <div style={{fontSize:32,marginBottom:6}}>{slot.icon}</div>
                  <div style={{fontSize:9,color:T.muted,marginBottom:4}}>{slot.name}</div>
                  {tierData?<>
                    <div style={{fontSize:8,color:tierData.color,fontWeight:"bold",marginBottom:4}}>{tierData.name}</div>
                    <div style={{fontSize:7,color:"#4ADE80",marginBottom:2}}>+{Math.round(tierData.speedBonus*100)}% Growth Speed</div>
                    {tierData.charismaBonus>0&&<div style={{fontSize:7,color:"#FB7185",marginBottom:2}}>+{Math.round(tierData.charismaBonus*100)}% Charisma</div>}
                    <div style={{display:"flex",justifyContent:"center",gap:4,marginTop:6}}>
                      {GEAR_TIERS.map((t,ti)=>(
                        <div key={t.id} style={{width:8,height:8,borderRadius:0,background:ti<=currentIdx?t.color:T.text,border:"1px solid #999"}}/>
                      ))}
                    </div>
                  </>:<>
                    <div style={{fontSize:8,color:"#5A6478",marginBottom:4}}>Empty Slot</div>
                    <div style={{fontSize:7,color:"#5A6478"}}>Buy in Shop tab!</div>
                  </>}
                  {nextTier&&<div style={{marginTop:8,paddingTop:8,borderTop:`1px solid ${T.border}`}}>
                    <div style={{fontSize:6,color:"#5A6478"}}>Next: <span style={{color:nextTier.color}}>{nextTier.name}</span> (+{Math.round(nextTier.speedBonus*100)}%) {"\u2014"} {applyDiscount(nextTier.cost)}g{tree3Mods.discount>0?" \u2193":""}</div>
                  </div>}
                </div>
              );
            })}
          </div>

          {/* Tier legend */}
          <div style={{marginTop:16,background:T.panel,border:`1px solid ${T.border}`,padding:14,maxWidth:500,margin:"16px auto 0",borderRadius:0}}>
            <div style={{fontSize:8,color:T.muted,marginBottom:8,textAlign:"center"}}>Tier Guide</div>
            <div style={{display:"flex",justifyContent:"center",gap:16,flexWrap:"wrap"}}>
              {GEAR_TIERS.map(t=>(
                <div key={t.id} style={{textAlign:"center"}}>
                  <div style={{fontSize:8,color:t.color,fontWeight:"bold"}}>{t.name}</div>
                  <div style={{fontSize:6,color:"#5A6478"}}>{t.cost}g</div>
                  <div style={{fontSize:6,color:"#4ADE80"}}>+{Math.round(t.speedBonus*100)}% speed</div>
                  {t.charismaBonus>0&&<div style={{fontSize:6,color:"#FB7185"}}>+{Math.round(t.charismaBonus*100)}% charisma</div>}
                </div>
              ))}
            </div>
          </div>
        </div>}

        {/* BANK */}
        {scr==="bank"&&<div style={{animation:"fadeIn .3s ease-out"}}>
          <div style={{textAlign:"center",fontSize:12,marginBottom:6,color:T.muted}}>{"\u{1F3E6}"} Farmer's Bank</div>
          <div style={{textAlign:"center",fontSize:7,color:"#5A6478",marginBottom:16}}>Lock gold in vaults to earn interest! {"\u{1F4B0}"} {coins}g available</div>

          <div style={{display:"flex",flexDirection:"column",gap:12,maxWidth:500,margin:"0 auto"}}>
            {VAULT_OPTS.map((opt,vi)=>{
              const v=vaults[vi];
              const tierColors=["#4ADE80","#5B9BD5","#C0C0C0","#FACC15"];
              const tierBg=["#0C1520","#0C1520","#15181E","#1A1808"];
              const daysElapsed=v.status==="locked"?day-v.lockDay:0;
              const daysLeft=v.status==="locked"?Math.max(0,opt.days-daysElapsed):0;
              const prog=v.status==="locked"?Math.min(daysElapsed/opt.days*100,100):v.status==="claimable"?100:0;
              const cdLeft=v.status==="cooldown"?Math.max(0,v.cooldownEnd-day):0;
              const payout=v.status==="claimable"||v.status==="locked"?Math.floor(v.amount*(1+opt.interest+bankInterestBonus)):0;
              const totalInt=opt.interest+bankInterestBonus;

              return(
                <div key={vi} style={{background:tierBg[vi],border:`1px solid ${tierColors[vi]}`,padding:18,borderRadius:0}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                    <div style={{fontSize:9,color:tierColors[vi],fontWeight:"bold"}}>{opt.label}</div>
                    <div style={{fontSize:7,padding:"2px 8px",borderRadius:0,
                      background:v.status==="idle"?"#151A22":v.status==="locked"?"#0F1525":v.status==="claimable"?"#0F1A15":"#1E0C0C",
                      color:v.status==="idle"?"#5A6478":v.status==="locked"?T.cyan:v.status==="claimable"?T.green:"#F87171",
                    }}>
                      {v.status==="idle"?"Available":v.status==="locked"?"Locked":v.status==="claimable"?"Ready!":"Cooldown"}
                    </div>
                  </div>

                  <div style={{fontSize:7,color:"#5A6478",marginBottom:8,lineHeight:"14px"}}>
                    Deposit: <span style={{color:T.muted,fontWeight:"bold"}}>{opt.deposit.toLocaleString()}g</span>
                    {" \u2022 "} Lock: <span style={{color:T.muted}}>{opt.days} days</span>
                    {" \u2022 "} Interest: <span style={{color:"#4ADE80",fontWeight:"bold"}}>+{Math.round(totalInt*100)}%</span>
                    {bankInterestBonus>0&&<span style={{color:"#A78BFA",fontSize:6}}> (base {Math.round(opt.interest*100)}% +{Math.round(bankInterestBonus*100)}% skill)</span>}
                    {" \u2022 "} Return: <span style={{color:"#FACC15"}}>{Math.floor(opt.deposit*(1+totalInt)).toLocaleString()}g</span>
                  </div>

                  {/* LOCKED state: show progress */}
                  {v.status==="locked"&&<div style={{marginBottom:10}}>
                    <div style={{display:"flex",justifyContent:"space-between",fontSize:6,color:"#5A6478",marginBottom:3}}>
                      <span>Day {daysElapsed}/{opt.days}</span>
                      <span>{daysLeft} days left</span>
                    </div>
                    <div style={{background:T.panel2,height:8,borderRadius:0,overflow:"hidden"}}>
                      <div style={{width:prog+"%",height:"100%",background:`linear-gradient(90deg,${tierColors[vi]},#4CAF50)`,borderRadius:0,transition:"width .3s"}}/>
                    </div>
                    <div style={{fontSize:6,color:"#5A6478",marginTop:4}}>
                      {v.amount.toLocaleString()}g locked {"\u2192"} {payout.toLocaleString()}g at maturity
                    </div>
                  </div>}

                  {/* CLAIMABLE state */}
                  {v.status==="claimable"&&<div style={{marginBottom:10,padding:10,background:"#0F1A15",borderRadius:0,border:`1px solid ${T.border}`}}>
                    <div style={{fontSize:8,color:"#4ADE80",marginBottom:4}}>{"\u2728"} Vault matured!</div>
                    <div style={{fontSize:10,color:"#FACC15",fontWeight:"bold"}}>{payout.toLocaleString()}g ready to claim</div>
                    <div style={{fontSize:6,color:"#5A6478",marginTop:2}}>({v.amount.toLocaleString()}g + {Math.floor(v.amount*totalInt).toLocaleString()}g interest{bankInterestBonus>0?" incl. skill bonus":""})</div>
                  </div>}

                  {/* COOLDOWN state */}
                  {v.status==="cooldown"&&<div style={{marginBottom:10}}>
                    <div style={{fontSize:7,color:"#F87171"}}>{"\u23F3"} Cooldown: {cdLeft} day{cdLeft!==1?"s":""} remaining</div>
                    <div style={{background:T.panel2,height:4,borderRadius:0,overflow:"hidden",marginTop:4}}>
                      <div style={{width:Math.max(0,(1-cdLeft/VAULT_CD)*100)+"%",height:"100%",background:"#F87171",borderRadius:0,transition:"width .3s"}}/>
                    </div>
                  </div>}

                  {/* Action buttons */}
                  {v.status==="idle"&&<Btn cls={coins>=opt.deposit?"primary":"dark"} style={{fontSize:8}} disabled={coins<opt.deposit}
                    onClick={()=>vaultLock(vi)}>
                    Lock {opt.deposit.toLocaleString()}g for {opt.days} days
                  </Btn>}
                  {v.status==="claimable"&&<Btn cls="gold" style={{fontSize:8,animation:"pulse 1.5s infinite"}}
                    onClick={()=>vaultClaim(vi)}>
                    {"\u{1F4B0}"} Claim {payout.toLocaleString()}g
                  </Btn>}
                  {v.status==="locked"&&<div style={{fontSize:7,color:"#67B8E3"}}>{"\u{1F512}"} Locked — {daysLeft} days to go</div>}
                  {v.status==="cooldown"&&<div style={{fontSize:7,color:"#F87171"}}>{"\u{1F512}"} Available in {cdLeft} day{cdLeft!==1?"s":""}</div>}
                </div>
              );
            })}
          </div>

          {/* Bank info */}
          <div style={{marginTop:16,background:T.panel,border:`1px solid ${T.border}`,padding:14,maxWidth:500,margin:"16px auto 0",borderRadius:0}}>
            <div style={{fontSize:8,color:T.muted,marginBottom:8,textAlign:"center"}}>How It Works</div>
            <div style={{fontSize:6,color:"#5A6478",lineHeight:"14px",textAlign:"center"}}>
              <div>1. Lock your gold in a vault for a set number of days</div>
              <div>2. Gold is locked and cannot be used while in the vault</div>
              <div>3. When the lock period ends, claim your gold + interest</div>
              <div>4. After claiming, the vault has a 7-day cooldown before reuse</div>
              <div style={{color:"#4ADE80",marginTop:6}}>Gold stays claimable forever — no rush to collect!</div>
            </div>
          </div>
        </div>}

        {/* SKILLS TAB — ONE tree only, 7 points max */}
        {scr==="skills"&&<div style={{animation:"fadeIn .3s ease-out"}}>
          <div style={{textAlign:"center",fontSize:12,marginBottom:4,color:T.muted}}>{"\u{1F4D6}"} Skill Trees</div>
          <div style={{textAlign:"center",fontSize:7,color:"#5A6478",marginBottom:4}}>
            Points spent: {totalTreePtsSpent}/7 {"\u2022"} Available: <span style={{color:skillPts>0?"#FACC15":"#888",fontWeight:skillPts>0?"bold":"normal"}}>{skillPts}</span>
            {"\u2022"} Bought: {skillPtsBought}/7
            {chosenTree!==null&&<span style={{color:"#FACC15"}}> {"\u2022"} Path: {[SKILL_TREE_1,SKILL_TREE_2,SKILL_TREE_3][chosenTree].icon} {[SKILL_TREE_1,SKILL_TREE_2,SKILL_TREE_3][chosenTree].name}</span>}
          </div>

          {/* Buy skill point box */}
          <div style={{maxWidth:460,margin:"0 auto 12px",background:T.panel,border:`1px solid ${T.border}`,borderRadius:0,padding:12,textAlign:"center"}}>
            <div style={{fontSize:8,color:T.muted,marginBottom:6}}>Buy Skill Point</div>
            {skillPtsBought>=7?<div style={{fontSize:7,color:"#4ADE80"}}>All 7 skill points purchased! {"\u2705"}</div>
            :spCanBuy?(()=>{const discPrice=applyDiscount(spNextPrice);const hasDisc=tree3Mods.discount>0;return<>
              <div style={{fontSize:7,color:"#5A6478",marginBottom:6}}>
                Point #{skillPtsBought+1}/7 — Price: {hasDisc&&<span style={{color:"#5A6478",textDecoration:"line-through",marginRight:4}}>{spNextPrice.toLocaleString()}g</span>}<span style={{color:"#FACC15",fontWeight:"bold"}}>{discPrice.toLocaleString()}g</span>{hasDisc&&<span style={{color:T.green,fontSize:6}}> {"\u2193"}-{Math.round(tree3Mods.discount*100)}%</span>}
              </div>
              <Btn cls={coins>=discPrice?"gold":"dark"} style={{fontSize:8}} disabled={coins<discPrice} onClick={buySkillPt}>
                {"\u2B50"} Buy Skill Point ({discPrice.toLocaleString()}g{hasDisc?" \u2193":""})
              </Btn>
            </>;})():<>
              <div style={{fontSize:7,color:"#5A6478",marginBottom:4}}>
                Next point unlocks on <span style={{color:"#FB923C"}}>Day {spNextUnlockDay}</span> (every {SP_INTERVAL} days)
              </div>
              <div style={{fontSize:6,color:"#5A6478"}}>Current day: {day}</div>
            </>}
            <div style={{display:"flex",justifyContent:"center",gap:6,marginTop:8,flexWrap:"wrap"}}>
              {SP_PRICES.map((p,i)=>{const dp=applyDiscount(p);const hasDisc=tree3Mods.discount>0;return(
                <div key={i} style={{fontSize:6,padding:"3px 8px",borderRadius:0,
                  background:i<skillPtsBought?"rgba(76,175,80,.1)":i===skillPtsBought&&spCanBuy?"rgba(255,215,0,.15)":T.panel2,
                  border:`1px solid ${i<skillPtsBought?"#4ADE80":i===skillPtsBought&&spCanBuy?"#FACC15":T.border}`,
                  color:i<skillPtsBought?"#4ADE80":i===skillPtsBought&&spCanBuy?"#B8860B":"#5A6478",
                }}>{i<skillPtsBought?"\u2713 "+(p>=1000?(p/1000)+"k":p)+"g":hasDisc?(dp>=1000?(dp/1000)+"k":dp)+"g\u2193":(p>=1000?(p/1000)+"k":p)+"g"}</div>
              );})}
            </div>
          </div>

          {/* Choose your tree prompt */}
          {chosenTree===null&&<div style={{maxWidth:460,margin:"0 auto 12px",background:"rgba(255,215,0,.05)",border:"2px solid #FACC15",borderRadius:0,padding:12,textAlign:"center"}}>
            <div style={{fontSize:9,color:"#FACC15",marginBottom:4}}>{"\u2728"} Choose Your Path</div>
            <div style={{fontSize:7,color:"#5A6478"}}>You can only invest in ONE skill tree. Choose wisely — this choice is permanent! Click a tree tab, then spend a point to lock in.</div>
          </div>}

          {/* Tree selector tabs */}
          <div style={{maxWidth:460,margin:"0 auto 0",display:"flex",gap:6,justifyContent:"center"}}>
            {[{tree:SKILL_TREE_1,pts:totalT1Spent,idx:0},{tree:SKILL_TREE_2,pts:totalT2Spent,idx:1},{tree:SKILL_TREE_3,pts:totalT3Spent,idx:2}].map(({tree:tr,pts,idx})=>{
              const isChosen=chosenTree===idx;
              const isLocked=chosenTree!==null&&chosenTree!==idx;
              return(<div key={idx} onClick={()=>!isLocked&&setSkillTab(idx)} style={{
                flex:1,padding:"8px 12px",borderRadius:"6px 6px 0 0",cursor:isLocked?"not-allowed":"pointer",textAlign:"center",
                background:skillTab===idx?"#1a1a3e":isLocked?"#0d0d1a":"rgba(15,18,35,.6)",
                border:skillTab===idx?"2px solid #FACC15":isLocked?"2px solid #1a1a2e":"2px solid #1F2937",
                borderBottom:skillTab===idx?"2px solid #1a1a3e":"2px solid #ddd",
                opacity:isLocked?.4:1, transition:"all .15s", filter:isLocked?"grayscale(0.8)":"none",
              }}>
                <div style={{fontSize:8,color:skillTab===idx?"#FACC15":isLocked?"#aaa":"#888"}}>{tr.icon} {tr.name}</div>
                <div style={{fontSize:6,color:skillTab===idx?T.muted:"#5A6478"}}>
                  {isLocked?"\u{1F512} Locked":isChosen?"\u2705 Chosen":pts+" pts"}
                </div>
              </div>);
            })}
          </div>

          {/* Render the selected tree */}
          {(()=>{
            const treeConfig=[SKILL_TREE_1,SKILL_TREE_2,SKILL_TREE_3][skillTab];
            const treeState=[tree1,tree2,tree3][skillTab];
            const spendFn=[spendT1,spendT2,spendT3][skillTab];
            const ptSpent=[totalT1Spent,totalT2Spent,totalT3Spent][skillTab];
            const isLocked=chosenTree!==null&&chosenTree!==skillTab;
            const bgGrad=["#111827","#0F1A15","#1A1115"][skillTab];

            return(<div style={{maxWidth:460,margin:"0 auto"}}>
              <div style={{background:bgGrad,border:"1px solid "+(isLocked?T.border:"#FACC15"),borderRadius:0,padding:"16px 12px",borderTop:"none",
                opacity:isLocked?.3:1,filter:isLocked?"grayscale(0.7)":"none",transition:"all .3s",position:"relative",
              }}>
                {isLocked&&<div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",
                  background:"rgba(0,0,0,.8)",padding:"16px 24px",borderRadius:0,zIndex:10,textAlign:"center"}}>
                  <div style={{fontSize:16}}>{"\u{1F512}"}</div>
                  <div style={{fontSize:8,color:"#F87171",marginTop:4}}>Path Locked</div>
                  <div style={{fontSize:6,color:"#5A6478",marginTop:2}}>You chose {[SKILL_TREE_1,SKILL_TREE_2,SKILL_TREE_3][chosenTree].name}</div>
                </div>}

                <div style={{textAlign:"center",marginBottom:12,borderBottom:"1px solid rgba(255,215,0,.2)",paddingBottom:8}}>
                  <span style={{fontSize:10,color:"#FACC15"}}>{treeConfig.icon} {treeConfig.name}</span>
                  <span style={{fontSize:7,color:"#5A6478",marginLeft:8}}>({ptSpent} pts)</span>
                </div>

                {treeConfig.layout.map((tierRow,ti)=>(
                  <div key={ti} style={{marginBottom:ti<treeConfig.layout.length-1?8:0}}>
                    <div style={{fontSize:5,color:"#5A6478",textAlign:"center",marginBottom:4}}>TIER {tierRow.tier}</div>
                    <div style={{display:"flex",justifyContent:"center",gap:8,flexWrap:"wrap"}}>
                      {tierRow.nodes.map(({id})=>{
                        const node=treeConfig.nodes[id];
                        const rank=treeState[id];
                        const check=canSpendPoint(treeConfig,treeState,id);
                        const maxed=rank>=node.maxRank;
                        const unlocked=rank>0;
                        const available=!isLocked&&check.ok&&skillPts>0;
                        const lockedByRival=node.exGroup&&Object.entries(treeConfig.nodes).some(([rid,rn])=>rn.exGroup===node.exGroup&&rid!==id&&treeState[rid]>0);
                        // Recursive dead branch check: is ANY ancestor impossible to reach?
                        const isDeadBranch=(nodeId)=>{
                          const nd=treeConfig.nodes[nodeId]; if(!nd)return false;
                          if(treeState[nodeId]>0)return false; // already unlocked = not dead
                          // Check if this node itself is locked by a rival
                          if(nd.exGroup&&Object.entries(treeConfig.nodes).some(([rid,rn])=>rn.exGroup===nd.exGroup&&rid!==nodeId&&treeState[rid]>0))return true;
                          // Check if any prereq is on a dead branch
                          for(const p of nd.prereqs){
                            if(p.or)continue;
                            if(treeState[p.node]>0)continue; // prereq met
                            if(isDeadBranch(p.node))return true;
                          }
                          return false;
                        };
                        const onDeadBranch=!unlocked&&!node.prereqs.some(p=>p.or)&&isDeadBranch(id);
                        const impossible=lockedByRival||onDeadBranch;

                        let borderColor=T.border; let bgColor=T.panel2; let glow="none";
                        if(maxed){borderColor="#FACC15";bgColor="#1A1F10";glow="none";}
                        else if(unlocked){borderColor="#4ADE80";bgColor="#0F1A15";glow="none";}
                        else if(available){borderColor="#67B8E3";bgColor="#0F1525";}

                        return(
                          <div key={id}
                            onClick={()=>{if(isLocked)noti("This tree is locked!");else if(available)spendFn(id);else if(impossible)noti(check.reason||"Path locked");else if(!maxed)noti(check.reason||"Can't unlock yet");}}
                            style={{
                              width:120,padding:10,border:`2px solid ${borderColor}`,borderRadius:0,
                              background:bgColor,boxShadow:glow,cursor:available?"pointer":"default",
                              opacity:impossible?.25:1,transition:"all .15s",textAlign:"center",
                              position:"relative",filter:impossible?"grayscale(0.8)":"none",
                            }}
                          >
                            <div style={{position:"absolute",top:2,right:4,fontSize:6,
                              color:maxed?"#FACC15":unlocked?"#4ADE80":"#555",fontWeight:"bold",
                            }}>{rank}/{node.maxRank}</div>
                            <div style={{fontSize:18,marginBottom:2}}>{node.icon}</div>
                            <div style={{fontSize:7,color:maxed?"#FACC15":unlocked?"#4ADE80":available?T.cyan:"#5A6478",marginBottom:2,fontWeight:unlocked?"bold":"normal"}}>{node.name}</div>
                            <div style={{fontSize:5,color:"#5A6478",lineHeight:"8px"}}>{node.desc}</div>
                            {available&&<div style={{fontSize:5,color:"#67B8E3",marginTop:3}}>[Click to learn]</div>}
                            {impossible&&<div style={{fontSize:5,color:"#F87171",marginTop:3}}>{"\u{1F512}"} Path locked</div>}
                          </div>
                        );
                      })}
                    </div>
                    {ti<treeConfig.layout.length-1&&<div style={{textAlign:"center",padding:"2px 0"}}>
                      <div style={{display:"inline-block",width:2,height:8,background:"rgba(255,215,0,.2)"}}/>
                    </div>}
                  </div>
                ))}
              </div>

              {/* Active bonuses */}
              {ptSpent>0&&!isLocked&&<div style={{background:T.panel,border:`1px solid ${T.border}`,borderRadius:0,padding:12,marginTop:12}}>
                <div style={{fontSize:8,color:T.muted,marginBottom:6,textAlign:"center"}}>Active Bonuses</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:4,fontSize:6}}>
                  {(()=>{
                    if(skillTab===2){const t3=tree3Mods; return(<>
                      {t3.discount>0&&<div style={{textAlign:"center",padding:4,background:T.panel2,borderRadius:0}}><div style={{fontSize:10}}>{"\u{1F4B8}"}</div><div style={{color:"#4ADE80"}}>-{Math.round(t3.discount*100)}% costs</div></div>}
                      {t3.bankInterest>0&&<div style={{textAlign:"center",padding:4,background:T.panel2,borderRadius:0}}><div style={{fontSize:10}}>{"\u{1F3E6}"}</div><div style={{color:"#67B8E3"}}>+{Math.round(t3.bankInterest*100)}% interest</div></div>}
                      {t3.charisma>0&&<div style={{textAlign:"center",padding:4,background:T.panel2,borderRadius:0}}><div style={{fontSize:10}}>{"\u2728"}</div><div style={{color:"#FB7185"}}>+{Math.round(t3.charisma*100)}% charisma</div></div>}
                      {t3.priceAll>0&&<div style={{textAlign:"center",padding:4,background:T.panel2,borderRadius:0}}><div style={{fontSize:10}}>{"\u{1F4B0}"}</div><div style={{color:"#4ADE80"}}>+{Math.round(t3.priceAll*100)}% price all</div></div>}
                      {t3.growthAll>0&&<div style={{textAlign:"center",padding:4,background:T.panel2,borderRadius:0}}><div style={{fontSize:10}}>{"\u26A1"}</div><div style={{color:"#FB923C"}}>+{Math.round(t3.growthAll*100)}% growth all</div></div>}
                    </>);}
                    const mods=skillTab===0?tree1Mods:tree2Mods;
                    const crops=skillTab===0?["strawberry","grapes","banana","tomato","orange","mango"]:["onion","potato","corn","wheat","carrot","sweetpotato"];
                    return crops.map(f=>{const pb=mods.price[f]||0;const gb=mods.growth[f]||0;
                      if(!pb&&!gb)return null;
                      return(<div key={f} style={{textAlign:"center",padding:4,background:T.panel2,borderRadius:0}}>
                        <div style={{fontSize:12}}>{CROPS[f]?.emoji}</div>
                        {pb>0&&<div style={{color:"#4ADE80"}}>+{Math.round(pb*100)}% price</div>}
                        {gb>0&&<div style={{color:"#FB923C"}}>+{Math.round(gb*100)}% growth</div>}
                      </div>);
                    });
                  })()}
                </div>
              </div>}
            </div>);
          })()}
        </div>}




        {/* ========== MARKET TAB — RESTRUCTURED ========== */}
        {scr==="market"&&<div style={{animation:"fadeIn .2s ease-out"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
            <div style={{fontSize:9,color:T.muted}}>Crop Market</div>
            <div style={{fontSize:6,color:T.green}}>Crops last forever — sell whenever!</div>
          </div>
          {Object.keys(inv).length===0?
            <div style={{...pn,textAlign:"center",padding:40,maxWidth:400,margin:"0 auto"}}>
              <div style={{fontSize:28,marginBottom:8}}>{"\u{1F4E6}"}</div><div style={{fontSize:7,color:"#5A6478"}}>No crops! Use Harvest All first.</div>
            </div>
          :<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))",gap:6}}>
            {Object.entries(inv as Record<string,number>).map(([k,amt])=>{
              const c=CROPS[k]; const pr=getEffectivePrice(k,c.basePrice); const df=pr-c.basePrice; const skillBonus=treeMods.price[k]||0;
              return(<div key={k} style={{...pn,padding:10}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                  <span style={{fontSize:24}}>{c.emoji}</span>
                  <div>
                    <div style={{fontSize:8,color:T.text}}>{c.name}</div>
                    <div style={{fontSize:6,color:T.green}}>Qty: {amt}</div>
                  </div>
                </div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div>
                    <div style={{fontSize:7}}>
                      <span style={{color:df>0?T.green:T.text}}>{pr}g each</span>
                      {df!==0&&<span style={{color:T.green,fontSize:6}}> (+{df})</span>}
                      {skillBonus>0&&<span style={{color:"#A78BFA",fontSize:5}}> +{Math.round(skillBonus*100)}%</span>}
                    </div>
                    <div style={{fontSize:9,color:T.gold}}>{amt*pr}g total</div>
                  </div>
                  <Btn cls="gold" style={{fontSize:7,padding:"5px 10px"}} onClick={()=>sell(k)}>Sell All</Btn>
                </div>
              </div>);
            })}
          </div>}
          {/* Stats strip */}
          <div style={{...pn,padding:10,marginTop:10,maxWidth:500,margin:"10px auto 0"}}>
            <div style={{fontSize:8,color:T.muted,marginBottom:6,textAlign:"center"}}>Farm Stats</div>
            {(()=>{
              const cropTypes=Object.keys(harvLog).length;
              const baseNet=earned+(harvTot*25)+(cropTypes*10000);
              const charPct=gearCharisma()+Math.round(tree3Mods.charisma*100);
              const charMult=1+(charPct/100);
              const finalNet=Math.floor(baseNet*charMult);
              return(<div style={{display:"flex",justifyContent:"center",gap:16,flexWrap:"wrap",fontSize:6,color:"#5A6478"}}>
                <span>Earned: {earned}g</span>
                <span>Harvested: {harvTot}</span>
                <span>Types: {cropTypes}/{Object.keys(CROPS).length}</span>
                {charPct>0&&<span style={{color:"#FB7185"}}>Charisma: +{charPct}%</span>}
                <span style={{color:T.gold,fontSize:8,fontWeight:"bold"}}>{finalNet.toLocaleString()} pts</span>
              </div>);
            })()}
          </div>
        </div>}

        {/* ========== UPGRADES TAB — RESTRUCTURED as 2x2 grid ========== */}
        {scr==="upgrades"&&<div style={{animation:"fadeIn .2s ease-out"}}>
          <div style={{fontSize:9,color:T.muted,marginBottom:10,textAlign:"center"}}>Upgrades</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:8,maxWidth:600,margin:"0 auto"}}>

            {/* Farm Size */}
            <div style={{...pn,padding:12}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <div style={{fontSize:8,color:T.text}}>{"\u{1F3E1}"} Farm Size</div>
                <div style={{fontSize:6,color:T.gold}}>{FARM_UPG[fLvl].name}</div>
              </div>
              <div style={{fontSize:6,color:"#5A6478",marginBottom:8}}>{plots.length} plots{fLvl<FARM_UPG.length-1?" \u2192 Next: "+FARM_UPG[fLvl+1].plots:""}</div>
              {fLvl<FARM_UPG.length-1?(()=>{const c=applyDiscount(FARM_UPG[fLvl+1].cost);return <Btn cls={coins>=c?"primary":"dark"} style={{fontSize:7,width:"100%"}} onClick={upgFarm}>Upgrade ({c}g{tree3Mods.discount>0?" \u2193":""})</Btn>;})()
              :<div style={{fontSize:7,color:T.green}}>{"\u{1F3C6}"} MAX!</div>}
            </div>

            {/* Auto-Water */}
            <div style={{...pn,padding:12}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <div style={{fontSize:8,color:T.text}}>{"\u{1F4A7}"} Auto-Water</div>
                {hasAW&&<div style={{fontSize:6,color:T.green}}>{"\u2714"} ACTIVE</div>}
              </div>
              <div style={{fontSize:6,color:"#5A6478",marginBottom:8}}>
                {hasAW?"Auto-waters all crops. Prevents drought.":"One-time purchase. Auto-water ALL crops."}
              </div>
              {!hasAW?(()=>{const c=applyDiscount(AW_COST);return <Btn cls={coins>=c?"blue":"dark"} style={{fontSize:7,width:"100%"}} onClick={async ()=>{
                if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
                await sendGameTx('autoWater','💧 Buy Auto-Water',()=>buyAutoWaterOnChain(walletAddress, walletAddressObj, network));
              }}>Hire ({c}g{tree3Mods.discount>0?" \u2193":""})</Btn>;})()
              :<div style={{fontSize:7,color:T.green}}>{"\u2705"} OWNED</div>}
            </div>

            {/* Yield Boost */}
            <div style={{...pn,padding:12}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <div style={{fontSize:8,color:T.text}}>{"\u{1F33E}"} Yield Boost {ahLv>0&&"Lv"+ahLv}</div>
                {ahLv>=5&&<div style={{fontSize:6,color:T.green}}>MAX</div>}
              </div>
              <div style={{fontSize:6,color:"#5A6478",marginBottom:4}}>
                {ahLv===0?"Each level adds +10% more crops per harvest (on-chain).":"+"+Math.min(ahLv*10,50)+"% more crops harvested"}
              </div>
              {ahLv>0&&<div style={{marginBottom:8}}>
                <div style={{background:T.panel2,height:4,overflow:"hidden",position:"relative"}}>
                  <div style={{width:Math.min(ahLv*20,100)+"%",height:"100%",background:`linear-gradient(90deg,${T.gold},#4ADE80)`,transition:"width .3s"}}/>
                </div>
                <div style={{fontSize:5,color:"#5A6478",marginTop:2}}>{Math.min(ahLv*10,50)}% yield bonus active</div>
              </div>}
              {ahLv<5?(()=>{const c=applyDiscount(YB_COSTS[ahLv]);return <Btn cls={coins>=c?"gold":"dark"} style={{fontSize:7,width:"100%"}} onClick={async ()=>{
                if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
                await sendGameTx('autoHarvest','\u{1F33E} Yield Boost',()=>buyYieldBoostOnChain(walletAddress,walletAddressObj,network));
              }}>{ahLv===0?"Unlock":"Upgrade Lv"+(ahLv+1)} ({c}g{tree3Mods.discount>0?" \u2193":""})</Btn>;})()
              :<div style={{fontSize:7,color:T.green}}>{"\u{1F3C6}"} MAX — +50% yield!</div>}
            </div>

            {/* Auto-Plant */}
            <div style={{...pn,padding:12}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <div style={{fontSize:8,color:T.text}}>{"\u{1F331}"} Auto-Plant</div>
                {hasAP&&<div style={{fontSize:6,color:T.green}}>{"\u2714"} ACTIVE</div>}
              </div>
              <div style={{fontSize:6,color:"#5A6478",marginBottom:4}}>
                {hasAP?"Replants after harvest. Seed cost auto-deducted.":"Auto-replant after harvest. Pick any crop!"}
              </div>
              <div style={{marginBottom:8}}>
                <div style={{fontSize:6,color:T.muted,marginBottom:4}}>{hasAP?"Active crop:":"Pick a crop to plant:"}</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:3}}>
                  {Object.entries(CROPS).map(([k,c])=>(
                    <div key={k} onClick={async ()=>{
                      if(hasAP){
                        if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
                        await sendGameTx('autoPlantCrop','\u{1F331} Set Auto-Plant Crop',()=>setAutoPlantCropOnChain(k,walletAddress,walletAddressObj,network));
                      } else {
                        setApCrop(k);noti("Auto-plant pre-select: "+c.emoji+" "+c.name);
                      }
                    }}
                      style={{fontSize:10,cursor:"pointer",padding:2,border:`1px solid ${apCrop===k?T.gold:T.border}`,background:apCrop===k?"#2A1D08":T.panel2,
                      }} title={c.name+" ("+c.seedCost+"g)"}>{c.emoji}</div>
                  ))}
                </div>
                {apCrop&&<div style={{fontSize:6,color:"#FB923C",marginTop:4}}>{hasAP?"Auto:":"Will plant:"} {CROPS[apCrop].emoji} {CROPS[apCrop].name} ({CROPS[apCrop].seedCost}g/seed)</div>}
              </div>
              {!hasAP?(()=>{const c=applyDiscount(AP_COST);return <Btn cls={apCrop&&coins>=c?"orange":"dark"} style={{fontSize:7,width:"100%"}} onClick={async ()=>{
                if(!isWalletConnected||!walletAddress||!walletAddressObj||!network){noti("Connect wallet!");return;}
                if(!apCrop){noti("Pick a crop above first!");return;}
                await sendGameTx('autoPlant','\u{1F331} Buy Auto-Plant',()=>buyAutoPlantOnChain(apCrop,walletAddress,walletAddressObj,network));
              }}>Hire ({c}g{tree3Mods.discount>0?" \u2193":""})</Btn>;})()
              :<div style={{fontSize:7,color:T.green}}>{"\u2705"} OWNED</div>}
            </div>

          </div>
        </div>}

      </div>{/* end maxWidth container */}
      </div>{/* end GameViewport */}

      {/* ── Legacy BGOLD migration banner ── */}
      {legacyBalance>0n&&!legacyClaimed&&(
        <div style={{background:"#1A0A00",border:"2px solid #F59E0B",margin:"0 auto 8px",maxWidth:600,padding:"10px 16px",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
          <div style={{fontSize:18}}>⚠️</div>
          <div style={{flex:1,minWidth:180}}>
            <div style={{fontSize:8,color:"#FCD34D",fontWeight:"bold",marginBottom:2}}>Lost BGOLD Detected</div>
            <div style={{fontSize:7,color:"#D97706"}}>You have <b>{legacyBalance.toString()}</b> BGOLD on an old contract. Reclaim it as in-game coins, then withdraw to get BGOLD back on the current contract.</div>
          </div>
          <button
            disabled={legacyClaiming||chainPhase!==null}
            onClick={async ()=>{
              if(!walletAddress||!walletAddressObj||!network){return;}
              setLegacyClaiming(true);
              try {
                const result=await claimLegacyCoins(legacyBalance,walletAddress,walletAddressObj,network);
                if(result.success){
                  localStorage.setItem(`cropbob_legacy_claimed_${walletAddress}`,'1');
                  setLegacyBalance(0n); setLegacyClaimed(true);
                  noti(`✅ ${legacyBalance} coins restored! Now click Withdraw BGOLD to mint them.`);
                  setTimeout(()=>window.location.reload(),2000);
                } else { noti("Claim failed: "+(result.error??"unknown")); }
              } catch(e){ noti("Claim error: "+String(e).slice(0,60)); }
              finally{ setLegacyClaiming(false); }
            }}
            style={{background:legacyClaiming?"#374151":"#D97706",color:"#fff",border:"none",padding:"6px 14px",fontSize:7,cursor:legacyClaiming?"not-allowed":"pointer",whiteSpace:"nowrap"}}
          >{legacyClaiming?"Claiming...":"✅ Claim "+legacyBalance.toString()+" coins"}</button>
        </div>
      )}

      <div style={{textAlign:"center",padding:"8px 0 16px",fontSize:6,color:"#2A334A",position:"relative",zIndex:1}}>
        Crop Bob v4.0 — OPNet Edition
        {isWalletConnected&&walletAddress&&<span style={{color:"#2A4A2A",marginLeft:8}}> | {walletAddress.slice(0,8)}…</span>}
      </div>
    </div>{/* end AppShell */}
  </>);
}
