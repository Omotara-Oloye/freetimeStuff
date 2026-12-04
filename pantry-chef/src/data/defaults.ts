import type { Goals, Location } from '../types';

export const DEFAULT_GOALS: Goals = {
  calories: 2000,
  protein: 130,
  carbs: 220,
  fat: 65,
  mealsPerDay: 3,
  diet: 'any',
  glutenFree: false,
  dairyFree: false,
  focus: 'balanced',
  exclude: '',
  assumeStaples: true,
};

export const GOAL_PRESETS: { label: string; description: string; goals: Partial<Goals> }[] = [
  { label: 'Lose weight', description: '1,600 kcal · high protein', goals: { calories: 1600, protein: 130, carbs: 140, fat: 55, focus: 'low-calorie' } },
  { label: 'Maintain', description: '2,000 kcal · balanced', goals: { calories: 2000, protein: 120, carbs: 230, fat: 70, focus: 'balanced' } },
  { label: 'Build muscle', description: '2,600 kcal · 180 g protein', goals: { calories: 2600, protein: 180, carbs: 290, fat: 80, focus: 'high-protein' } },
  { label: 'Low carb', description: '1,800 kcal · 80 g carbs', goals: { calories: 1800, protein: 130, carbs: 80, fat: 110, focus: 'low-carb' } },
];

const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export const SAMPLE_KITCHEN: { name: string; location: Location; quantity?: string; expires?: string }[] = [
  { name: 'Eggs', location: 'fridge', quantity: '10', expires: inDays(12) },
  { name: 'Chicken breast', location: 'fridge', quantity: '1 lb', expires: inDays(2) },
  { name: 'Greek yogurt', location: 'fridge', quantity: '32 oz', expires: inDays(8) },
  { name: 'Spinach', location: 'fridge', quantity: '1 bag', expires: inDays(1) },
  { name: 'Bell peppers', location: 'fridge', quantity: '2' },
  { name: 'Cheddar cheese', location: 'fridge' },
  { name: 'Milk', location: 'fridge', expires: inDays(5) },
  { name: 'Frozen salmon fillets', location: 'freezer', quantity: '4' },
  { name: 'Frozen broccoli', location: 'freezer' },
  { name: 'Frozen mixed berries', location: 'freezer' },
  { name: 'Frozen peas', location: 'freezer' },
  { name: 'Brown rice', location: 'pantry' },
  { name: 'Rolled oats', location: 'pantry' },
  { name: 'Canned chickpeas', location: 'pantry', quantity: '2 cans' },
  { name: 'Canned diced tomatoes', location: 'pantry' },
  { name: 'Onions', location: 'pantry', quantity: '3' },
  { name: 'Garlic', location: 'pantry' },
  { name: 'Soy sauce', location: 'pantry' },
  { name: 'Bananas', location: 'pantry', quantity: '4' },
  { name: 'Peanut butter', location: 'pantry' },
  { name: 'Sweet potatoes', location: 'pantry', quantity: '2' },
];
