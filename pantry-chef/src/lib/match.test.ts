import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS } from '../data/defaults';
import { RECIPES } from '../data/recipes';
import type { Goals, PantryItem } from '../types';
import { fitsDiet, itemMatches, mealTarget, normalize, nutritionFit, scoreRecipe } from './match';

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
    expect(fitsDiet(recipe('shrimp-fried-rice'), goals({ exclude: 'shrimp' }))).toBe(false);
    expect(fitsDiet(recipe('veggie-omelette'), goals({ dairyFree: true }))).toBe(false);
  });
});
