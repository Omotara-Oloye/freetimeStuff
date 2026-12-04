import { STAPLES } from '../data/recipes';
import type { Focus, Goals, Ingredient, MealType, Nutrition, PantryItem, Recipe } from '../types';

function singularize(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.endsWith('oes')) return word.slice(0, -2);
  if (word.endsWith('ss') || word.endsWith('us')) return word;
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

export function normalize(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(singularize)
    .join(' ');
}

function containsPhrase(haystack: string, needle: string): boolean {
  return needle.length > 0 && ` ${haystack} `.includes(` ${needle} `);
}

// Compound foods that contain another ingredient's name but are not that ingredient
// (e.g. peanut butter is not butter, coconut milk is not milk).
const COMPOUNDS = [
  'peanut butter', 'almond butter', 'nut butter', 'apple butter', 'coconut milk', 'almond milk', 'oat milk',
  'soy milk', 'rice milk', 'cottage cheese', 'cream cheese', 'chicken broth', 'chicken stock', 'beef broth',
  'beef stock', 'cauliflower rice', 'rice vinegar', 'rice noodle', 'egg noodle', 'coconut oil', 'sesame oil',
  'chili oil', 'garlic powder', 'onion powder', 'protein powder', 'baking powder', 'peanut oil',
].map(normalize);

function matchesName(item: string, needle: string): boolean {
  if (!containsPhrase(item, needle)) return false;
  return !COMPOUNDS.some((c) => c !== needle && containsPhrase(c, needle) && containsPhrase(item, c));
}

export function itemMatches(itemName: string, ingredient: Ingredient): boolean {
  const item = normalize(itemName);
  return [ingredient.name, ...ingredient.alts].some((n) => matchesName(item, normalize(n)));
}

export function findMatch(ingredient: Ingredient, inventory: PantryItem[]): PantryItem | undefined {
  return inventory.find((item) => itemMatches(item.name, ingredient));
}

export function isStaple(ingredient: Ingredient): boolean {
  return [ingredient.name, ...ingredient.alts].some((n) => STAPLES.includes(normalize(n)));
}

export function daysUntil(date: string | undefined, today = new Date()): number | undefined {
  if (!date) return undefined;
  const d = new Date(date + 'T00:00:00');
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d.getTime() - t.getTime()) / 86_400_000);
}

export function isUseSoon(item: PantryItem, today = new Date()): boolean {
  const days = daysUntil(item.expires, today);
  return days !== undefined && days <= 3;
}

export function mealTarget(goals: Goals, planned: Nutrition[], mealType?: MealType): Nutrition {
  const eaten = sumNutrition(planned);
  const mealsLeft = Math.max(1, goals.mealsPerDay - planned.length);
  const factor = mealType === 'snack' ? 0.4 : 1;
  const per = (goal: number, used: number) => Math.round((Math.max(0, goal - used) / mealsLeft) * factor);
  return {
    calories: per(goals.calories, eaten.calories),
    protein: per(goals.protein, eaten.protein),
    carbs: per(goals.carbs, eaten.carbs),
    fat: per(goals.fat, eaten.fat),
  };
}

