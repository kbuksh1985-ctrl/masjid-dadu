# Masjid Dadu fundraising site

A static site on GitHub Pages: https://kbuksh1985-ctrl.github.io/masjid-dadu/

A family appeal to complete an unfinished masjid in Dadu, Sindh, Pakistan. It is not a registered charity. It accepts sadaqah / lillah only, not zakat.

## How it works

- `index.html` holds the page and the payment details. The payment details are written straight into the HTML, so they still show if the data files fail to load.
- `data/*.json` holds every figure. The page never contains a hardcoded total.
- `assets/js/calc.js` works out every total, both for the site and for the offline manager.
- `assets/js/i18n.js` holds the interface text in four languages: English (`en`, the default), Roman Urdu (`rur`), Urdu (`ur`, right to left) and Arabic (`ar`, right to left).
  - A visitor can pick a language with `?lang=en`. A language picked in the menu is remembered in the browser.
- `assets/js/app.js` renders the page using `textContent` only. Nothing from the data files is inserted as HTML.
- `tools/prefill.js` copies the English text into `index.html`. This makes the page readable without JavaScript and by search engines.
  - Run `node tools/prefill.js` after editing `i18n.js`.
  - Also raise the `?v=` number on the CSS and JS links in `index.html`, so visitors' browsers fetch the new files.

## Data files

| File | What it holds |
|---|---|
| `campaign.json` | Last updated date, current phase, suggested amounts (from PKR 5), contact details, work completed before the appeal |
| `phases.json` | The 8 construction phases. Each has a status, and a target that stays `null` until confirmed |
| `materials.json` | Items people can sponsor, with required quantity, unit cost (`null` until a real quotation) and a purchased/delivered log |
| `donations.json` | **Public** ledger of confirmed donations only. It holds no phone numbers, transaction IDs or account numbers |
| `expenses.json` | Money spent, with receipts, plus supplier quotations. Quotations never count as spending |
| `updates.json` | A dated timeline of real events |

A `null` in any of these files shows on the site as "awaiting confirmation". It is never shown as a made-up number.

## Rules for the money figures

- **Confirmed donations** = confirmed money donations only. Pending donations are never counted.
- **Spent** = records whose `kind` is `expense`. Quotations are never counted.
- **Unspent balance** = opening balance (if confirmed) + confirmed donations − spent.
- Gifts of materials (`in_kind`) count towards an item's quantity, never towards money, so nothing is counted twice.
- **Bags covered** = gifted bags + (money given for cement ÷ confirmed price per bag). The result can be a fraction of a bag.

## Updating

Use the offline Campaign Manager at `D:\Masjid-TikTok\campaign-manager\manager.html`. It is kept outside this repository on purpose, so private donor details never reach GitHub. See `OWNER-GUIDE.md`.

## Local preview

```
python -m http.server 8741
```

Then open http://localhost:8741.
