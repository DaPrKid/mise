// More simple recipes for the thin food types in the Simple Recipes cookbook: lunches and sides.
// Each entry uses the same shape as the definitions in server/simpleCookbook.js.

const thinLunchSides = [
  /* --------------------------------- Lunch -------------------------------- */
  {
    slug: 'simple-quesadilla',
    title: 'Bean and Cheese Quesadilla',
    type: 'Lunch',
    category: 'lunch',
    description: 'A crisp tortilla folded over melted cheese and black beans. Ready in 15 minutes.',
    prepTime: 5,
    cookTime: 10,
    baseServings: 2,
    prices: [0.8, 1.0, 0.5, 0.15, 0.05, 0.3, 0, 0.02],
    ingredients: [
      [4, 'small', 'flour tortillas'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [0.5, 'can', 'black beans', 'drained and mashed'],
      [0.25, 'cup', 'salsa', 'plus extra to serve'],
      [1, 'tbsp', 'butter', 'softened'],
      [2, '', 'green onions', 'sliced'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Mash the beans with the salsa, green onions, salt and pepper in a small bowl.',
      'Spread the bean mix over one half of each tortilla. Top with the cheese, then fold the tortilla over.',
      'Butter the outside of each folded tortilla. Put them in a frying pan over medium heat.',
      'Cook for 3 to 4 minutes, until golden underneath. Flip and cook for 3 minutes more, until the cheese melts.',
      'Cut each quesadilla into wedges and serve hot with extra salsa.'
    ],
    equipment: ['Frying pan', 'Spatula', 'Small bowl'],
    tags: ['vegetarian', 'quick', 'budget']
  },
  {
    slug: 'simple-tuna-white-bean-salad',
    title: 'Tuna and White Bean Salad',
    type: 'Lunch',
    category: 'lunch',
    description: 'A no-cook lunch with tuna, white beans, tomato and a lemon dressing.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 2,
    prices: [1.5, 0.9, 0.6, 0.3, 0.25, 0.15, 0.5, 0, 0.02],
    ingredients: [
      [1, 'can', 'tuna', 'drained and flaked'],
      [1, 'can', 'white beans', 'drained and rinsed'],
      [1, '', 'tomato', 'diced'],
      [0.25, '', 'red onion', 'finely sliced'],
      [2, 'tbsp', 'olive oil'],
      [1, 'tbsp', 'lemon juice'],
      [2, 'tbsp', 'parsley', 'chopped'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Put the tuna, beans, tomato and red onion in a bowl.',
      'Whisk the olive oil, lemon juice, salt and pepper in a small cup.',
      'Pour the dressing over the salad and mix gently with a spoon.',
      'Fold in the parsley. Serve at once, or keep it in the fridge for up to 2 days.'
    ],
    equipment: ['Mixing bowl', 'Small cup', 'Spoon'],
    tags: ['quick', 'budget', 'meal-prep', 'no cook']
  },

  /* --------------------------------- Sides -------------------------------- */
  {
    slug: 'simple-garlic-butter-broccoli',
    title: 'Garlic Butter Broccoli',
    type: 'Sides',
    category: 'side',
    description: 'Bright green broccoli cooked with garlic butter and a squeeze of lemon.',
    prepTime: 5,
    cookTime: 10,
    baseServings: 4,
    prices: [1.8, 0.3, 0.15, 0.1, 0.15, 0, 0.02],
    ingredients: [
      [1, 'large', 'head broccoli', 'cut into small florets'],
      [2, 'tbsp', 'butter'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tbsp', 'lemon juice'],
      [2, 'tbsp', 'parmesan cheese', 'grated'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Put the broccoli in a pan with an inch of boiling water. Cover and cook for 4 to 5 minutes, until bright green and just tender. Drain well.',
      'Melt the butter in a large frying pan over medium heat. Add the garlic and cook for 1 minute.',
      'Add the broccoli and toss for 2 minutes, until coated in the garlic butter.',
      'Add the lemon juice, salt and pepper. Sprinkle with parmesan and serve hot.'
    ],
    equipment: ['Pan with lid', 'Frying pan', 'Colander'],
    tags: ['vegetarian', 'quick', 'budget']
  },
  {
    slug: 'simple-sesame-green-beans',
    title: 'Sesame Green Beans',
    type: 'Sides',
    category: 'side',
    description: 'Green beans tossed in a pan with soy sauce, garlic and toasted sesame seeds.',
    prepTime: 5,
    cookTime: 10,
    baseServings: 4,
    prices: [1.8, 0.15, 0.1, 0.15, 0.1, 0.3, 0.04, 0, 0.02],
    ingredients: [
      [400, 'g', 'green beans', 'ends trimmed'],
      [1, 'tbsp', 'sesame oil'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tbsp', 'soy sauce'],
      [1, 'tsp', 'sesame seeds'],
      [1, 'tsp', 'honey'],
      [0.25, 'tsp', 'chili flakes'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the sesame oil in a large frying pan over medium-high heat.',
      'Add the green beans and cook for 6 to 7 minutes, stirring now and then, until they are bright green and slightly blistered.',
      'Add the garlic and chili flakes and stir for 1 minute.',
      'Add the soy sauce and honey. Toss for 1 minute, until the beans are glossy.',
      'Sprinkle with sesame seeds, add salt and pepper to taste, and serve.'
    ],
    equipment: ['Large frying pan', 'Spoon'],
    tags: ['vegetarian', 'quick', 'one-pan']
  }
];

export default thinLunchSides;
