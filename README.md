# Path of Exile 2 addons

**English** | [Português](README.pt-BR.md) | [Español](README.es.md)

The Path of Exile 2 addons that [NextParty](https://nextpartyapp.com) installs. This repository is the source: what runs is what the CI here builds, from the published commit. Anyone can read the code, check what each addon asks of the app and run everything on their own machine.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

Each addon ships:

- **the interface**: its own page, with the settings, the lists and the history. The host opens it however it likes; in NextParty, under "Open addon", in a separate window;
- **the overlay panels**: what it shows about the game, inside the transparent window of the overlay engine ([Next-Party/overlay](https://github.com/Next-Party/overlay)). The frame, dragging, size and opacity belong to the engine; the addon only draws the content;
- **the background page**: no screen, open and hidden while the addon is installed. This is where the shortcuts and the exchange with the voice room live.

No page talks to the app directly: everything goes through the host (`shared/host`), using the kit protocol from [Next-Party/overlay](https://github.com/Next-Party/overlay), and every permission must be in the addon's `manifest.json`.


## The addons and what each one can read

| Addon | Pages | Permissions | What it reads and where it goes |
| --- | --- | --- | --- |
| [`poe2-cambio`](addons/poe2-cambio/manifest.json): currency exchange | interface, background, "Câmbio" panel | `shortcuts`, `overlay` | The exchange summary, from this same site (`data/cx`). The shortcut only opens and closes the panel. Nothing leaves the PC. |
| [`poe2-item`](addons/poe2-item/manifest.json): item lookup | interface, background, "Item" panel | `clipboard.onShortcut`, `shortcuts`, `overlay` | Reads the clipboard only when you press the shortcut, after copying the item in the game with Ctrl+C. The item stays on the PC; so do the list of dangerous mods and the latest lookups. The gear search opens in the browser, on the official site. |
| [`poe2-build`](addons/poe2-build/manifest.json): party build | interface, background, "Party" and "Fase da build" panels | `overlay`, `game.files` | The Path of Building code you paste stays on the PC. `logs/Client.txt` in the game folder, only to know the character's level. Only the summary (class, level, gems, items and numbers) goes to whoever is in the same voice room, and only while you are in it. |
| [`poe2-campanha`](addons/poe2-campanha/manifest.json): campaign | interface, background, "Campanha" panel | `shortcuts`, `overlay`, `game.files` | The game's areas, from this same site (`data/zones.json`), and `logs/Client.txt` in the game folder, only to know which area you entered. The current step and your notes stay on the PC. |
| [`poe2-filtro`](addons/poe2-filtro/manifest.json): party filter | interface, background | none | Your .filter and your rules stay on the PC. Only the highlights (base names, colour, sound) go to whoever is in the same voice room. The file is downloaded; nothing is written to the game folder. |
| [`poe2-regex`](addons/poe2-regex/manifest.json): search regex | interface, background, "Regex" panel | `shortcuts`, `overlay` | Nothing from the game. The saved regexes stay on the PC; the panel copies one for you to paste into the game search with Ctrl+V. |
| [`poe2-craft`](addons/poe2-craft/manifest.json): crafting simulator | interface | none | The mods and bases, from this same site (`data/crafting.json`). Nothing leaves the PC. |
| [`poe2-instill`](addons/poe2-instill/manifest.json): Instill | interface | none | The recipes, from this same site (`data/instill.json`). The emotions you enter stay on the PC. |
| [`poe2-servicos`](addons/poe2-servicos/manifest.json): services | interface, background, "Serviços" panel | `shortcuts`, `overlay` | Your posts and character name stay on the PC. Only the posts go to whoever is in the same voice room, and only while you are in it. The whisper is copied for you to paste into the game chat. |

What each permission means (the list is closed, and the app denies whatever is not in the manifest):

| Permission | What it does |
| --- | --- |
| `clipboard.onShortcut` | Reads the clipboard only when you press the addon's shortcut. |
| `shortcuts` | Receives the addon's shortcuts: the app reads the key and notifies the addon. It never sends keys. |
| `overlay` | Puts the addon's panels in the transparent window over the game. |
| `game.files` | Reads, in the game folder, only the files the manifest declares (the campaign: `logs/Client.txt`). It is a file read: the game is not opened or touched. |


## What no addon does

Following Grinding Gear Games' third-party tool policy:

- does not read the game's memory; of its files, only the campaign reads `Client.txt`, the log the game writes;
- does not inject code into the game;
- does not send keys or clicks to the game: you are the one who presses Ctrl+C;
- does not read the game screen;
- does not trigger anything in the game on its own, by timer, by file or by screen;
- does not use GGG website endpoints that are not in its developer documentation (the trade search is opened in your browser, as you would do by hand);
- does not ask for or store a password, cookie or session from the GGG website.

The addons are free and are not part of any paid plan: GGG does not allow its content to generate revenue. GGG does not approve tools one by one; read its policy before using them. Use is at your own risk.


## Where the data comes from

- **Currency exchange**: GGG's public Currency Exchange API (`web.poecdn.com/api/currency-exchange/poe2/<hour>`), no token. It does not allow direct calls from the browser and each hour is about 700 KB, so the service here (`server/cx-sync.ts`) keeps 8 days of hours and writes a summary per league to `data/cx`. Each item's value is the average of what was actually traded (the volume on one side over the other), in Exalted Orb, over the last 6 hours; pairs without Exalted come in through the value of the Divine Orb and the Chaos Orb.
- **Item names and campaign areas**: [RePoE](https://github.com/repoe-fork/repoe-fork), which publishes the game data as JSON (`npm run data` generates `public/data/items.json` and `zones.json`). The official Portuguese and Spanish names of areas and bosses come from the game client (`npm run names`, with the game closed; writes `scripts/game-names.json`).
- **Crafting mods and bases**: also from RePoE (`public/data/crafting.json`). The waystone mods too (`public/data/waystones.json`), each with the shortest piece of text only it has, for the search regex. The game does not publish mod weights, so the simulator gives every mod that fits the same chance.
- **Area map**: the drawings from [Exile-UI](https://github.com/Lailloken/Exile-UI) (MIT license, see [NOTICE.md](NOTICE.md)), copied to `public/layouts` with `npm run layouts`.

## The site
The site root (poe2.nextpartyapp.com) is the addon catalog, and `/<id>/` is each addon's guide, with a test of the addon running in the browser, inside the real overlay engine (overlay.nextpartyapp.com): the guide plays the part of NextParty (`shared/catalog/demo-host.ts`) and answers with examples. The HTML is generated at build time from `jogo.json`, the manifests and each addon's `GUIA.md` (`shared/catalog/render.ts`). In the test, the addon pages open with `?demo=1`: they store in the tab's `sessionStorage` (not `localStorage`), and buttons stand in for the keys and the copied item.


## Running on your machine

Requires Node 24.

```sh
npm install
npm run data     # item names and areas
npm run cx       # downloads the exchange hours (the first time takes a few minutes) and writes public/data/cx
npm run dev      # the site at http://localhost:5181; the list of every addon page at /dev.html
npm run check    # lint, types, tests, manifests, permissions, colors and build
```

`npm run dev` starts a sample host (`shared/dev-host.ts`). Open an addon's background page in one tab and the panel or the interface in another: they talk to each other as they would through the host. The list has buttons that send a sample item as if you had copied it in the game and pressed the shortcut, and the code of a sample Path of Building build. To see the party, also open the pages with `?user=u-bruno` (another person in the voice room). In a panel, `?preview=1` shows the preview sample; `?lang=en` and `?lang=es` change the language.

In the build (`npm run build`, in `dist/`), each addon becomes a folder with the pages and the `manifest.json`, and the data goes to `dist/data`. On the server, `node server/cx-sync.ts --watch` with `CX_OUT` pointing to the served `data` folder rewrites the exchange every hour (`CX_STATE` keeps the hours). `VITE_HOST_ORIGINS` (comma-separated origins) at build time sets who may host the pages.

The kit comes from Next-Party/overlay, copied into `vendor/overlay-kit` and pinned to a commit. The `poe2` theme is in `vendor/overlay-kit/temas/poe2` and still needs to go into Next-Party/overlay.


## How the repository is organized

- `addons/<id>/`: one addon per folder, with `manifest.json`, the pages (`interface.html`, one `.html` per panel and `background.html`) and the code in `src/`;
- `shared/`: what more than one addon uses: the host (`shared/host`, the same as in the EVE repository), the texts in three languages (`shared/i18n`), the components (`shared/ui`, `shared/components`), the PoE2 libraries (`shared/lib/poe2-*`: the copied-item reader, the exchange and the data) and the names of the interface tones (`shared/theme`), taken from the overlay theme;
- `server/`: the exchange service;
- `scripts/`: the CI checks and `poe2-data.ts`;
- `vendor/overlay-kit/`: the addon kit (manifest, protocol, the page SDK) and the `poe2` theme.

Colors are written only in the overlay theme (`vendor/overlay-kit/temas/poe2`); `shared/theme/poe2.css` only names the tones from it, and everything else uses the variables.


## New addons come in through a PR

1. Create `addons/<id>/` with the `manifest.json`, the pages and the code. Use only `shared/` and the addon itself: an addon does not import another.
   Along with it, the site guide: `index.html` (copy another addon's) and `GUIA.md` (what it is for, how to use it, FAQ). The shortcuts and "what it accesses" come from the manifest (`access`).
2. Declare in the manifest only the permissions the code uses.
3. The CI checks: lint, types, tests, the manifest, that every host function used has its permission declared (`scripts/check-permissions.ts`), that there is no color outside the theme and that the build passes.
4. The team reviews it. After the merge, the addon shows up on its own in the NextParty list.

Found a problem? Write to social@nextpartyapp.com.


## License

Our code is under the [MIT license](LICENSE). It does not cover Path of Exile 2 names, images and data, which belong to Grinding Gear Games. Path of Exile is a trademark of Grinding Gear Games.
