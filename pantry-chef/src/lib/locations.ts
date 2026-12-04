import type { Location } from '../types';

const FREEZER = ['frozen', 'ice cream', 'edamame'];
const FRIDGE = [
  'milk', 'yogurt', 'cheese', 'egg', 'butter', 'cream', 'tofu', 'hummus', 'chicken', 'beef', 'turkey', 'pork',
  'steak', 'salmon', 'cod', 'shrimp', 'fish', 'tilapia', 'bacon', 'ham', 'lettuce', 'spinach', 'kale', 'arugula',
  'cucumber', 'bell pepper', 'zucchini', 'broccoli', 'carrot', 'celery', 'berry', 'strawberr', 'blueberr',
  'mozzarella', 'feta', 'parmesan', 'salsa', 'green onion', 'scallion', 'asparagus', 'green bean', 'cauliflower',
  'lemon', 'lime', 'mayo', 'mustard',
];

export function guessLocation(name: string): Location {
  const n = name.toLowerCase();
  if (FREEZER.some((k) => n.includes(k))) return 'freezer';
  if (n.startsWith('canned') || n.includes('powder') || n.includes('dried')) return 'pantry';
  if (FRIDGE.some((k) => n.includes(k))) return 'fridge';
  return 'pantry';
}
