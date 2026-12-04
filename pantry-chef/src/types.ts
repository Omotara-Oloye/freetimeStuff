export type Location = 'fridge' | 'freezer' | 'pantry';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type Diet = 'vegetarian' | 'vegan' | 'pescatarian' | 'gluten-free' | 'dairy-free';
export type Focus = 'balanced' | 'high-protein' | 'low-carb' | 'low-calorie';

export interface PantryItem {
  id: string;
  name: string;
  location: Location;
  quantity?: string;
  expires?: string;
}

export interface Ingredient {
  name: string;
  alts: string[];
  optional: boolean;
}

export interface Nutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Recipe {
  id: string;
  name: string;
  emoji: string;
  meals: MealType[];
  minutes: number;
  diets: Diet[];
  ingredients: Ingredient[];
  nutrition: Nutrition;
  steps: string[];
}

export interface Goals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  mealsPerDay: number;
  diet: 'any' | 'vegetarian' | 'vegan' | 'pescatarian';
  glutenFree: boolean;
  dairyFree: boolean;
  focus: Focus;
  exclude: string;
  assumeStaples: boolean;
}

export interface PlannedMeal {
  id: string;
  recipeId: string;
  date: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
}
