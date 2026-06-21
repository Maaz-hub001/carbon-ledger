# Methodology & limitations

This document explains where the emission-factor numbers in `js/emissionFactors.js` come from and what they are *not*.

## What the factors are

The values are **illustrative kg CO₂e estimates per unit of activity** (per km, per meal, per use, per item), set to be directionally realistic for an Indian context — e.g. a solo petrol car commute is weighted several times higher per km than a metro ride, a red-meat meal is weighted several times higher than a home-cooked vegetarian meal, and so on. They were chosen by reasoning from publicly known orders-of-magnitude for transport and food carbon intensity, not pulled from a single cited dataset.

## What the factors are not

- **Not a verified emissions audit.** They have not been benchmarked against a specific government or IPCC dataset, and should not be used for compliance, reporting, or offset-purchase decisions.
- **Not regionally precise.** India's electricity grid mix, vehicle fuel-efficiency standards, and food-supply-chain emissions vary by state and over time; a single static factor cannot capture that.
- **Not personalized to vehicle/appliance specifics.** "Car (petrol, alone)" uses one assumed average fuel efficiency; an individual's actual car will differ.

## Why we shipped it anyway

For a hackathon prototype, the goal is to demonstrate the **product mechanism** — fast logging, a visible running total, and AI-personalized insight generation from real behavioral data — not to ship a certified carbon calculator. The relative ordering of activities (driving alone > carpooling > bus > metro > walking; red meat > poultry > eggs > vegetarian) is the part that matters for the insight engine to produce sensible recommendations, and that ordering is defensible even where the absolute numbers are approximate.

## Path to production accuracy

A production version should replace `FACTORS` with values sourced from:
- India's Ministry of Environment, Forest and Climate Change (MoEFCC) / Bureau of Energy Efficiency (BEE) grid emission factor publications, for electricity.
- A recognized lifecycle-assessment (LCA) database (e.g. ecoinvent) for food and goods, ideally with India-specific or South-Asia-regional entries where available.
- Vehicle-specific fuel economy rather than category averages, where the data is available to the user.

The `calculateEmission` function in `js/emissionFactors.js` is intentionally decoupled from where the factors come from — swapping in a more rigorous factor table requires no changes to the calculation, storage, or AI-prompting logic.
