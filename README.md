# Hexbrew

A mobile match-3 roguelike: **Balatro's** run structure (beat an escalating quota, get paid, shop for synergy buffs, repeat until you die) running on **Candy Crush** mechanics (swap, match, cascade, special tiles), wrapped in an original alchemy / witch-brewing theme.

You are a back-alley alchemist. Match magical reagents on the cauldron board to brew enough potion to fill each customer's order before you run out of **Stirs**. Survive escalating orders, earn Coin, and spend it on permanent **Charms** that turn your cauldron into a runaway scoring engine.

## Stack

- **Phaser 3** + **TypeScript** game core
- **Vite** for dev/build
- **Capacitor** to package the same web build for iOS/Android
- Portrait, touch-first (swipe to swap, tap-tap also works)

## Run it

```bash
npm install
npm run dev      # open the printed URL (works in a mobile browser too)
npm run build    # typecheck + production build into dist/
npm run preview  # serve the production build
```

### Package for mobile (Capacitor)

```bash
npm run build
npx cap add android      # and/or: npx cap add ios
npm run cap:sync
npm run cap:android      # opens Android Studio  (cap:ios opens Xcode)
```

## How to play

- **Swipe** a reagent toward a neighbour to swap. Swaps that make no match snap back for free.
- Match **3+** to brew. Score per stir = **Sugar x Mult**. Deeper cascades raise Mult.
- Specials: **4-in-a-row -> Vial** (line clear), **5 -> Elixir** (clears a whole school), **L/T -> Bomb** (3x3). Swap two specials for combos.
- Fill the **Quota** before your **Stirs** run out. Beat Small -> Big -> Boss order each chapter.
- The **Brew Meter** (right of the board) fills on cascades; full = a free Surge Stir.
- **Bosses** apply a **Hex** (barred school, frozen corners, fog, higher quota...). Adapt your build.
- In the **shop**: buy Charms (passive engines), Potions (one-shots), Vouchers (run upgrades), and Reagent packs (curate your tile deck). Sell charms to free slots.

## Project layout

```
src/
  core/        types, theme, RNG, contracts (run state + charm hooks)
  data/        charms, potions, vouchers, bosses, alchemists  (data-driven content)
  engine/      BoardEngine (match-3 sim), ScoreEngine (Sugar x Mult)
  systems/     CharmSystem (event bus), RunManager, Shop, SaveSystem
  ui/          tile textures, widgets, backdrop, haptics
  scenes/      Boot, Menu, Map, Board, Shop, GameOver
  game/        layout constants + cross-scene Store
```

Balancing lives entirely in `src/data/*` and `src/systems/RunManager.ts`.
