// Static game data: weapons, passives, upgrade cards, mods, fusions and ships.

export const MAX_LVL = 5
export const RARITY = [
  { name: 'COMMON', color: '#8fb3ff' },
  { name: 'RARE', color: '#ff5ce1' },
  { name: 'LEGENDARY', color: '#ffc93c' }
]

// Primary weapons: one fires at a time, cycle with LB/RB. Numbers are per level (1..5).
export const WEAPONS = {
  blaster: {
    fam: 'precision',
    name: 'Twin Blaster',
    color: '#ffe866',
    desc: 'Parallel streams of fast bolts.',
    lv: ['Two streams', '+35% damage', 'Third stream', 'Faster fire', 'Fourth stream']
  },
  mortar: {
    fam: 'volatile',
    name: 'Nova Mortar',
    color: '#ff7a2f',
    desc: 'Slow, heavy shells that burst in a huge blast. Kills explode again and chain.',
    lv: ['Big blast, 3 links', '+30% damage', 'Bigger blast, 4 links', 'Faster reload', 'Huge blast, 6 links']
  },
}

// Passive weapons: always on, up to two.
export const PASSIVES = {
  orbit: {
    fam: 'swarm',
    name: 'Orbit Blades',
    color: '#c38bff',
    desc: 'Blades circle your ship and shred anything close.',
    lv: ['Two blades', 'Three blades', 'Four blades', 'Five blades', 'Six blades']
  },
  drones: {
    fam: 'swarm',
    name: 'Drone Wingmen',
    color: '#66ffd1',
    desc: 'Drones fly beside you and shoot the nearest enemy.',
    lv: ['One drone', 'Two drones', '+30% damage', 'Three drones', 'Faster fire']
  }
}

export const STATS = [
  { id: 'dmg', fam: 'precision', name: 'Damage Core', desc: '+20% damage.', rarity: 0, apply: (p) => (p.stats.dmg *= 1.2) },
  { id: 'rate', fam: 'velocity', name: 'Rapid Cycler', desc: '+15% fire rate.', rarity: 0, apply: (p) => (p.stats.rate *= 1.15) },
  { id: 'velocity', fam: 'kinetic', name: 'Railgun Coils', desc: '+25% shot speed and range.', rarity: 0, apply: (p) => ((p.stats.bspeed *= 1.25), (p.stats.range *= 1.1)) },
  { id: 'pierce', fam: 'kinetic', name: 'Piercing Rounds', desc: 'Shots pass through one more enemy.', rarity: 1, apply: (p) => (p.stats.pierce += 1) },
  { id: 'speed', fam: 'velocity', name: 'Thrusters', desc: '+12% move speed.', rarity: 0, apply: (p) => (p.stats.speed *= 1.12) },
  { id: 'magnet', fam: 'harvest', name: 'Geom Magnet', desc: 'Pull geoms from much farther away.', rarity: 0, apply: (p) => (p.stats.magnet += 60) },
  {
    id: 'hull',
    fam: 'fortress',
    name: 'Hull Plating',
    desc: '+1 max HP and repair 1 HP.',
    rarity: 0,
    ok: (p) => !p.mods.has('glass') && p.maxHp < 8,
    apply: (p) => ((p.maxHp += 1), (p.hp = Math.min(p.maxHp, p.hp + 1)))
  },
  { id: 'bombs', fam: 'volatile', name: 'Bomb Bay', desc: '+1 max bombs, and one more bomb now.', rarity: 0, ok: (p) => p.bombMax < 6, apply: (p) => ((p.bombMax += 1), (p.bombs += 1)) },
  { id: 'crit', fam: 'precision', name: 'Targeting AI', desc: '+8% chance to crit for triple damage.', rarity: 1, ok: (p) => p.stats.crit < 0.5, apply: (p) => (p.stats.crit += 0.08) },
  { id: 'repair', fam: 'fortress', name: 'Nanite Repair', desc: 'Fully repair your hull.', rarity: 0, ok: (p) => p.hp < p.maxHp, apply: (p) => (p.hp = p.maxHp) },
  { id: 'shield', fam: 'fortress', name: 'Shield Cell', desc: 'Gain a shield that blocks one hit.', rarity: 1, ok: (p) => p.shield < 3, apply: (p) => (p.shield += 1) },
  { id: 'swarmcore', fam: 'swarm', needs: 'swarm', name: 'Drone Firmware', desc: '+20% drone, blade and turret damage.', rarity: 0, apply: (p) => (p.stats.swarm *= 1.2) },
  { id: 'spares', fam: 'harvest', name: 'Spare Parts', desc: '+2 rerolls and +1 banish for your drafts.', rarity: 0, apply: () => {} },
  // Ship-only cards: they stand in for weapon cards on ships without a gun.
  { id: 'emplace', fam: 'swarm', name: 'Emplacement', desc: '+1 turret slot and turrets last 5s longer.', rarity: 1, only: 'warden', ok: (p) => p.turretBonus < 4, apply: (p) => (p.turretBonus += 1) }
]

