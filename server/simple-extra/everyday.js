// Everyday simple recipes added to the Simple Recipes cookbook: vegetarian dishes, pasta, lunches and sides.
// Each entry uses the same shape as the definitions in server/simpleCookbook.js.

const everyday = [
  /* ------------------------------ Vegetarian ------------------------------ */
  {
    slug: 'chickpea-curry',
    title: 'Chickpea Curry',
    type: 'Vegetarian',
    category: 'dinner',
    description: 'A creamy coconut chickpea curry from cans and pantry spices. Ready in 30 minutes.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 4,
    prices: [0.15, 0.4, 0.1, 0.25, 1.8, 0.9, 1.8, 0.8, 0, 0.02],
    ingredients: [
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tbsp', 'curry powder'],
      [2, 'cans', 'chickpeas', '400 g each, drained'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [1, 'can', 'coconut milk', '400 ml'],
      [2, 'cups', 'baby spinach'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the onion for 5 minutes, until soft.',
      'Add the garlic and curry powder and stir for 1 minute.',
      'Add the chickpeas, tomatoes and coconut milk. Bring to a simmer and cook for 15 minutes, stirring now and then.',
      'Stir in the spinach and cook for 2 minutes, until wilted. Season with salt and pepper.',
      'Serve hot with rice or flatbread.'
    ],
    equipment: ['Large pot', 'Wooden spoon'],
    tags: ['vegetarian', 'budget', 'one pot']
  },
  {
    slug: 'vegetable-frittata',
    title: 'Vegetable Frittata',
    type: 'Vegetarian',
    category: 'lunch',
    description: 'A soft oven-baked egg dish with peppers, mushrooms and cheese. Good hot or cold.',
    prepTime: 10,
    cookTime: 15,
    baseServings: 4,
    prices: [1.5, 0.1, 0.6, 0.8, 0.7, 0.3, 0.15, 0, 0.02],
    ingredients: [
      [6, '', 'eggs'],
      [0.25, 'cup', 'milk'],
      [0.5, 'cup', 'cheddar cheese', 'grated'],
      [1, '', 'bell pepper', 'diced'],
      [1, 'cup', 'mushrooms', 'sliced'],
      [2, '', 'green onions', 'sliced'],
      [1, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 190°C. Whisk the eggs, milk, salt and pepper in a bowl.',
      'Heat the oil in an ovenproof frying pan over medium heat. Cook the pepper and mushrooms for 4 to 5 minutes, until soft.',
      'Spread the vegetables over the pan and pour in the egg mix. Sprinkle the cheese and green onions on top.',
      'Cook on the stove for 2 minutes, then bake for 12 to 15 minutes, until set and golden.',
      'Rest for 5 minutes, then slice into wedges. Serve hot or cold.'
    ],
    equipment: ['Mixing bowl', 'Ovenproof frying pan', 'Whisk'],
    tags: ['vegetarian', 'quick', 'lunch']
  },
  {
    slug: 'stuffed-sweet-potatoes',
    title: 'Stuffed Sweet Potatoes',
    type: 'Vegetarian',
    category: 'dinner',
    description: 'Baked sweet potatoes filled with beans, corn, salsa and melted cheese.',
    prepTime: 10,
    cookTime: 45,
    baseServings: 4,
    prices: [2.4, 1.0, 0.4, 0.7, 1.2, 0.3, 0.5, 0, 0.02],
    ingredients: [
      [4, 'medium', 'sweet potatoes'],
      [1, 'can', 'black beans', '400 g, drained'],
      [0.5, 'cup', 'corn kernels'],
      [0.5, 'cup', 'salsa'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [2, '', 'green onions', 'sliced'],
      [0.5, 'cup', 'sour cream', 'to serve'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Prick the sweet potatoes with a fork and put them on a baking tray.',
      'Bake for 40 to 45 minutes, until soft inside.',
      'Warm the beans and corn in a small pan over medium heat for 4 minutes. Season with salt and pepper.',
      'Split each potato open and fluff the inside with a fork. Spoon in the bean mix and top with salsa and cheese.',
      'Return to the oven for 5 minutes, until the cheese melts. Top with green onions and serve with sour cream.'
    ],
    equipment: ['Baking tray', 'Small pan', 'Fork'],
    tags: ['vegetarian', 'budget']
  },

  /* --------------------------------- Pasta -------------------------------- */
  {
    slug: 'pesto-pasta-peas',
    title: 'Pesto Pasta with Peas',
    type: 'Pasta',
    category: 'dinner',
    description: 'Pasta tossed with green pesto, sweet peas and parmesan. Ready in 15 minutes.',
    prepTime: 5,
    cookTime: 12,
    baseServings: 4,
    prices: [0.8, 0.6, 1.8, 0.5, 0.15, 0.15, 0, 0.02],
    ingredients: [
      [300, 'g', 'pasta'],
      [1, 'cup', 'frozen peas'],
      [0.5, 'cup', 'basil pesto'],
      [0.25, 'cup', 'parmesan cheese', 'grated'],
      [1, 'tbsp', 'olive oil'],
      [1, 'tbsp', 'lemon juice'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Cook the pasta in salted boiling water for 8 to 10 minutes. Add the peas for the last 2 minutes.',
      'Save half a cup of the pasta water, then drain the pasta and peas.',
      'Return them to the pot. Add the pesto, parmesan, oil, lemon juice and a splash of pasta water.',
      'Toss well until every piece is coated, adding more pasta water if it looks dry.',
      'Season with salt and pepper and serve.'
    ],
    equipment: ['Large pot', 'Colander', 'Mixing spoon'],
    tags: ['vegetarian', 'quick']
  },
  {
    slug: 'spaghetti-aglio-e-olio',
    title: 'Spaghetti Aglio e Olio',
    type: 'Pasta',
    category: 'dinner',
    description: 'Spaghetti with garlic, olive oil and a little chili. A classic from pantry staples.',
    prepTime: 5,
    cookTime: 12,
    baseServings: 4,
    prices: [0.8, 0.5, 0.25, 0.1, 0.3, 0.5, 0, 0.02],
    ingredients: [
      [300, 'g', 'spaghetti'],
      [0.33, 'cup', 'olive oil'],
      [5, 'cloves', 'garlic', 'thinly sliced'],
      [0.5, 'tsp', 'chili flakes'],
      [0.25, 'cup', 'parsley', 'chopped'],
      [0.5, 'cup', 'parmesan cheese', 'grated'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Cook the spaghetti in salted boiling water until tender. Save half a cup of pasta water, then drain.',
      'Heat the oil in a large frying pan over low heat. Add the garlic and chili flakes.',
      'Cook for 2 to 3 minutes, until the garlic is pale gold. Do not let it brown.',
      'Add the spaghetti and a quarter cup of pasta water. Toss over medium heat for 1 minute.',
      'Add the parsley and parmesan. Toss again, adding more pasta water if dry. Season with salt and pepper.'
    ],
    equipment: ['Large pot', 'Frying pan', 'Tongs'],
    tags: ['vegetarian', 'quick', 'budget']
  },
  {
    slug: 'creamy-chicken-pasta',
    title: 'Creamy Chicken Pasta',
    type: 'Pasta',
    category: 'dinner',
    description: 'Pasta with golden chicken, mushrooms and a simple cream sauce.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 4,
    prices: [0.8, 3.5, 0.15, 0.7, 0.1, 1.2, 0.5, 0.05, 0, 0.02],
    ingredients: [
      [300, 'g', 'pasta'],
      [2, '', 'chicken breasts', 'sliced'],
      [1, 'tbsp', 'olive oil'],
      [1, 'cup', 'mushrooms', 'sliced'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'cup', 'cream'],
      [0.5, 'cup', 'parmesan cheese', 'grated'],
      [0.5, 'tsp', 'dried oregano'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Cook the pasta in salted boiling water until tender. Save half a cup of pasta water, then drain.',
      'Heat the oil in a large frying pan over medium-high heat. Cook the chicken for 6 to 7 minutes, until golden and cooked through. Move it to a plate.',
      'Add the mushrooms to the pan and cook for 4 minutes, until soft. Add the garlic and oregano and cook for 1 minute.',
      'Pour in the cream and simmer for 2 minutes. Stir in the parmesan and a splash of pasta water.',
      'Return the chicken and pasta to the pan. Toss until coated. Season with salt and pepper and serve.'
    ],
    equipment: ['Large pot', 'Frying pan', 'Colander'],
    tags: ['quick']
  },

  /* --------------------------------- Lunch -------------------------------- */
  {
    slug: 'chicken-salad-wrap',
    title: 'Chicken Salad Wrap',
    type: 'Lunch',
    category: 'lunch',
    description: 'A quick wrap with creamy chicken salad and crisp lettuce. No cooking needed.',
    prepTime: 10,
    cookTime: 0,
    baseServings: 2,
    prices: [2.0, 0.4, 0.2, 0.15, 0.05, 0.7, 0.2, 0, 0.02],
    ingredients: [
      [1, 'cup', 'cooked chicken', 'shredded'],
      [0.25, 'cup', 'mayonnaise'],
      [1, '', 'celery stalk', 'chopped'],
      [1, '', 'green onion', 'sliced'],
      [1, 'tsp', 'lemon juice'],
      [2, 'large', 'tortillas'],
      [2, 'leaves', 'lettuce'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Put the chicken, mayonnaise, celery, green onion and lemon juice in a bowl. Mix well.',
      'Season with salt and pepper.',
      'Divide the mix between the tortillas and top with lettuce.',
      'Roll up tightly, cut each wrap in half and serve.'
    ],
    equipment: ['Mixing bowl', 'Knife'],
    tags: ['quick', 'lunch', 'no cook']
  },
  {
    slug: 'tomato-cheese-toastie',
    title: 'Tomato and Cheese Toastie',
    type: 'Lunch',
    category: 'lunch',
    description: 'A hot, crisp sandwich with melted cheddar, tomato and oregano.',
    prepTime: 5,
    cookTime: 8,
    baseServings: 2,
    prices: [0.5, 0.3, 1.2, 0.4, 0.03, 0, 0.02],
    ingredients: [
      [4, 'slices', 'bread'],
      [2, 'tbsp', 'butter', 'softened'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [1, '', 'tomato', 'sliced'],
      [0.5, 'tsp', 'dried oregano'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Butter one side of each slice of bread.',
      'Put two slices butter-side down in a frying pan over medium heat. Top with cheese, tomato, oregano, salt and pepper. Add the other bread slices, butter-side up.',
      'Cook for 3 to 4 minutes, until the bottom is golden. Flip and cook for 3 to 4 minutes more, until the cheese melts.',
      'Cut each toastie in half and serve hot.'
    ],
    equipment: ['Frying pan', 'Spatula'],
    tags: ['vegetarian', 'quick']
  },

  /* --------------------------------- Sides -------------------------------- */
  {
    slug: 'garlic-roasted-carrots',
    title: 'Garlic Roasted Carrots',
    type: 'Sides',
    category: 'dinner',
    description: 'Sweet carrot sticks roasted with garlic and a little parsley.',
    prepTime: 10,
    cookTime: 25,
    baseServings: 4,
    prices: [1.2, 0.15, 0.15, 0.2, 0, 0.02],
    ingredients: [
      [6, '', 'carrots', 'peeled and cut into sticks'],
      [1, 'tbsp', 'olive oil'],
      [3, 'cloves', 'garlic', 'crushed'],
      [1, 'tbsp', 'parsley', 'chopped'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C.',
      'Put the carrots on a baking tray. Add the oil, garlic, salt and pepper and toss to coat.',
      'Spread the carrots in a single layer. Roast for 20 to 25 minutes, until tender and browned at the edges. Turn them halfway.',
      'Sprinkle with parsley and serve.'
    ],
    equipment: ['Baking tray', 'Knife'],
    tags: ['vegetarian', 'quick', 'budget']
  },
  {
    slug: 'crispy-oven-potato-wedges',
    title: 'Crispy Oven Potato Wedges',
    type: 'Sides',
    category: 'dinner',
    description: 'Golden potato wedges with paprika, crisp outside and soft inside.',
    prepTime: 10,
    cookTime: 35,
    baseServings: 4,
    prices: [1.6, 0.3, 0.08, 0.05, 0, 0.02],
    ingredients: [
      [4, 'large', 'potatoes', 'cut into wedges'],
      [2, 'tbsp', 'olive oil'],
      [1, 'tsp', 'paprika'],
      [0.5, 'tsp', 'garlic powder'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 210°C. Line a baking tray with baking paper.',
      'Dry the potato wedges with a paper towel. Toss them with the oil, paprika, garlic powder, salt and pepper in a bowl.',
      'Spread the wedges in a single layer on the tray, cut side down.',
      'Bake for 30 to 35 minutes, until golden and crisp. Turn them once halfway.',
      'Serve hot with ketchup or a dip.'
    ],
    equipment: ['Baking tray', 'Mixing bowl', 'Knife'],
    tags: ['vegetarian', 'budget']
  }
];

export default everyday;
