// Simple breakfasts and soups added to the Simple Recipes cookbook to give more choices in thin food types.
// Each entry uses the same shape as the definitions in server/simpleCookbook.js.

const breakfastAndSoups = [
  /* ------------------------------- Breakfast ------------------------------ */
  {
    slug: 'simple-overnight-oats',
    title: 'Overnight Oats with Berries',
    type: 'Breakfast',
    category: 'breakfast',
    description: 'Creamy oats soaked overnight with milk, yogurt and berries. No cooking needed.',
    prepTime: 5,
    cookTime: 0,
    baseServings: 2,
    prices: [0.3, 0.3, 0.45, 0.2, 1.2, 0.35, 0],
    ingredients: [
      [1, 'cup', 'rolled oats'],
      [1, 'cup', 'milk'],
      [0.5, 'cup', 'plain yogurt'],
      [1, 'tbsp', 'honey'],
      [1, 'cup', 'mixed berries'],
      [1, 'tbsp', 'chia seeds'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Put the oats, milk, yogurt, honey, chia seeds and salt in a jar or bowl. Stir until well mixed.',
      'Cover the jar and put it in the fridge for at least 4 hours, or leave it overnight.',
      'In the morning, stir the oats. Add a splash of milk if you like them softer.',
      'Top with the berries and serve cold.'
    ],
    equipment: ['Jar with lid', 'Spoon'],
    tags: ['vegetarian', 'quick', 'meal-prep', 'budget']
  },
  {
    slug: 'simple-breakfast-burrito',
    title: 'Simple Breakfast Burrito',
    type: 'Breakfast',
    category: 'breakfast',
    description: 'Soft scrambled eggs, cheese and salsa rolled in a warm tortilla. Ready in 15 minutes.',
    prepTime: 5,
    cookTime: 10,
    baseServings: 2,
    prices: [1.0, 0.15, 0.6, 0.6, 0.15, 0.4, 0, 0.02],
    ingredients: [
      [4, '', 'eggs'],
      [1, 'tbsp', 'butter'],
      [2, '', 'large flour tortillas'],
      [0.5, 'cup', 'cheddar cheese', 'grated'],
      [2, 'tbsp', 'salsa'],
      [2, '', 'green onions', 'sliced'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Crack the eggs into a bowl. Add the salt and pepper and whisk with a fork.',
      'Melt the butter in a frying pan over medium heat. Pour in the eggs and stir for 2 to 3 minutes, until just set. Stir in the green onions.',
      'Warm each tortilla in a dry pan for 20 seconds on each side.',
      'Fill each tortilla with the eggs, cheese and salsa. Fold the sides in and roll up. Serve warm.'
    ],
    equipment: ['Mixing bowl', 'Frying pan', 'Spatula'],
    tags: ['vegetarian', 'quick', 'family']
  },

  /* --------------------------------- Soups -------------------------------- */
  {
    slug: 'simple-tomato-basil-soup',
    title: 'Creamy Tomato Basil Soup',
    type: 'Soups',
    category: 'soup',
    description: 'A smooth tomato soup with sweet basil and a little cream. Good with bread.',
    prepTime: 10,
    cookTime: 25,
    baseServings: 4,
    prices: [0.15, 0.4, 0.1, 1.8, 0.4, 0.8, 0.8, 0.03, 0, 0.02],
    ingredients: [
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'minced'],
      [2, 'cans', 'chopped tomatoes', '400 g each'],
      [1, 'cup', 'vegetable stock'],
      [0.5, 'cup', 'heavy cream'],
      [0.5, 'cup', 'fresh basil leaves', 'torn'],
      [1, 'tsp', 'sugar'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion for 5 minutes, until soft.',
      'Add the garlic and cook for 1 minute, stirring.',
      'Add the tomatoes, stock, sugar, salt and pepper. Bring to a simmer and cook for 15 minutes.',
      'Stir in the cream and most of the basil. Cook for 2 minutes more.',
      'Blend the soup until smooth with a hand blender, or leave it chunky. Serve with the rest of the basil on top.'
    ],
    equipment: ['Large pot', 'Wooden spoon', 'Hand blender'],
    tags: ['vegetarian', 'comfort', 'family']
  },
  {
    slug: 'simple-lentil-soup',
    title: 'Hearty Lentil Soup',
    type: 'Soups',
    category: 'soup',
    description: 'A thick lentil soup with carrots, tomato and cumin. One pot and very filling.',
    prepTime: 10,
    cookTime: 30,
    baseServings: 4,
    prices: [0.15, 0.4, 0.5, 0.1, 2.0, 0.9, 2.4, 0.05, 0, 0.02],
    ingredients: [
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [2, '', 'carrots', 'diced'],
      [2, 'cloves', 'garlic', 'minced'],
      [1.5, 'cups', 'dried lentils', 'rinsed'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [6, 'cups', 'vegetable stock'],
      [1, 'tsp', 'ground cumin'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion and carrots for 6 to 8 minutes, until soft.',
      'Add the garlic and cumin. Cook for 1 minute, stirring.',
      'Add the lentils, tomatoes and stock. Stir and bring to a boil.',
      'Lower the heat and simmer for 25 to 30 minutes, partly covered, until the lentils are soft. Stir now and then.',
      'Season with salt and pepper. Add a little water if the soup is too thick, then serve hot.'
    ],
    equipment: ['Large pot', 'Wooden spoon'],
    tags: ['vegetarian', 'budget', 'one-pot', 'comfort', 'family']
  }
];

export default breakfastAndSoups;
