[Português](README.md)

<img src="public/icon.png" width="64" alt="Arsenal logo">

# Arsenal: CS2 skin and loadout planner

Plan your CS2 loadout, compare prices and see how much you still need to spend after accounting for the skins you own.

![Simulator showing ten pistols, an owned Glock-18 and progress by category](docs/img/en/home.png)

## Features

The screenshots use a fictional profile and sample prices.

### Guided simulator

Pick a weapon, choose a skin and wear level, then return to the grid to continue. You can keep the default, use a skin you own or skip the weapon. For knives, gloves and shared weapons, choose a skin for each side or use one on both teams and count it once.

![Choosing a Glock-18, checking prices and adding it to the plan](docs/img/en/fluxo.gif)

### Agents, stickers and other items

Pick one agent for CT and one for T, or keep the default models. Under **Other items**, browse stickers, cases, capsules, charms, patches, music kits, graffiti, pins and passes. Filter stickers by finish, team, player, tournament, capsule and price, and set how many of each item you want.

![Choosing an agent for the CT and T sides](docs/img/en/agentes.png)

### Compare markets and versions

Compare Steam, Buff163, CSFloat and Skinport by wear or switch between Normal, StatTrak™ and Souvenir where available. Green highlights the lowest valid price. A price above twice or below half the median of the other markets gets an **outlier** warning and cannot win the lowest-price comparison.

![Glock-18 Block-18 switching between four markets and three versions](docs/img/en/comparar.gif)

[View market table](docs/img/en/precos-mercados.png) · [View version table](docs/img/en/precos-versoes.png)

### Public Steam inventory

Paste a profile or inventory URL, custom ID or SteamID64 and review the preview before confirming. Under **Include in valuation**, select the groups that count toward the total and the quote queue. Search and display filters only change which items you see.

![Inventory with skins included in the valuation and cases and graffiti excluded](docs/img/en/inventario.png)

### The Plan

The target total includes all selections, while **Still to buy** deducts exact matches for skin, variant and wear in your inventory. For items with a quantity, the plan only charges the units you are missing. Reserved funds and expected net sale proceeds reduce the amount you need to add without making any trades. Use **Plan copy** to export or import a JSON file with your selections, manual prices and reserved funds, then review changes before replacing the plan.

![Budget for four skins, including one already owned, reserved funds and expected sale proceeds](docs/img/en/plano.png)

### Refresh all

Choose whether to refresh markets, plan items and inventory items, then expand the queue to see where each item comes from. The queue combines duplicates, excludes defaults and non-marketable items, and skips quotes less than 24 hours old by default. Arsenal updates markets first, waits five seconds between Steam requests and keeps completed results if Steam rate-limits the queue.

![Queue preview showing fewer requests and a shorter estimate after excluding inventory items](docs/img/en/atualizar.gif)

[View expanded queue](docs/img/en/atualizar-tudo.png)

### Languages and currencies

Choose English, Portuguese or Spanish and set your currency using the header button. Automatic mode checks the public Steam profile country first and then the browser region, without requesting GPS access. Arsenal fetches exchange rates at first launch and uses Brazilian reais until the rates arrive.

<img src="docs/img/en/celular.png" width="320" alt="The Plan on a 390-pixel screen with English labels and prices in US dollars">

## Getting started

You need 64-bit Windows 10 or 11. Node.js comes in the package.

