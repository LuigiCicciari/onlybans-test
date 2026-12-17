# Privacy

OnlyBANS runs entirely in the viewer's web browser, inside Tableau.

## Your data

- The extension reads the summary data of the worksheet it's on, through Tableau's Extensions API, and draws the card from it in the browser.
- That data is never sent anywhere. The extension makes no network calls of its own: everything it needs loads from the same place as the extension itself.
- There are no analytics, no tracking and no cookies.

## What is stored, and where

- **Card settings** an author chooses in Format are saved in the Tableau workbook, like any other extension settings.
- Nothing is saved in the viewer's browser.

## Hosting

The hosted copy is served by GitHub Pages at `luigicicciari.github.io/OnlyBANS/`. Like any web host, GitHub receives the viewer's IP address and browser details when the extension's files are loaded, and handles them under the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). No worksheet data is part of those requests.

Organizations that prefer not to load anything from GitHub can host their own copy (see "Hosting your own copy" in the [README](README.md)).

## Contact

Questions: tableau@cicciari.com