export function sumNutrition(list: Nutrition[]): Nutrition {
  return list.reduce(
    (acc, n) => ({
      calories: acc.calories + n.calories,
      protein: acc.protein + n.protein,
      carbs: acc.carbs + n.carbs,
      fat: acc.fat + n.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

type Tolerance = 'exact' | 'under-ok' | 'over-ok';

function macroFit(actual: number, target: number, tolerance: Tolerance): number {
  if (target <= 0) return actual <= 0 ? 1 : 0.5;
  const diff = actual - target;
  if (tolerance === 'under-ok' && diff < 0) return 1;
  if (tolerance === 'over-ok' && diff > 0) return 1;
  return Math.max(0, 1 - Math.abs(diff) / target);
}

const FOCUS_RULES: Record<Focus, { weights: Nutrition; tolerance: Record<keyof Nutrition, Tolerance> }> = {
  balanced: {
    weights: { calories: 0.4, protein: 0.3, carbs: 0.15, fat: 0.15 },
    tolerance: { calories: 'exact', protein: 'exact', carbs: 'exact', fat: 'exact' },
  },
  'high-protein': {
    weights: { calories: 0.3, protein: 0.45, carbs: 0.1, fat: 0.15 },
    tolerance: { calories: 'exact', protein: 'over-ok', carbs: 'under-ok', fat: 'exact' },
  },
  'low-carb': {
    weights: { calories: 0.3, protein: 0.25, carbs: 0.3, fat: 0.15 },
    tolerance: { calories: 'exact', protein: 'over-ok', carbs: 'under-ok', fat: 'exact' },
  },
  'low-calorie': {
    weights: { calories: 0.5, protein: 0.3, carbs: 0.1, fat: 0.1 },
    tolerance: { calories: 'under-ok', protein: 'over-ok', carbs: 'under-ok', fat: 'under-ok' },
  },
};

export function nutritionFit(n: Nutrition, target: Nutrition, focus: Focus): number {
  const { weights, tolerance } = FOCUS_RULES[focus];
  let score = 0;
  for (const key of ['calories', 'protein', 'carbs', 'fat'] as const) {
    let fit = macroFit(n[key], target[key], tolerance[key]);
    // Don't reward meals that are far too small just because "under" is allowed.
    if (key === 'calories' && target.calories > 0 && n.calories < target.calories * 0.5) {
      fit *= n.calories / (target.calories * 0.5);
    }
    score += weights[key] * fit;
  }
  return score;
}

export function fitsDiet(recipe: Recipe, goals: Goals): boolean {
  if (goals.diet !== 'any' && !recipe.diets.includes(goals.diet)) return false;
  if (goals.glutenFree && !recipe.diets.includes('gluten-free')) return false;
  if (goals.dairyFree && !recipe.diets.includes('dairy-free')) return false;
  const excluded = goals.exclude
    .split(',')
    .map((s) => normalize(s))
    .filter(Boolean);
  if (excluded.length === 0) return true;
  return !recipe.ingredients.some(
    (ing) =>
      !ing.optional &&
      excluded.some((ex) => containsPhrase(normalize(ing.name), ex) || containsPhrase(ex, normalize(ing.name))),
  );
}

export interface IngredientStatus {
  ingredient: Ingredient;
  item?: PantryItem;
  staple: boolean;
}

export interface Suggestion {
  recipe: Recipe;
  have: IngredientStatus[];
  missing: IngredientStatus[];
  optional: IngredientStatus[];
  coverage: number;
  fit: number;
  score: number;
  useSoon: PantryItem[];
}

export function scoreRecipe(
  recipe: Recipe,
  inventory: PantryItem[],
  goals: Goals,
  target: Nutrition,
  today = new Date(),
): Suggestion {
  const have: IngredientStatus[] = [];
  const missing: IngredientStatus[] = [];
  const optional: IngredientStatus[] = [];
  for (const ingredient of recipe.ingredients) {
    const item = findMatch(ingredient, inventory);
    const staple = !item && goals.assumeStaples && isStaple(ingredient);
    const status = { ingredient, item, staple };
    if (ingredient.optional) optional.push(status);
    else if (item || staple) have.push(status);
    else missing.push(status);
  }
  const required = have.length + missing.length;
  const coverage = required === 0 ? 1 : have.length / required;
  const fit = nutritionFit(recipe.nutrition, target, goals.focus);
  const useSoon = [...have, ...optional]
    .map((s) => s.item)
    .filter((i): i is PantryItem => !!i && isUseSoon(i, today));
  const score = 0.6 * coverage + 0.4 * fit + (useSoon.length > 0 ? 0.05 : 0);
  return { recipe, have, missing, optional, coverage, fit, score, useSoon };
}
