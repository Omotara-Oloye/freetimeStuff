import type { Allergen } from '../types';

export interface AllergenInfo {
  id: Allergen;
  label: string;
  // Ingredient words/phrases that contain the allergen.
  keywords: string[];
  // Foods that contain a keyword but are free of the allergen (e.g. coconut milk for dairy).
  safe?: string[];
}

export const ALLERGENS: AllergenInfo[] = [
  {
    id: 'dairy',
    label: 'Dairy',
    keywords: ['milk', 'cheese', 'yogurt', 'butter', 'cream', 'mozzarella', 'parmesan', 'feta', 'cheddar', 'ricotta', 'ghee', 'whey', 'kefir'],
    safe: ['coconut milk', 'almond milk', 'oat milk', 'soy milk', 'rice milk', 'cashew milk', 'peanut butter', 'almond butter', 'nut butter', 'apple butter', 'cocoa butter', 'coconut cream', 'coconut yogurt', 'cream of tartar'],
  },
  { id: 'egg', label: 'Egg', keywords: ['egg', 'mayonnaise', 'mayo', 'meringue'], safe: ['eggplant', 'vegan mayo'] },
  { id: 'peanut', label: 'Peanut', keywords: ['peanut'] },
  {
    id: 'tree-nut',
    label: 'Tree nuts',
    keywords: ['nut', 'almond', 'walnut', 'cashew', 'pecan', 'pistachio', 'hazelnut', 'macadamia', 'brazil nut', 'pine nut'],
    safe: ['coconut', 'nutmeg', 'butternut', 'butternut squash', 'water chestnut', 'peanut', 'peanut butter'],
  },
  { id: 'soy', label: 'Soy', keywords: ['soy', 'tofu', 'edamame', 'tamari', 'tempeh', 'miso'] },
  {
    id: 'gluten',
    label: 'Gluten / wheat',
    keywords: ['wheat', 'flour', 'bread', 'pasta', 'spaghetti', 'penne', 'noodle', 'tortilla', 'flatbread', 'pita', 'naan', 'bagel', 'sourdough', 'pizza dough', 'granola', 'couscous', 'barley', 'farro', 'spelt', 'rye', 'bulgur', 'semolina', 'seitan', 'soy sauce', 'breadcrumb', 'cracker'],
    safe: ['pasta sauce', 'rice noodle', 'corn tortilla', 'almond flour', 'coconut flour', 'gluten free', 'chickpea pasta'],
  },
  { id: 'fish', label: 'Fish', keywords: ['fish', 'salmon', 'tuna', 'cod', 'tilapia', 'haddock', 'trout', 'sardine', 'anchovy', 'mackerel'] },
  { id: 'shellfish', label: 'Shellfish', keywords: ['shrimp', 'prawn', 'crab', 'lobster', 'scallop', 'clam', 'mussel', 'oyster'] },
  { id: 'sesame', label: 'Sesame', keywords: ['sesame', 'tahini', 'hummus'] },
];
