# Changelog

All notable changes to OnlyBANS. Versions follow [Semantic Versioning](https://semver.org): MAJOR.MINOR.PATCH, where a patch fixes bugs, a minor version adds features without breaking anything, and a major version changes something existing (read its notes before updating). The version in use shows when hovering the info icon in the card's corner while authoring.

## 1.3.1 (2026-12-31)

**Fixed**
- Extra lines under the number (progress and "On pace for", a second line, a sentence) could run past the bottom of a short card, most often with the Progress style or no trend. The big number now shrinks until everything fits, and a card with no trend keeps a margin at the bottom. Cards that already fit don't change.

## 1.3.0 (2026-12-31)

Everything new is off until you turn it on. Viewers see existing cards exactly as before.

**Added**
- One card per member → Click a card to select it, for dashboard actions: selects the card's rows in Tableau, so filter actions on Select run. Ctrl or Cmd adds cards; Enter, Space and Escape work from the keyboard; a picked card has an outline and a ✓.
- One card per measure: with Measure Names on Detail, each card uses its own rows' number format, and each trend its own scale.
- One card per member → rank ("#2 of 4") and share of all ("29% of all").
- Trend → Say when the latest point is a record or a streak, and Flag an unusual change (more than 2.5 times the usual change, with a !). With Period, about the last point in the selected range; partial periods are skipped.
- Trend → Show → Up and down blocks.
- Trend → Show a running total over the selected range (only the range's days; a ratio runs as its parts; the prior period and the target line run with it).
- Trend → Long gaps in the dates → Break the line.
- Style → Big number color → Green or red by level, with Good at and Warn at, a ✓ or ! and screen-reader words.
- Style → Colors: Light, Tableau, Dark and High contrast sets, each checked for contrast.
- Number → Separators: As Tableau formats Value (everywhere), 1,234.5, 1.234,5, 1 234,5 or 1’234.5, for every number on the card. Automatic, the default, keeps cards as they were.

## 1.2.0 (2026-12-31)

Everything new is off until you turn it on. Viewers see existing cards exactly as before; authors may see notes laid out differently (see Fixed).

**Added**
- Format → Number → Second line → Show its change vs the prior period: the second line's own change, in gray, such as "$35.3K sales ▼ 36.6%" under Profit Ratio. It shows why a ratio moved. It shows when the card compares with the prior period; otherwise authors see a note. Screen readers hear it with the card.
- Format → Style → Change looks like → Colored text: the change without its pill. Same arrow, amount, words and screen-reader text. The color reads at 4.5:1 or better on the card's background: the usual green, red or gray, the lighter pill colors on a dark background, or else the text color.
- Format → Trend → Show → Bars: one bar per point, always from zero, with the shaded range, the last bar marked, highest and lowest dots, hover and keyboard. Marked partial periods are lighter with a dashed outline; values below zero hang from a zero line.
- Format → Trend → Start the scale at zero, for the line and area.
- Format → Trend → Average line over N points. A ratio averages its parts.
- Format → Trend → Show the prior period over the current one: the prior range's points, dashed, lined up point by point. Needs Period.
- Format → Trend → Show the target as a line, for a ratio or a value that doesn't add up. A total gets an author note instead.
- A small legend names those lines; hover, the arrow keys and screen readers include their values.
- Format → Comparison → Show progress toward the target: a bar and "71% of $50.0K target". With the range's start and end date parameters, and for a total, a tick for how much of the range has passed and "On pace for". As of can be today or a date parameter.
- Format → Style → One card per member: with a field on the Detail tile, a grid of cards, one per member, each a full card. Order, at most, one scale for every trend, and an All card. Cards that would be too small to read are left out, with "Showing 2 of 4".
- Format → Number → Label → Subtitle, which can show parameter values.
- Format → Comparison → Show the compared value, and Show details on hover (current, prior and target with each change; Tab reaches it too).
- Format → Style → Big number color (green or red, like the change) and Stripe on the left (accent, or like the change).
- Style gallery: Bars, Stripe and Progress. Picking a gallery style now also resets the change style, number color and stripe, so each style looks the same every time.

**Fixed**
- Long author notes could push the trend out of a small card. Notes now scroll in their own box (hover shows the full text), and the trend keeps at least a quarter of a stacked card. In the compact row a note is one line along the bottom edge. Viewers never see notes, so their cards don't change.

## 1.1.0 (2026-12-21)

Everything new is off until you turn it on. The only change to existing cards is the compact row fix below.

**Added**
- Format → Comparison → Compare to → Prior period and target: two changes, one under the other. Each is worked out on its own, so a missing target never hides the prior period's change, and the other way round. In the compact row layout they move under the number when the card is too narrow for them beside it.
- Format → Comparison → Comparison tolerance: a change this small or smaller (the boundary included) is neither better nor worse, so its pill turns gray. The arrow and amount still show the real change, and screen readers hear "within 2%". It's in points for a percentage KPI, and in percent of the comparison value otherwise. It applies to the prior period and the target.
- Format → Trend → Mark the highest and lowest points: small gray dots, counted among the points the trend shows. Hovering says "highest" or "lowest" (or "tied highest"), the trend's screen-reader description names both, and a partial point says which days it holds when Partial periods is set to Mark them.
- When the trend is on but has fewer than two points to draw (for example, the Starts at date has moved past the data), the card says so instead of the trend just disappearing. Authors see a note with what to change; viewers see "No trend data for these dates".

**Fixed**
- Compact row: on a narrow card, or with long words after the change, the change pill could be cut off at the right edge or crowd the number, and the trend disappeared. The change, its words and the second line now move under the number when they don't fit beside it. Rows with room look the same as before.

## 1.0.0 (2026-12-18)

First release.

**Added**
- Marks card tiles: Value, Divide by, Date and Period. Only Value is needed.
- Target from a typed number, a number parameter (followed as it changes) or a field on the Tooltip tile, picked in Format.
- Big number for the selected range, with its change vs the prior range or a target: ▲ ▼, colorblind-safe green and red, and screen-reader text. Higher or lower is better, per card.
- Ratios from their parts (Value ÷ Divide by), for the big number, the comparison and every trend point.
- A percentage KPI changes by points.
- Only sums and counts are added up across rows. Other aggregations (AVG, CNTD, MEDIAN, AGG) are used only when a range is a single row; otherwise the card shows a dash instead of a number that could be wrong. Format → Number → Adding up rows can mark a calculation as one that adds up (or doesn't). The choice applies only to the field it was set for, so it can't carry over to another field by mistake.
- Trend: line and gradient area, line only, or none; the selected range shaded; the last point marked; hover a point for its date and value. Points are spaced by date, so a missing week shows as a wider gap. Tab to the trend and use the arrow keys to hear each point.
- Format → Trend → Starts at: a date parameter the trend starts at, so rows kept only for the comparison (such as last year's) stay off the trend. The big number still uses them. The week, month or year that holds the start date stays, read from the Date field's level, or set in Format → Trend → Each point covers when Date holds a calculation.
- Format → Trend → Partial periods: show weeks or months that the trend's start or end date cuts short as they are (the default), mark them with a dashed line, a ring and the days they hold, or leave them off. The days come from Starts at and Data ends at, so the sheet's filter has to use the same dates; authors see a note when a trend point comes after Data ends at.
- If a field on Divide by, Period or Date can't be found in the sheet's data, the card shows a dash instead of a number worked out without it. Authors see a note.
- Fields are matched to the sheet's data by id when Tableau's ids can be compared, so two fields with the same name can't be mixed up. Authors can hover the info icon to see whether fields matched by id or by name, and the Date level.
- README recipes for the prior range: the days just before, the same weekdays whole weeks back, and the same range last year.
- Layouts: stacked, trend behind the number, and compact row; with or without a card frame.
- Format: a style gallery, colors, font, number size, alignment, number format (follows Tableau's, or currency, percentage, decimals, K/M/B, prefix, suffix, multiply by), a second line with a ratio's bottom part, comparison words, and Copy style / Paste style.
- Labels and words can show a parameter's value, such as {Select KPI}.
- An icon: a flamingo standing on the trend line.
- Setup help for authors when a tile is missing or Period has no Current rows. Viewers never see field names or setup messages.
