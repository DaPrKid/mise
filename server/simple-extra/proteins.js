// Extra Simple Recipes for the Chicken, Seafood and BBQ food types.
// Same definition shape as the entries in server/simpleCookbook.js.
const proteins = [
  {
    slug: 'garlic-butter-chicken-bites',
    title: 'Garlic Butter Chicken Bites',
    type: 'Chicken',
    category: 'dinner',
    description: 'Juicy chicken bites cooked in garlic butter in one pan. Ready in 20 minutes.',
    prepTime: 10,
    cookTime: 10,
    baseServings: 4,
    prices: [4.5, 0.15, 0.3, 0.15, 0.05, 0.15, 0, 0.02, 0.15],
    ingredients: [
      [500, 'g', 'chicken breast', 'cut into bite-size pieces'],
      [1, 'tbsp', 'olive oil'],
      [2, 'tbsp', 'butter'],
      [3, 'cloves', 'garlic', 'crushed'],
      [1, 'tsp', 'dried oregano'],
      [1, 'tbsp', 'lemon juice'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [2, 'tbsp', 'fresh parsley', 'chopped, to serve']
    ],
    steps: [
      'Pat the chicken dry with paper towel. Sprinkle with oregano, salt and pepper.',
      'Heat the oil in a large frying pan over medium-high heat. Add the chicken in one layer and cook for 5 to 6 minutes, turning, until golden and cooked through.',
      'Lower the heat. Add the butter and garlic and cook for 1 minute, until the garlic smells good.',
      'Add the lemon juice and stir for 30 seconds. Scatter with parsley and serve.'
    ],
    equipment: ['Frying pan', 'Knife', 'Cutting board'],
    tags: ['quick', 'one-pan']
  },
  {
    slug: 'simple-chicken-noodle-soup',
    title: 'Simple Chicken Noodle Soup',
    type: 'Chicken',
    category: 'lunch',
    description: 'A comforting chicken soup with noodles and carrots. Ready in 35 minutes.',
    prepTime: 10,
    cookTime: 25,
    baseServings: 4,
    prices: [0.15, 0.4, 0.4, 0.4, 0.1, 2.7, 1.8, 1.0, 0.05, 0, 0.02, 0.15],
    ingredients: [
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [2, '', 'carrots', 'sliced'],
      [2, '', 'celery sticks', 'sliced'],
      [2, 'cloves', 'garlic', 'crushed'],
      [300, 'g', 'chicken breast', 'cut into small pieces'],
      [6, 'cups', 'chicken stock'],
      [150, 'g', 'egg noodles'],
      [1, 'tsp', 'dried thyme'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste'],
      [2, 'tbsp', 'fresh parsley', 'chopped']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion, carrots and celery for 5 minutes, until soft.',
      'Add the garlic and cook for 1 minute more.',
      'Add the chicken, stock and thyme. Bring to a boil, lower the heat and simmer for 15 minutes, until the chicken is cooked.',
      'Add the noodles and cook for 5 minutes more, until soft.',
      'Add salt, pepper and parsley to taste. Serve hot.'
    ],
    equipment: ['Large pot', 'Knife', 'Spoon'],
    tags: ['comfort', 'budget']
  },
  {
    slug: 'oven-baked-chicken-tenders',
    title: 'Oven-Baked Chicken Tenders',
    type: 'Chicken',
    category: 'dinner',
    description: 'Crisp breaded chicken strips baked in the oven. Ready in 30 minutes.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 4,
    prices: [4.5, 0.08, 0.5, 0.5, 0.05, 0.05, 0, 0.02, 0.3],
    ingredients: [
      [500, 'g', 'chicken breast', 'cut into strips'],
      [0.5, 'cup', 'plain flour'],
      [2, '', 'eggs', 'beaten'],
      [1, 'cup', 'breadcrumbs'],
      [1, 'tsp', 'paprika'],
      [1, 'tsp', 'garlic powder'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [2, 'tbsp', 'olive oil', 'for drizzling']
    ],
    steps: [
      'Heat the oven to 220°C. Line a baking tray with baking paper and brush it with half the oil.',
      'Put the flour in one bowl, the eggs in a second bowl, and mix the breadcrumbs, paprika, garlic powder, salt and pepper in a third bowl.',
      'Dip each chicken strip in the flour, then the egg, then the breadcrumbs. Press gently so the crumbs stick. Put the strips on the tray.',
      'Drizzle with the rest of the oil. Bake for 15 to 20 minutes, turning halfway, until golden and cooked through.'
    ],
    equipment: ['Baking tray', 'Baking paper', '3 bowls'],
    tags: ['family', 'oven']
  },
  {
    slug: 'tuna-pasta-bake',
    title: 'Tuna Pasta Bake',
    type: 'Seafood',
    category: 'dinner',
    description: 'Creamy tuna and pasta baked with a cheese top. Ready in 40 minutes.',
    prepTime: 10,
    cookTime: 30,
    baseServings: 4,
    prices: [0.6, 2.4, 0.9, 1.2, 0.3, 0.05, 0.8, 0.1, 0, 0.02],
    ingredients: [
      [300, 'g', 'dried pasta', 'such as penne'],
      [2, 'cans', 'tuna in water', '160 g each, drained'],
      [1, 'can', 'sweetcorn', '340 g, drained'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [2, 'tbsp', 'butter'],
      [2, 'tbsp', 'plain flour'],
      [2, 'cups', 'milk'],
      [1, 'tsp', 'Dijon mustard'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Cook the pasta in salted water for 2 minutes less than the pack says, then drain.',
      'Melt the butter in a pot over medium heat. Add the flour and cook for 1 minute, stirring.',
      'Slowly add the milk, stirring, until the sauce is smooth. Cook for 2 to 3 minutes, until thick. Stir in the mustard, salt, pepper and half the cheese.',
      'Mix the pasta, tuna and sweetcorn into the sauce. Put the mix in an oven dish and top with the rest of the cheese.',
      'Bake for 15 to 20 minutes, until golden and hot.'
    ],
    equipment: ['Oven dish', 'Pot', 'Colander'],
    tags: ['family', 'budget']
  },
  {
    slug: 'lemon-butter-fish-fillets',
    title: 'Lemon Butter Fish Fillets',
    type: 'Seafood',
    category: 'dinner',
    description: 'Pan-fried white fish with a lemon butter sauce. Ready in 15 minutes.',
    prepTime: 5,
    cookTime: 10,
    baseServings: 2,
    prices: [4.0, 0.15, 0.3, 0.05, 0.15, 0.08, 0, 0.02, 0.25],
    ingredients: [
      [2, '', 'white fish fillets', 'about 150 g each'],
      [1, 'tbsp', 'olive oil'],
      [2, 'tbsp', 'butter'],
      [1, 'clove', 'garlic', 'crushed'],
      [1, 'tbsp', 'lemon juice'],
      [1, 'tsp', 'fresh parsley', 'chopped'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [0.5, 'whole', 'lemon', 'cut into wedges, to serve']
    ],
    steps: [
      'Pat the fish dry and season both sides with salt and pepper.',
      'Heat the oil in a frying pan over medium-high heat. Add the fish and cook for 3 to 4 minutes each side, until golden and flaky. Move the fish to a plate.',
      'Lower the heat. Add the butter and garlic to the pan and cook for 30 seconds.',
      'Add the lemon juice and parsley and stir. Pour the sauce over the fish and serve with lemon wedges.'
    ],
    equipment: ['Frying pan', 'Spatula'],
    tags: ['quick', 'seafood']
  },
  {
    slug: 'simple-fish-tacos',
    title: 'Simple Fish Tacos',
    type: 'Seafood',
    category: 'dinner',
    description: 'Flaky white fish with crunchy cabbage in warm tortillas. Ready in 25 minutes.',
    prepTime: 10,
    cookTime: 15,
    baseServings: 4,
    prices: [5.0, 0.05, 0.05, 0.15, 1.6, 0.6, 0.4, 0.25, 0, 0.02],
    ingredients: [
      [500, 'g', 'white fish fillets', 'cut into strips'],
      [1, 'tsp', 'ground cumin'],
      [1, 'tsp', 'paprika'],
      [1, 'tbsp', 'olive oil'],
      [8, '', 'small tortillas'],
      [2, 'cups', 'green cabbage', 'shredded'],
      [1, 'whole', 'lime', 'juiced'],
      [3, 'tbsp', 'plain yogurt'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Mix the cumin, paprika, salt and pepper in a bowl. Add the fish strips and turn to coat.',
      'Heat the oil in a frying pan over medium-high heat. Cook the fish for 3 to 4 minutes each side, until flaky. Break into pieces.',
      'Mix the cabbage with the lime juice and a pinch of salt.',
      'Warm the tortillas in a dry pan for 30 seconds each side.',
      'Fill the tortillas with fish and cabbage. Add a spoon of yogurt on top and serve.'
    ],
    equipment: ['Frying pan', 'Mixing bowl', 'Spoon'],
    tags: ['quick', 'fresh']
  },
  {
    slug: 'classic-grilled-burgers',
    title: 'Classic Grilled Burgers',
    type: 'BBQ',
    category: 'dinner',
    description: 'Juicy beef burgers cooked on the grill. Ready in 25 minutes.',
    prepTime: 15,
    cookTime: 10,
    baseServings: 4,
    prices: [5.0, 0.25, 0.25, 0.2, 0.05, 0.15, 0, 0.02, 1.2, 0.8, 0.3],
    ingredients: [
      [500, 'g', 'ground beef'],
      [0.5, 'cup', 'breadcrumbs'],
      [1, '', 'egg'],
      [1, 'small', 'onion', 'finely chopped'],
      [1, 'tsp', 'garlic powder'],
      [1, 'tbsp', 'Worcestershire sauce'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [4, '', 'burger buns'],
      [4, 'slices', 'cheddar cheese', 'optional'],
      [4, 'leaves', 'lettuce', 'to serve']
    ],
    steps: [
      'Heat the grill to medium-high.',
      'Mix the beef, breadcrumbs, egg, onion, garlic powder, Worcestershire sauce, salt and pepper in a bowl. Shape into 4 patties.',
      'Grill the patties for 4 to 5 minutes each side, until cooked through. Add a slice of cheese on top in the last minute if you like.',
      'Toast the buns on the grill for 30 seconds. Put a burger on each bun with lettuce and serve.'
    ],
    equipment: ['Grill', 'Mixing bowl', 'Spatula'],
    tags: ['grill', 'summer']
  },
  {
    slug: 'bbq-chicken-drumsticks',
    title: 'BBQ Chicken Drumsticks',
    type: 'BBQ',
    category: 'dinner',
    description: 'Sticky barbecue chicken drumsticks cooked on the grill. Ready in 35 minutes.',
    prepTime: 10,
    cookTime: 25,
    baseServings: 4,
    prices: [5.0, 0.15, 0.05, 0.05, 0, 0.02, 1.0, 0.15],
    ingredients: [
      [8, '', 'chicken drumsticks'],
      [1, 'tbsp', 'olive oil'],
      [1, 'tsp', 'paprika'],
      [1, 'tsp', 'garlic powder'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [1, 'cup', 'barbecue sauce'],
      [1, 'tbsp', 'honey']
    ],
    steps: [
      'Heat the grill to medium.',
      'Rub the drumsticks with the oil, paprika, garlic powder, salt and pepper.',
      'Grill for 20 to 25 minutes, turning often, until cooked through and golden.',
      'Mix the barbecue sauce and honey. Brush it over the drumsticks in the last 5 minutes. Turn them often so the sauce does not burn. Serve hot.'
    ],
    equipment: ['Grill', 'Tongs', 'Pastry brush'],
    tags: ['grill', 'family']
  },
  {
    slug: 'grilled-vegetable-skewers',
    title: 'Grilled Vegetable Skewers',
    type: 'BBQ',
    category: 'dinner',
    description: 'Colourful vegetable skewers with a lemon herb drizzle. Ready in 25 minutes.',
    prepTime: 15,
    cookTime: 10,
    baseServings: 4,
    prices: [1.2, 0.4, 0.6, 0.8, 0.3, 0.15, 0.05, 0.05, 0, 0.02],
    ingredients: [
      [2, '', 'bell peppers', 'cut into chunks'],
      [1, '', 'red onion', 'cut into chunks'],
      [1, '', 'zucchini', 'sliced into thick rounds'],
      [8, '', 'mushrooms'],
      [2, 'tbsp', 'olive oil'],
      [1, 'tbsp', 'lemon juice'],
      [1, 'tsp', 'dried oregano'],
      [1, 'clove', 'garlic', 'crushed'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Soak 8 wooden skewers in water for 10 minutes.',
      'Mix the oil, lemon juice, oregano, garlic, salt and pepper in a bowl.',
      'Thread the vegetables on the skewers. Brush with half the dressing.',
      'Grill the skewers for 8 to 10 minutes, turning often, until charred and soft.',
      'Drizzle with the rest of the dressing before serving.'
    ],
    equipment: ['Grill', 'Skewers', 'Basting brush'],
    tags: ['grill', 'vegetarian']
  }
];

export default proteins;
