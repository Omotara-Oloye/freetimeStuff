import { ALLERGENS } from '../data/allergens';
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

// The ingredient option (canonical name or alternate) that an inventory item satisfies.
export function matchedOption(itemName: string, ingredient: Ingredient): string | undefined {
  const item = normalize(itemName);
  return [ingredient.name, ...ingredient.alts].find((n) => matchesName(item, normalize(n)));
}

// Words that, after an ingredient's name, mean a processed product rather than the food itself.
const PRODUCT_WORDS = new Set(
  ['paste', 'sauce', 'soup', 'juice', 'powder', 'chip', 'bar', 'puree', 'ketchup', 'seasoning', 'flavored', 'flavoured', 'concentrate',
    'extract', 'jam', 'spread', 'dip'].map(normalize),
);

// Prefers the food itself ("salmon fillets", not "tomato paste"), then the soonest to expire.
export function findMatch(ingredient: Ingredient, inventory: PantryItem[]): PantryItem | undefined {
  const options = [ingredient.name, ...ingredient.alts].map(normalize);
  const isProduct = (name: string) =>
    options.every((o) => {
      const at = ` ${name} `.indexOf(` ${o} `);
      if (at < 0) return true;
      return name.slice(at + o.length).split(' ').some((w) => PRODUCT_WORDS.has(w));
    });
  const rank = (i: PantryItem) => (isProduct(normalize(i.name)) ? 1e6 : 0) + (daysUntil(i.expires) ?? 1e5);
  return inventory
    .filter((item) => itemMatches(item.name, ingredient))
    .reduce<PantryItem | undefined>((best, i) => (!best || rank(i) < rank(best) ? i : best), undefined);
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
  return days !== undefined && days >= 0 && days <= 3;
}

export function isExpired(item: PantryItem, today = new Date()): boolean {
  const days = daysUntil(item.expires, today);
  return days !== undefined && days < 0;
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

// Names for the same food, so avoiding one also avoids the other.
const SYNONYMS = [
  ['shrimp', 'prawn'], ['cilantro', 'coriander'], ['mayo', 'mayonnaise'], ['chickpea', 'garbanzo'],
  ['zucchini', 'courgette'], ['eggplant', 'aubergine'], ['scallion', 'green onion', 'spring onion'],
].map((group) => group.map(normalize));

function withSynonyms(term: string): string[] {
  const t = normalize(term);
  return SYNONYMS.find((group) => group.includes(t)) ?? [t];
}

// Returns why a food is off-limits (allergy label or "avoid list"), if it is.
export function avoidReason(food: string, goals: Pick<Goals, 'allergies' | 'avoid'>): string | undefined {
  const f = normalize(food);
  for (const a of ALLERGENS) {
    if (!goals.allergies.includes(a.id)) continue;
    let rest = ` ${f} `;
    for (const safe of a.safe ?? []) rest = rest.split(` ${normalize(safe)} `).join('  ');
    if (a.keywords.some((k) => containsPhrase(rest.trim(), normalize(k)))) return a.label;
  }
  if (goals.avoid.flatMap(withSynonyms).some((term) => matchesName(f, term))) return 'avoid list';
  return undefined;
}

export interface Excluded {
  name: string;
  reason: string;
}

export interface AdaptedRecipe {
  ingredients: Ingredient[];
  blocked: Excluded[];
  skipped: Excluded[];
  swaps: { from: string; to: string; reason: string }[];
}

// Drops ingredient options that conflict with allergies/avoid list, keeping safe alternates.
export function adaptRecipe(recipe: Recipe, goals: Goals): AdaptedRecipe {
  const result: AdaptedRecipe = { ingredients: [], blocked: [], skipped: [], swaps: [] };
  for (const ing of recipe.ingredients) {
    const options = [ing.name, ...ing.alts];
    const allowed = options.filter((o) => !avoidReason(o, goals));
    if (allowed.length === options.length) {
      result.ingredients.push(ing);
      continue;
    }
    const reason = avoidReason(ing.name, goals) ?? avoidReason(options.find((o) => avoidReason(o, goals))!, goals)!;
    if (allowed.length === 0) {
      (ing.optional ? result.skipped : result.blocked).push({ name: ing.name, reason });
      continue;
    }
    result.ingredients.push({ name: allowed[0], alts: allowed.slice(1), optional: ing.optional });
    if (allowed[0] !== ing.name) result.swaps.push({ from: ing.name, to: allowed[0], reason });
  }
  return result;
}

export function fitsDiet(recipe: Recipe, goals: Goals): boolean {
  if (goals.diet !== 'any' && !recipe.diets.includes(goals.diet)) return false;
  return adaptRecipe(recipe, goals).blocked.length === 0;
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
  skipped: Excluded[];
  swaps: AdaptedRecipe['swaps'];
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
  const adapted = adaptRecipe(recipe, goals);
  const usable = inventory.filter((i) => !avoidReason(i.name, goals) && !isExpired(i, today));
  for (const ingredient of adapted.ingredients) {
    const item = findMatch(ingredient, usable);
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
  return { recipe, have, missing, optional, coverage, fit, score, useSoon, skipped: adapted.skipped, swaps: adapted.swaps };
}
