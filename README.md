# Spec Home Profitability Analyzer

A single-page profitability calculator for spec home development deals. Models the full deal — lot acquisition, construction financing, builder partnership, MLS sale — and returns investor returns with sensitivity analysis.

All math runs in the browser. No login, no database, no backend, no API calls.

## What it does

- Calculates total project cost, financing costs, and all-in cost
- Models construction loan with adjustable LTC, rate, points, and carry factor
- Computes investor/builder profit split with configurable terms
- Shows break-even sale price, gross margin, margin of safety
- Runs sensitivity analysis (sale price -10%, build cost +10%, timeline +3 months)
- Saves/loads named scenarios to browser localStorage

## Local development

```bash
npm install
npm run dev
```

Opens at `http://localhost:5173`.

## Build

```bash
npm run build
```

Static files output to `dist/`.

## Deploy to Netlify

1. Push this repo to GitHub
2. In Netlify, click "Add new site" > "Import an existing project"
3. Connect your GitHub repo
4. Build settings are auto-detected from `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Click Deploy

Or use the Netlify CLI:

```bash
npm install -g netlify-cli
netlify login
netlify init
netlify deploy --prod
```

## Validated math

The calculation chain has been verified against a worked example:
- 2,000 sf house, $150/sf build, $60k lot, $280/sf resale
- TPC: $467,100 | All-in: $483,850 | Profit: $36,950
- Investor ROI: 13.8% | Annualized: 15.1%
