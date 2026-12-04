# Pantry Chef

A web app that suggests recipes based on what's in your fridge, freezer and pantry, ranked by how well they fit your nutrition goals.

## Features

- **My Kitchen** – track items by location (fridge / freezer / pantry) with optional quantity and use-by date. Items expiring within 3 days are flagged and recipes that use them get a boost.
- **Nutrition Goals** – daily calories/protein/carbs/fat, meals per day, a focus (balanced, high protein, low carb, low calorie), diet (vegetarian, vegan, pescatarian, gluten-free, dairy-free) and ingredients to avoid.
- **What to Cook** – recipes scored by ingredients on hand (60%) and fit to your next-meal macro target (40%). Add meals to today's plan and the target for the remaining meals updates. Add missing ingredients to a shopping list.

All data is stored in your browser's `localStorage`; no account or API key needed. Recipes live in `src/data/recipes.ts`.

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # matching/scoring unit tests
npm run build
```
