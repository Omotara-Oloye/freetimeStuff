import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS } from '../data/defaults';
import { RECIPES } from '../data/recipes';
import type { Goals, PantryItem } from '../types';
import { avoidReason, findMatch, fitsDiet, itemMatches, matchedOption, mealTarget, normalize, nutritionFit, scoreRecipe } from './match';

const item = (name: string, extra: Partial<PantryItem> = {}): PantryItem => ({ id: name, name, location: 'pantry', ...extra });
const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;

describe('normalize', () => {
  it('lowercases, strips punctuation and singularizes', () => {
    expect(normalize('Eggs')).toBe('egg');
    expect(normalize('Cherry Tomatoes!')).toBe('cherry tomato');
    expect(normalize('Mixed Berries')).toBe('mixed berry');
    expect(normalize('Hummus')).toBe('hummus');
  });
});

describe('itemMatches', () => {
  const ing = (name: string, alts: string[] = []) => ({ name, alts, optional: false });
  it('matches more specific inventory names', () => {
    expect(itemMatches('Frozen salmon fillets', ing('salmon'))).toBe(true);
    expect(itemMatches('Brown rice', ing('rice'))).toBe(true);
    expect(itemMatches('Frozen blueberries', ing('berry', ['blueberry']))).toBe(true);
  });
  it('does not match partial words or unrelated items', () => {
    expect(itemMatches('Pineapple', ing('apple'))).toBe(false);
    expect(itemMatches('Chicken broth', ing('chicken breast'))).toBe(false);
  });
  it('does not treat compound foods as their base ingredient', () => {
    expect(itemMatches('Peanut butter', ing('oil', ['butter']))).toBe(false);
    expect(itemMatches('Coconut milk', ing('milk'))).toBe(false);
    expect(itemMatches('Coconut milk', ing('coconut milk'))).toBe(true);
    expect(itemMatches('Oat milk', ing('milk', ['oat milk']))).toBe(true);
    expect(itemMatches('Oat milk', ing('oat'))).toBe(false);
  });
});

describe('scoreRecipe', () => {
  const target = { calories: 600, protein: 40, carbs: 60, fat: 20 };
  it('reports full coverage when all required ingredients are present', () => {
    const inv = ['Eggs', 'Red bell pepper', 'Baby spinach', 'Onion'].map((n) => item(n));
    const s = scoreRecipe(recipe('veggie-omelette'), inv, DEFAULT_GOALS, target);
    expect(s.missing).toHaveLength(0);
    expect(s.coverage).toBe(1);
  });
  it('treats staples as missing when assumeStaples is off', () => {
    const inv = ['Eggs', 'Red bell pepper', 'Baby spinach', 'Onion'].map((n) => item(n));
    const s = scoreRecipe(recipe('veggie-omelette'), inv, { ...DEFAULT_GOALS, assumeStaples: false }, target);
    expect(s.missing.map((m) => m.ingredient.name).sort()).toEqual(['oil', 'salt']);
  });
  it('flags items that expire soon', () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 1);
    const inv = [item('Edamame', { expires: soon.toISOString().slice(0, 10) })];
    const s = scoreRecipe(recipe('edamame-snack'), inv, DEFAULT_GOALS, target);
    expect(s.useSoon).toHaveLength(1);
  });
  it('ignores expired items', () => {
    const past = new Date();
    past.setDate(past.getDate() - 2);
    const inv = [item('Edamame', { expires: past.toISOString().slice(0, 10) })];
    const s = scoreRecipe(recipe('edamame-snack'), inv, DEFAULT_GOALS, target);
    expect(s.useSoon).toHaveLength(0);
    expect(s.missing.map((m) => m.ingredient.name)).toContain('edamame');
  });
});

describe('nutrition', () => {
  it('splits remaining daily goals across remaining meals', () => {
    const t = mealTarget({ ...DEFAULT_GOALS, calories: 2000, protein: 120, carbs: 210, fat: 60, mealsPerDay: 3 }, [
      { calories: 500, protein: 30, carbs: 60, fat: 15 },
    ]);
    expect(t).toEqual({ calories: 750, protein: 45, carbs: 75, fat: 23 });
  });
  it('prefers high-protein meals with the high-protein focus', () => {
    const target = { calories: 500, protein: 30, carbs: 50, fat: 15 };
    const lean = { calories: 500, protein: 50, carbs: 30, fat: 15 };
    expect(nutritionFit(lean, target, 'high-protein')).toBeGreaterThan(nutritionFit(lean, target, 'balanced'));
  });
});

describe('fitsDiet', () => {
  const goals = (g: Partial<Goals>) => ({ ...DEFAULT_GOALS, ...g });
  it('filters by diet and exclusions', () => {
    expect(fitsDiet(recipe('chickpea-curry'), goals({ diet: 'vegan' }))).toBe(true);
    expect(fitsDiet(recipe('beef-broccoli'), goals({ diet: 'vegetarian' }))).toBe(false);
    expect(fitsDiet(recipe('shrimp-fried-rice'), goals({ avoid: ['shrimp'] }))).toBe(false);
    expect(fitsDiet(recipe('shrimp-fried-rice'), goals({ allergies: ['shellfish'] }))).toBe(false);
    expect(fitsDiet(recipe('veggie-omelette'), goals({ allergies: ['egg'] }))).toBe(false);
  });
});

