# OnlyBANS (Tableau viz extension)

BAN and KPI cards for Tableau: a big number, its change against a prior period or a target, and a small trend with a gradient fill. Ratios are worked out from their parts, never averaged. It is plain HTML and JavaScript with no build step. Data never leaves the viewer's browser.

![OnlyBANS cards on Sample - Superstore for December 9 to 22, 2020: a Sales card at $35.3K down 36.6% vs prior period with a weekly trend, a Profit card with the trend behind the number, a Profit Ratio card at 15.2% up 11.3 points with $35.3K sales under it, two compact rows for West and East sales, and four minimal cards by Region](screenshot.png)

## Why

A BAN in plain Tableau usually takes a stack of calculations for every KPI: one for the current value, one for the prior value, the change, up, down and flat versions of it for color, and a normalized measure plus a dual axis for the trend. Then the stack is copied for the next KPI.

OnlyBANS does that work. You put fields on its tiles on the Marks card, and the card adds up the rows Tableau already filtered:

- **Big number** for the selected range
- **Change** vs the prior range or a target, with ▲ ▼, green or red, and words for screen readers
- **Trend** of the whole window, with the selected weeks shaded and a gradient area (native Tableau areas are a solid color)

## Highlights

- Three layouts: stacked (number, then trend), trend behind the number, and a compact row for short strips (the change moves under the number when the row is too narrow for it); with or without a card frame
- A style gallery in Format, plus every option on its own: colors, font, number size, alignment, trend fill (gradient, solid or none)
- Ratios like Profit Ratio from their parts: Profit on Value, Sales on Divide by. The big number, the comparison and every trend point divide the totals
- A percentage KPI changes by points ("▲ 11.3 pts"), not by a percent of a percent
- Higher or lower is better, per card, so costs turn green when they go down
- Compare with the prior period, the target, or both at once, each on its own line
- A comparison tolerance, so a change of a percent or two is neither green nor red
- The highest and lowest points marked on the trend, if you want them
- A target from a typed number, a parameter or a field on the Tooltip tile
- Keyboard and screen reader access to the trend: Tab to it, then the arrow keys read each point
- Number format follows Tableau's, or set your own: currency, percentage, decimals, K/M/B, prefix, suffix, multiply by (for a value per thousand)
- A second line with the bottom part of a ratio for scale, such as "$35.3K sales" under Profit Ratio
- The label can show a parameter's value, such as `{Select KPI}`
- Copy style and Paste style between cards
- Colorblind-safe green and red with 5:1 text contrast, always with ▲ ▼ and screen-reader text
- Viewers never see field names, setup messages or the Format button

## Get started

**Requirements:** Tableau 2024.2 or later (Desktop, Server or Cloud), which added viz extensions.

