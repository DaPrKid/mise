// Snacks and drinks added to the Simple Recipes cookbook where the choice was thin.
// Each entry uses the same shape as the definitions in server/simpleCookbook.js.

const thinSnacksDrinks = [
  /* -------------------------------- Snacks -------------------------------- */
  {
    slug: 'simple-oven-tortilla-chips',
    title: 'Oven Tortilla Chips',
    type: 'Snacks',
    category: 'snack',
    description: 'Crisp seasoned tortilla chips baked in the oven. Ready in 15 minutes.',
    prepTime: 5,
    cookTime: 10,
    baseServings: 4,
    prices: [0.45, 0.12, 0.05, 0.04, 0],
    ingredients: [
      [4, '', 'flour tortillas'],
      [1, 'tbsp', 'olive oil'],
      [0.5, 'tsp', 'paprika'],
      [0.5, 'tsp', 'garlic powder'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Brush one side of each tortilla with a little olive oil.',
      'Cut the tortillas into small triangles and lay them in one layer on a baking tray.',
      'Sprinkle with paprika, garlic powder and salt.',
      'Bake for 8 to 10 minutes, until crisp and golden. Watch them near the end so they do not burn.',
      'Cool for 2 minutes, then serve with salsa or dip.'
    ],
    equipment: ['Baking tray', 'Knife', 'Pastry brush'],
    tags: ['vegetarian', 'quick', 'budget']
  },
  {
    slug: 'simple-peanut-butter-energy-bites',
    title: 'Peanut Butter Energy Bites',
    type: 'Snacks',
    category: 'snack',
    description: 'No-bake oat and peanut butter balls for a quick snack. Keep them in the fridge.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 4,
    prices: [0.6, 0.7, 0.35, 0.3, 0.15, 0.05],
    ingredients: [
      [1, 'cup', 'rolled oats'],
      [0.5, 'cup', 'peanut butter'],
      [2, 'tbsp', 'honey'],
      [2, 'tbsp', 'mini chocolate chips', 'optional'],
      [1, 'tsp', 'vanilla extract'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Put the oats, peanut butter, honey, vanilla and salt in a bowl.',
      'Stir until the mix holds together. Add the chocolate chips and stir again.',
      'Roll the mix into 12 small balls with clean hands.',
      'Put the balls on a plate and chill for 20 minutes, until firm. Store them in the fridge.'
    ],
    equipment: ['Mixing bowl', 'Spoon', 'Plate'],
    tags: ['vegetarian', 'budget', 'family']
  },

  /* -------------------------------- Drinks -------------------------------- */
  {
    slug: 'simple-iced-coffee',
    title: 'Simple Iced Coffee',
    type: 'Drinks',
    category: 'drink',
    description: 'Cold, smooth coffee made in a glass in 5 minutes.',
    prepTime: 5,
    cookTime: 0,
    baseServings: 2,
    prices: [0.5, 0.8, 0.1, 0.45, 0],
    ingredients: [
      [1, 'cup', 'strong coffee', 'cooled'],
      [1, 'cup', 'cold milk'],
      [1, 'tbsp', 'sugar', 'or to taste'],
      [1, 'cup', 'ice cubes'],
      [null, '', 'vanilla extract', 'a few drops, optional']
    ],
    steps: [
      'Brew the coffee and let it cool to room temperature.',
      'Put the ice cubes in two tall glasses.',
      'Stir the milk, sugar and vanilla into the cooled coffee until the sugar dissolves.',
      'Pour the coffee mix over the ice and serve at once.'
    ],
    equipment: ['Two tall glasses', 'Spoon'],
    tags: ['vegetarian', 'quick', 'no-cook', 'budget']
  },
  {
    slug: 'simple-hot-chocolate',
    title: 'Simple Hot Chocolate',
    type: 'Drinks',
    category: 'drink',
    description: 'Warm, rich hot chocolate from cocoa and milk in 10 minutes.',
    prepTime: 2,
    cookTime: 8,
    baseServings: 2,
    prices: [1.0, 0.3, 0.2, 0.05, 0],
    ingredients: [
      [2, 'cups', 'milk'],
      [2, 'tbsp', 'cocoa powder'],
      [3, 'tbsp', 'sugar'],
      [0.5, 'tsp', 'vanilla extract'],
      [null, '', 'salt', 'a pinch']
    ],
    steps: [
      'Put the milk in a small pot over medium-low heat until it is warm. Do not let it boil.',
      'Add the cocoa, sugar and salt. Whisk for 1 to 2 minutes, until the cocoa dissolves and the drink is smooth.',
      'Stir in the vanilla extract.',
      'Pour into two mugs and serve hot.'
    ],
    equipment: ['Small pot', 'Whisk', 'Two mugs'],
    tags: ['vegetarian', 'quick', 'family', 'budget']
  }
];

export default thinSnacksDrinks;