describe('allergies and avoid list', () => {
  const goals = (g: Partial<Goals>) => ({ ...DEFAULT_GOALS, ...g });
  const target = { calories: 500, protein: 30, carbs: 50, fat: 15 };
  it('detects allergens without flagging look-alike foods', () => {
    const dairy = goals({ allergies: ['dairy'] });
    expect(avoidReason('Cheddar cheese', dairy)).toBe('Dairy');
    expect(avoidReason('Butter', dairy)).toBe('Dairy');
    expect(avoidReason('Peanut butter', dairy)).toBeUndefined();
    expect(avoidReason('Coconut milk', dairy)).toBeUndefined();
    const gluten = goals({ allergies: ['gluten'] });
    expect(avoidReason('Soy sauce', gluten)).toBe('Gluten / wheat');
    expect(avoidReason('Tamari', gluten)).toBeUndefined();
    expect(avoidReason('Farro', gluten)).toBe('Gluten / wheat');
    expect(avoidReason('Pasta sauce', gluten)).toBeUndefined();
    const nuts = goals({ allergies: ['tree-nut'] });
    expect(avoidReason('Almond butter', nuts)).toBe('Tree nuts');
    expect(avoidReason('Butternut squash', nuts)).toBeUndefined();
    expect(avoidReason('Coconut milk', nuts)).toBeUndefined();
    expect(avoidReason('Prawns', goals({ avoid: ['shrimp'] }))).toBe('avoid list');
    expect(avoidReason('Baby bella mushrooms', goals({ avoid: ['mushroom'] }))).toBe('avoid list');
  });
  it('skips optional allergens and keeps the recipe', () => {
    const g = goals({ allergies: ['dairy'] });
    expect(fitsDiet(recipe('veggie-omelette'), g)).toBe(true);
    const s = scoreRecipe(recipe('veggie-omelette'), [item('Cheddar cheese')], g, target);
    expect(s.skipped).toEqual([{ name: 'cheese', reason: 'Dairy' }]);
    expect(s.optional.map((o) => o.ingredient.name)).not.toContain('cheese');
  });
  it('swaps to a safe alternate and ignores unsafe inventory', () => {
    const g = goals({ allergies: ['gluten'] });
    expect(fitsDiet(recipe('chicken-stir-fry'), g)).toBe(true);
    expect(fitsDiet(recipe('chicken-stir-fry'), goals({ allergies: ['soy'] }))).toBe(false);
    const s = scoreRecipe(recipe('chicken-stir-fry'), [item('Soy sauce')], g, target);
    expect(s.swaps).toContainEqual({ from: 'soy sauce', to: 'tamari', reason: 'Gluten / wheat' });
    expect(s.missing.map((m) => m.ingredient.name)).toContain('tamari');

    const oats = scoreRecipe(recipe('overnight-oats'), [item('Milk')], goals({ allergies: ['dairy'] }), target);
    expect(oats.missing.map((m) => m.ingredient.name)).toContain('almond milk');

    const roast = scoreRecipe(recipe('sheet-pan-salmon'), [item('Sweet potatoes')], goals({ avoid: ['sweet potato'] }), target);
    expect(roast.missing.map((m) => m.ingredient.name)).toContain('potato');
  });

  it('reports which alternate an item matched', () => {
    const milk = { name: 'almond milk', alts: ['oat milk'], optional: false };
    expect(matchedOption('Oat Milk (Unsweetened)', milk)).toBe('oat milk');
    expect(matchedOption('Tamari roasted almonds', { name: 'tamari', alts: [], optional: false })).toBe('tamari');
  });

  it('uses the soonest-expiring lot when several match', () => {
    const inDays = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const lots = [item('Edamame later', { expires: inDays(4) }), item('Edamame soon', { expires: inDays(3) })];
    expect(findMatch({ name: 'edamame', alts: [], optional: false }, lots)?.name).toBe('Edamame soon');
  });

  it('prefers the food itself over a product that contains it', () => {
    const tomato = { name: 'tomato', alts: [], optional: false };
    const paste = item('Tomato paste', { expires: '2000-01-01' });
    expect(findMatch(tomato, [item('Tomato concentrate', { expires: '2000-01-01' }), item('Cherry tomatoes')])?.name).toBe('Cherry tomatoes');
    const fresh = item('Cherry tomatoes');
    expect(findMatch(tomato, [paste, fresh])?.name).toBe('Cherry tomatoes');
    expect(findMatch(tomato, [paste])?.name).toBe('Tomato paste');
  });

  it('prefers the expiring lot even when its name has extra words', () => {
    const salmon = { name: 'salmon', alts: [], optional: false };
    const soon = new Date();
    soon.setDate(soon.getDate() + 1);
    const iso = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, '0')}-${String(soon.getDate()).padStart(2, '0')}`;
    expect(findMatch(salmon, [item('Frozen salmon'), item('Salmon fillets', { expires: iso })])?.name).toBe('Salmon fillets');
  });
});