1. Download [Arsenal-windows-x64.zip](https://github.com/KZA86/CS-ARSENAL/releases/latest/download/Arsenal-windows-x64.zip).
2. Extract every file to a folder of your own, such as Documents.
3. Open `Arsenal.exe`, the file with the green A. Arsenal opens in your browser.

`Arsenal.exe` is not digitally signed, so Windows may show a warning the first time: choose **More info**, then **Run anyway**. Its source is in [scripts/Arsenal.cs](scripts/Arsenal.cs).

In the first window, set **Idioma** to **English**, then sync a public inventory or select **Continue without syncing**. Arsenal remembers your choice. The profile button reopens the window.

On first launch, **Price unavailable** appears while data is missing. Offline, you can use manual prices and saved quotes. New requests require a connection. Totals with missing prices are marked as partial.

To close Arsenal, close the **Arsenal - servidor local** window, which sits minimized in the taskbar.

### Update without losing your plan

1. Close Arsenal through the **Arsenal - servidor local** window.
2. Download the new version and extract it to a different folder.
3. Copy the `local` folder from the old version into the new one before opening it. If you already opened the new one, close it and replace its `local` folder.
4. Open `Arsenal.exe` in the new folder. Delete the old one only after checking your plan.

### Use the source code

Install Node.js 26 with npm, run these commands in the project directory and open [http://127.0.0.1:4178/](http://127.0.0.1:4178/).

```sh
npm install
npm start
```

With Node.js installed, `Arsenal.exe` also works in the source folder. To build the Release package in `dist/`, run `node scripts/package.cjs`, which only uses committed files.

## Privacy

The server only accepts connections from your computer. The SQLite database stays in `local/`, outside Git. To back it up, stop the server and copy that folder. Share only tracked files.

Arsenal only reads public inventories. It sends the identifier you enter to Steam for synchronization and requests external thumbnails from image servers. Other external requests fetch prices and exchange rates. Your plan, reserved funds and expected sales stay on your computer.

## Data sources

- [ByMykel CSGO-API](https://github.com/ByMykel/CSGO-API) supplies the catalog. To refresh agents, stickers and other items, run `node scripts/items.cjs`. Valuation uses the Steam market name and does not add premiums for float, pattern, phase or applied stickers.
- [CSGOTrader](https://csgotrader.app/prices/) supplies USD reference files. The server checks for updates at launch at most once every 24 hours or on demand. If a source fails or returns older data, Arsenal keeps its last valid copy. Check the provider’s terms before reusing the data.
- [Steam Community Market](https://steamcommunity.com/market/) supplies the lowest listing, median and volume when available, subject to the [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/) and rate limits. Individual quotes show a warning after seven days. Manual prices take priority, followed by individual Steam quotes and the selected reference market.
- [ExchangeRate-API](https://www.exchangerate-api.com/) provides exchange rates with [attribution and local caching](https://www.exchangerate-api.com/docs/free). Territory codes come from [Unicode CLDR](CLDR-LICENSE.txt). Arsenal stores market prices in USD and converts them for display. It stores reserved funds, sales, individual quotes and manual prices in Brazilian centavos.

| Market | Reference |
| --- | --- |
| [Steam](https://prices.csgotrader.app/latest/steam.json) | First available average over 24 hours, 7, 30 or 90 days |
| [Buff163](https://prices.csgotrader.app/latest/buff163.json) | Lowest listing |
| [CSFloat](https://prices.csgotrader.app/latest/csfloat.json) | Lowest listing or reference price |
| [Skinport](https://prices.csgotrader.app/latest/skinport.json) | Lowest listing or suggested price |

Steam Wallet funds cannot be withdrawn. Other markets charge their own fees, so prices are indicative.

## Tests

After `npm install`, run `npm test` and `npm run test:ui`. UI tests use Chrome, Playwright and in-memory SQLite on ports 49387, 49388 and 49389. To regenerate screenshots and GIFs in both languages, run `npm install --no-save sharp`, then `npm run screenshots`. The script uses port 49482, fictional data and offline markets.

## License

Arsenal’s code is covered by the [MIT License](LICENSE). The catalog follows the [ByMykel CSGO-API license](https://github.com/ByMykel/CSGO-API#license). Steam/Valve thumbnails and the CT and T emblems are excluded from Arsenal’s MIT license. The app downloads prices and exchange rates at runtime. The repository does not distribute those providers’ data files. The Windows package includes Node.js, with its license in `NODE-LICENSE.txt`.