// Rule-changing mods: each can be taken once. All are available from the start.
// `needs` (on mods and stat cards): only offered to ships that can use it ('swarm' or 'bombs').
export const MODS = [
  { id: 'fission', fam: 'volatile', name: 'Fission', desc: 'Kills burst into 4 shards that hit other enemies.', rarity: 1 },
  { id: 'chain', fam: 'volatile', name: 'Chain Reaction', desc: 'Enemies explode when they die, hurting their neighbors.', rarity: 1 },
  { id: 'singularity', fam: 'volatile', needs: 'bombs', name: 'Singularity', desc: 'Bombs leave a black hole that eats enemies.', rarity: 2 },
  { id: 'overclock', fam: 'harvest', name: 'Overclock', desc: 'Fire rate rises with your multiplier, up to double at x10.', rarity: 1 },
  { id: 'glass', fam: 'precision', name: 'Glass Cannon', desc: 'Double damage.', con: 'Your max HP becomes 1.', rarity: 2 },
  { id: 'afterimage', fam: 'velocity', name: 'Afterimage', desc: 'Your engine trail burns enemies that touch it.', rarity: 1 },
  { id: 'geomshield', fam: 'harvest', name: 'Geom Shield', desc: 'Every 400 geoms grants a shield, if you have none.', rarity: 1 },
  { id: 'vampire', fam: 'harvest', name: 'Siphon', desc: 'Every 120 kills repairs 1 HP.', rarity: 1 },
  { id: 'recharge', fam: 'volatile', needs: 'bombs', name: 'Bomb Reactor', desc: 'A new bomb charges every 40 seconds.', rarity: 1 },
  { id: 'splitshot', fam: 'kinetic', name: 'Splinter Rounds', desc: 'Shots split in two on their first hit.', rarity: 1 },
  { id: 'nova', fam: 'fortress', name: 'Retaliation', desc: 'When you are hit, fire a 32-shot nova.', rarity: 0 },
  { id: 'frost', fam: 'fortress', name: 'Cryo Rounds', desc: 'Hits slow enemies by 40%.', rarity: 1 },
  { id: 'uplink', fam: 'swarm', needs: 'swarm', name: 'Drone Uplink', desc: 'Drones, turrets and blades attack 40% faster.', rarity: 1 },
  // 1.20: trade-offs (a real upside with a `con`), mods that change what you do, and mods that change the draft.
  { id: 'steady', fam: 'precision', name: 'Steady Aim', desc: 'Standing still: +80% damage, and shots pierce everything.', con: 'Moving: 30% slower fire.', rarity: 1 },
  { id: 'laststand', fam: 'fortress', name: 'Last Stand', desc: 'At 1 HP you deal double damage and fire twice as fast.', con: 'Only while you are down to your last HP.', rarity: 1 },
  { id: 'stakes', fam: 'harvest', name: 'High Stakes', desc: 'Multiplier cap +10, and geoms count double toward it.', con: 'A hit resets your multiplier to x1.', rarity: 1 },
  { id: 'hunted', fam: 'harvest', name: 'Hunted', desc: '+50% score, and enemies drop 50% more geoms.', con: 'The swarm is 25% bigger and 10% faster.', rarity: 0 },
  { id: 'graze', fam: 'velocity', name: 'Graze Engine', desc: 'Enemy bullets that brush past you recharge your ability and score points.', rarity: 1 },
  { id: 'deflect', fam: 'kinetic', name: 'Deflector Rounds', desc: 'Your shots destroy enemy bullets they touch.', rarity: 1 },
  { id: 'tailgun', fam: 'kinetic', name: 'Tail Gun', desc: 'Your gun also fires backwards at half damage.', rarity: 0 },
  { id: 'gravity', fam: 'volatile', name: 'Gravity Rounds', desc: 'Your hits pull nearby enemies toward the target.', rarity: 1 },
  { id: 'sparks', fam: 'harvest', name: 'Geom Sparks', desc: 'Every geom you collect zaps the nearest enemy.', rarity: 0 },
  { id: 'echo', fam: 'swarm', name: 'Echo', desc: 'A ghost of your ship trails behind you and fires your gun at 40%.', rarity: 1 },
  { id: 'wide', fam: 'harvest', name: 'Wide Draft', desc: 'Every draft shows four cards.', rarity: 1 },
]

// Fusions: Legendary mods offered only once you own both parts (like Hades' duo boons).
export const FUSIONS = [
  { id: 'meltdown', fam: 'volatile', parts: ['fission', 'chain'], name: 'Meltdown', desc: 'Kills burst into 6 shards, and every shard explodes where it hits.' },
  { id: 'comet', fam: 'velocity', parts: ['afterimage', 'graze'], name: 'Comet', desc: 'At full speed you ram straight through small enemies, unharmed.' },
  { id: 'horizon', fam: 'volatile', needs: 'bombs', parts: ['singularity', 'recharge'], name: 'Event Horizon', desc: 'Bomb black holes last twice as long and pull wider. Every 25 enemies they eat is a bomb.' },
  { id: 'jackpot', fam: 'harvest', parts: ['stakes', 'overclock'], name: 'Jackpot', desc: 'At max multiplier, geoms score 5x and every 150 you collect gives a bomb.' },
  { id: 'frostbite', fam: 'fortress', parts: ['frost', 'chain'], name: 'Frostbite', desc: 'Slowed enemies shatter when they die, freezing everything near them for 1.5 seconds.' }
]
for (const f of FUSIONS) Object.assign(f, { rarity: 2, fusion: true })
/** Every take-once card: the mods and the fusions. */
export const ALL_MODS = [...MODS, ...FUSIONS]