1. Download [OnlyBANS.trex](https://github.com/LuigiCicciari/OnlyBANS/raw/main/OnlyBANS.trex). It's a small manifest that points to the hosted copy on GitHub Pages, so there is nothing to install.
2. In a worksheet, open the Marks card type menu, choose **Add Extension** → **Access Local Viz Extensions**, and pick the `.trex`. Tableau keeps the extension's address in the workbook, so the `.trex` is only needed when adding it.
3. Drag a number onto **Value**. That's a working card. Open the settings with **Format Extension** on the Marks card, or the sliders icon in the card's corner. Settings are saved in the workbook.

On Tableau Cloud or Tableau Server, a site admin must first add `https://luigicicciari.github.io/OnlyBANS/index.html` to the allowed extensions.

Workbooks load the extension from the hosted copy, so every workbook gets each new version as soon as it's published here. [CHANGELOG.md](CHANGELOG.md) lists what changed. To control when updates arrive, [host your own copy](#hosting-your-own-copy).

## The tiles on the Marks card

Each tile is optional except Value. Add them as you need more:

| Tile | Put here | What it does |
|---|---|---|
| **Value** | A number, such as `SUM(Sales)`, or the top of a ratio, such as `SUM(Profit)` | The big number |
| **Divide by** | The bottom of a ratio, such as `SUM(Sales)` | Makes the big number Value ÷ Divide by, from the totals |
| **Date** | A date for the trend, such as `WEEK(Order Date)` | Draws the trend, one point per date |
| **Period** | A calculation that returns `Current` or `Prior` (see below) | Picks the rows for the big number and for the comparison |

Value and Divide by take measures. To count a dimension, such as distinct customers, put `Customer ID` on Detail, change it to Measure → Count (Distinct), then drag that pill onto Value. Or use a calculation like `COUNTD([Customer ID])`.

What you get at each step:

1. **Value only:** the big number is the total of the sheet's rows.
2. **Value and Date:** a trend; the big number is the last point and the change is against the point before it (week over week, for weeks). Format → Comparison can make the big number the total instead.
3. **Add Period:** the big number is exactly the selected range, compared with the range before it, while the trend still shows the whole window.
4. **Add Divide by** for a ratio, or a **target** in Format → Comparison.

## Targets

Tableau allows four tiles on a viz extension, so a target is picked in Format → Comparison → Target instead:

- **A number** typed in, in the same units as Value.
- **A parameter**, such as a `Sales Goal` number parameter. The card follows it when it changes.
- **A field on the Tooltip tile**, such as a target calculation. Put the field on Tooltip, then pick it in Format. Choose whether it is one value (the same on every row; if the rows disagree there is no target, and authors see a note) or added up over the big number's rows.

Multiply by applies to the target too, so they stay comparable.

### Prior period and target together

Format → Comparison → Compare to → **Prior period and target** shows two changes, one under the other: "▼ 36.6% vs prior period" and "▼ 86.4% vs target". Each is worked out on its own, with its own arrow, color and screen-reader words. If one can't be worked out (no target set, or no Prior rows), the other still shows, and authors see a note saying why. Your words after the change go on the prior period's line; the second line says "vs target". In the compact row layout the two sit right of the number, or under it when the card is too narrow.

## Comparison tolerance

Format → Comparison → **Comparison tolerance** sets how big a change has to be before it counts as better or worse. With ±2%, a change of 2% or less (2% itself included) is gray instead of green or red. Its arrow and amount still show the real change, and screen readers hear "within 2%". It applies to the prior period and the target alike.

- For most KPIs it's a percent of the value compared with: Sales of $102K against $100K is within ±2%.
- For a percentage, like Profit Ratio, it's in points, the same way the change is shown: 12.7% against 11.9% is 0.8 points, so it's within ±1.
- Compared with 0 there is no percent change, so a percent tolerance doesn't apply and the change keeps its color.
- 0, the default, turns it off.

## Highest and lowest points

Format → Trend → **Mark the highest and lowest points** puts a small gray dot on each. They count only the points the trend shows, so Show the last and Partial periods → Leave them off are taken into account, and missing values are skipped. Hovering a point says "highest" or "lowest", and the trend's description for screen readers names both. When two points tie, the most recent gets the dot and both say "tied highest". A flat trend has no highest or lowest, so it gets no dots. When the last point is the highest or lowest, it keeps the last-point dot. With Partial periods → Mark them, a partial highest or lowest point also says which days it holds.

## Selected range vs prior range (the Period tile)

A viz extension only sees its own worksheet's rows, after that sheet's filters, so the selected range, the prior range and the trend window have to arrive as one set of rows. The Period calculation marks which is which. With `Start Date` and `End Date` parameters, in Sample Superstore:

```
// BAN Period
IF [Order Date] >= [Start Date] AND [Order Date] <= [End Date] THEN 'Current'
ELSEIF [Order Date] >= DATEADD('day', -(DATEDIFF('day', [Start Date], [End Date]) + 1), [Start Date])
   AND [Order Date] < [Start Date] THEN 'Prior'
END
```

Then on the worksheet:

- `WEEK(Order Date)` on **Date**, `BAN Period` on **Period**, `SUM(Sales)` on **Value**.
- A filter that keeps the trend window and both ranges, for example a calculation `([Order Date] >= DATEADD('week', -12, DATETRUNC('week', [End Date])) AND [Order Date] <= [End Date]) OR NOT ISNULL([BAN Period])` set to True. The upper limit keeps dates after End Date out of the trend.

A week that is only partly inside the selected range arrives as two rows, one marked `Current` and one not. The big number counts only the `Current` part, and the trend point counts the whole week. Same period last year works the same way: return `Prior` for those dates instead (see Choosing the prior range below).

Period values are read without regard to case: `Current`, `Selected`, `True` or `Yes` mark the selected range; `Prior`, `Previous` or `Comparison` mark the range to compare with. Anything else, or Null, only feeds the trend. If the prior range is outside the trend window you want to show, see the last paragraph of Choosing the prior range.

**Which numbers can be added up.** A range usually spans several rows, one per week. By default OnlyBANS adds rows only for fields that Tableau names `SUM(...)` or `CNT(...)` (a count). Anything else, such as `AVG`, `CNTD`, `MEDIAN` or `AGG` of a calculation, is used only when its range is a single row, for example with Value and Period but no Date. When it would span several rows, the card shows a dash instead of a number that could be wrong, and authors see a note.

A calculation shows as `AGG(...)` even when it is really a sum, like `SUM([Cost]) * 0.97`. Tell the card in Format → Number → Adding up rows: **Adds up** for a sum or a sum times a fixed number, **Doesn't add up** for an average, a distinct count or a ratio. A distinct count of customers across weeks can't be added, because the same customer can buy in two weeks. For a ratio, put its parts on Value and Divide by as sums, not the ratio calculation itself. The choice belongs to the field it was set for: put another field on the tile and the card goes back to Automatic for it.

### Choosing the prior range

The `Prior` line of `BAN Period` decides what the big number is compared with. Swap in one of these, all in Sample Superstore with `Start Date` and `End Date` parameters:

**The days just before, same length** (the recipe above). Four weeks compare with the four weeks before them; ten days with the ten days before.

**The same weekdays, whole weeks back.** Useful when weekdays matter, or for week-to-date views: Monday to Wednesday compares with Monday to Wednesday a week earlier, and four full weeks with the four weeks before.

```
ELSEIF [Order Date] >= DATEADD('week', -INT((DATEDIFF('day', [Start Date], [End Date]) + 7) / 7), [Start Date])
   AND [Order Date] <= DATEADD('week', -INT((DATEDIFF('day', [Start Date], [End Date]) + 7) / 7), [End Date]) THEN 'Prior'
```

It moves back as many whole weeks as the range needs, so the two ranges never overlap. A plain `DATEADD('week', -1, ...)` would overlap the selected range for anything longer than a week.

**The same range last year.**

```
ELSEIF [Order Date] >= DATEADD('week', -52, [Start Date])
   AND [Order Date] <= DATEADD('week', -52, [End Date]) THEN 'Prior'
```

52 weeks back keeps the weekdays (a Monday compares with a Monday). Use `DATEADD('year', -1, ...)` instead to keep the calendar dates.

The worksheet filter keeps last year's rows for the comparison, so they would also show up on the trend. To keep them off it, pick your trend's start date parameter in Format → Trend → Starts at; the trend then begins at the period that holds that date. The period's length comes from the Date field: with `WEEK(Order Date)`, the week holding the start date stays. When Date holds a calculation, such as a week-start date, the card can't read the level from its name: set Format → Trend → Each point covers (Week, Month and so on). Until then, only points on or after the start date stay. Or use Format → Trend → Show the last N points. Either way, the big number and its change still use every row.

**Partial weeks.** A start date in the middle of a week leaves that week with only some of its days, so its point is lower. The same goes for the last week of a week-to-date view. By default these points show as they are. Format → Trend → Partial periods can instead mark them (a dashed line and a ring, and hovering names the days, such as "partial: Sep 9 to 13") or leave them off. For the last week, also pick your end date parameter in Data ends at. The big number always counts every day.

The days in the label come from Starts at and Data ends at, not from the data: the card only sees one total per week, never single days. So the sheet's own filter has to start and end on those same dates, for example a trend filter `[Order Date] >= [Trend Start] AND [Order Date] <= [End Date]` with Starts at set to Trend Start and Data ends at set to End Date. If a trend point comes after Data ends at, the filter clearly doesn't end there, and authors see a note.

To let viewers choose, put the choices in a string parameter such as `Compare To` and pick the `Prior` line with `CASE [Compare To]`.

## Hosting your own copy

Some organizations don't allow extensions that load from outside their network, for example on Tableau Server behind a firewall. OnlyBANS is a set of static files with no server code, and it makes no network calls of its own. To host it yourself:

1. Copy `index.html`, `format.html`, `icon.png` and the `src`, `css` and `lib` folders to any web server your Tableau users can reach. Tableau requires HTTPS for extensions (except on `localhost`).
2. Make a copy of `OnlyBANS.trex` and change its `<url>` to the address of your `index.html`, for example `https://intranet.example.com/onlybans/index.html`.
3. Add that address to the allowed extensions on Tableau Server or Tableau Cloud, and use your `.trex` when adding the extension.

Your copy only changes when you copy newer files to it. The version shows on the info icon in the card's corner while authoring, and CHANGELOG.md lists what changed.

## Status

Version 1.0. [CHANGELOG.md](CHANGELOG.md) lists every change.

## Privacy

Worksheet data stays in the viewer's browser. No analytics, tracking or cookies. See [PRIVACY.md](PRIVACY.md).

## Support

Questions, bugs and ideas: [GitHub issues](https://github.com/LuigiCicciari/OnlyBANS/issues). Security problems: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE), with plain-language [terms of use](TERMS.md). Tableau is a trademark of Salesforce, Inc. OnlyBANS is an independent project, not made or endorsed by Tableau or Salesforce.

## Libraries

The Tableau Extensions API, under the Apache License 2.0. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