// Pacts: a downside for a few seconds, then a payoff. One can come up in a normal draft; one runs at a time.
// `needs`: 'bombs'; `hud`: the label under the ship while it runs.
export const PACTS = [
  { id: 'overheat', name: 'Overheat Pact', t: 40, curse: 'For 40 s: your gun fires 30% slower.', reward: 'Then: your weapon +2 levels.', hud: '-30% FIRE' },
  { id: 'blackout', name: 'Blackout Pact', needs: 'bombs', t: 40, curse: 'For 40 s: no bombs.', reward: 'Then: +1 bomb slot, and every slot full.', hud: 'NO BOMBS' },
  { id: 'brittle', name: 'Brittle Pact', t: 30, curse: 'For 30 s: you have 1 max HP.', reward: 'Then: +1 max HP and a full heal.', hud: '1 HP' },
  { id: 'drought', name: 'Drought Pact', t: 30, curse: "For 30 s: geoms don't raise your multiplier.", reward: 'Then: your multiplier jumps to its cap.', hud: 'NO MULTIPLIER' }
]

// Synergy families. Every card belongs to one. Owning 2 / 4 / 6 cards of a family unlocks its bonuses.
// Weapons and passives count double once they reach max level; stat cards count every time you take one.
export const FAMILIES = {
  kinetic: { name: 'KINETIC', color: '#5ee0ff', bonus: ['+1 pierce on all shots', '+1 bounce on all shots', 'Shots gain +35% damage on every pierce and bounce'] },
  volatile: { name: 'VOLATILE', color: '#ffb347', bonus: ['Explosions are 40% bigger', 'Kills have a 30% chance to explode', 'Every kill explodes, explosions deal double'] },
  precision: { name: 'PRECISION', color: '#ffe866', bonus: ['+10% crit chance', 'Crits deal 5x damage', '+20% crit chance, crits deal 6x'] },
  swarm: { name: 'SWARM', color: '#66ffd1', bonus: ['+1 drone, blade and turret', 'Drones, blades and turrets deal +60%', 'Swarm damage x2.5, attacks 50% faster'] },
  velocity: { name: 'VELOCITY', color: '#ff5ce1', bonus: ['+10% speed, ability recharges 20% faster', '+30% damage and +20% fire rate while moving', 'A burning trail follows you, ability recharges twice as fast'] },
  harvest: { name: 'HARVEST', color: '#d8ff3a', bonus: ['Geoms count triple toward your multiplier', 'Multiplier decays half as fast, a hit keeps 80% of it, wider magnet', 'Multiplier cap x20, +5% damage per multiplier step'] },
  fortress: { name: 'FORTRESS', color: '#8fb3ff', bonus: ['Breaking a shield fires a nova', '+1 max HP, regain a shield every 45s', '+1 max HP, regain a shield every 25s'] }
}
export const FAMILY_TIERS = [2, 4, 6]

// Ships: each has its own ability (LT) and one rule that changes how it plays. All are available from the start.
export const SHIPS = [
  {
    id: 'interceptor',
    name: 'Interceptor',
    color: '#ffffff',
    glow: '#5ee0ff',
    role: 'Balanced dogfighter. 3 HP, Twin Blaster.',
    ability: 'barrage',
    abilityName: 'BARRAGE',
    abilityDesc: 'Triple fire rate and piercing bolts for 3 seconds.',
    rule: 'Every kill during a Barrage extends it (up to +2s).',
    hp: 3,
    speed: 1,
    dmg: 1,
    weapon: 'blaster'
  },
  {
    id: 'bombard',
    name: 'Bombard',
    color: '#fff0dc',
    glow: '#ff7a2f',
    role: 'Demolition. 4 HP, Nova Mortar.',
    ability: 'detonate',
    abilityName: 'DETONATE',
    abilityDesc: 'Blow up your shells in flight, right where they are.',
    rule: 'Very slow fire, but blast kills explode again in a chain.',
    hp: 4,
    speed: 1.05,
    dmg: 1,
    weapon: 'mortar'
  },
  {
    id: 'warden',
    name: 'Warden',
    color: '#eaffd6',
    glow: '#9dff5c',
    role: 'Engineer. 4 HP, weak Twin Blaster.',
    ability: 'turret',
    abilityName: 'TURRET',
    abilityDesc: 'Drop a turret that guards the spot (3 at once).',
    rule: 'Your gun deals 60% damage, but turrets get all your upgrades.',
    hp: 4,
    speed: 0.95,
    dmg: 1,
    gunDmg: 0.6,
    weapon: 'blaster'
  }
]
