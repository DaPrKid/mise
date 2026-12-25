// Extra simple dinner recipes for the built-in Simple Recipes cookbook.
// Same data shape as the entries in server/simpleCookbook.js.
// Photos sit in public/simple-recipes/<slug>.jpg and prices are rough US dollar costs per ingredient line.
const dinnersTwo = [
  {
    slug: 'classic-meatloaf',
    title: 'Classic Meatloaf',
    type: 'Dinner',
    category: 'dinner',
    description: 'A tender beef meatloaf with a simple tomato glaze. Comfort food for a family dinner.',
    prepTime: 15,
    cookTime: 55,
    baseServings: 4,
    prices: [6.0, 0.4, 0.5, 0.4, 0.15, 0.6, 0.05, 0.04, 0, 0.02],
    ingredients: [
      [500, 'g', 'beef mince'],
      [1, '', 'onion', 'finely chopped'],
      [2, '', 'eggs'],
      [1, 'cup', 'fresh breadcrumbs'],
      [0.5, 'cup', 'milk'],
      [0.5, 'cup', 'ketchup'],
      [1, 'tbsp', 'brown sugar'],
      [1, 'tsp', 'prepared mustard'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oven to 180°C. Mix the beef, onion, eggs, breadcrumbs, milk, salt and pepper in a large bowl until just combined.',
      'Pack the mixture into a loaf tin and smooth the top with the back of a spoon.',
      'Stir the ketchup, brown sugar and mustard in a small bowl. Spread the glaze over the top of the meatloaf.',
      'Bake for 50 to 55 minutes, until cooked through and the glaze is sticky.',
      'Rest for 5 minutes, then slice and serve with potatoes and a green vegetable.'
    ],
    equipment: ['Mixing bowl', 'Loaf tin', 'Small bowl', 'Spoon'],
    tags: ['dinner', 'family', 'oven']
  },
  {
    slug: 'creamy-mushroom-chicken',
    title: 'Creamy Mushroom Chicken',
    type: 'Dinner',
    category: 'dinner',
    description: 'Seared chicken breasts in a creamy garlic mushroom sauce. One pan and about 30 minutes.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 4,
    prices: [6.0, 0.3, 0.35, 1.5, 0.1, 0.9, 0.2, 0, 0.02, 0.15],
    ingredients: [
      [4, '', 'chicken breasts'],
      [2, 'tbsp', 'butter'],
      [1, '', 'onion', 'finely chopped'],
      [250, 'g', 'mushrooms', 'sliced'],
      [2, 'cloves', 'garlic', 'minced'],
      [0.75, 'cup', 'heavy cream'],
      [0.5, 'cup', 'chicken stock'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste'],
      [1, 'tbsp', 'parsley', 'chopped, to serve']
    ],
    steps: [
      'Season the chicken with salt and pepper. Melt 1 tbsp butter in a large frying pan over medium-high heat.',
      'Cook the chicken for 5 to 6 minutes on each side, until golden and cooked through. Move it to a plate.',
      'Add the rest of the butter to the pan. Cook the onion and mushrooms for 5 minutes, until soft and lightly browned.',
      'Add the garlic and cook for 1 minute. Pour in the cream and stock, then simmer for 3 minutes.',
      'Return the chicken and any juices to the pan. Spoon the sauce over the top, scatter with parsley and serve.'
    ],
    equipment: ['Large frying pan', 'Plate', 'Tongs'],
    tags: ['dinner', 'one-pan', 'quick']
  },
  {
    slug: 'chicken-fajitas',
    title: 'Chicken Fajitas',
    type: 'Dinner',
    category: 'dinner',
    description: 'Sizzling chicken strips with peppers and onions in warm tortillas. Everyone can fill their own.',
    prepTime: 15,
    cookTime: 15,
    baseServings: 4,
    prices: [3.0, 0.2, 0.35, 1.6, 0.1, 0.08, 0, 1.6, 0.5, 0.7],
    ingredients: [
      [2, '', 'chicken breasts', 'cut into strips'],
      [2, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'sliced'],
      [2, '', 'bell peppers', 'sliced'],
      [2, 'tsp', 'chili powder'],
      [1, 'tsp', 'ground cumin'],
      [null, '', 'salt', 'to taste'],
      [8, '', 'flour tortillas'],
      [1, '', 'lime', 'cut into wedges'],
      [0.5, 'cup', 'sour cream', 'to serve']
    ],
    steps: [
      'Toss the chicken strips with chili powder, cumin and salt in a bowl.',
      'Heat 1 tbsp oil in a large frying pan over high heat. Cook the chicken for 5 to 6 minutes, until browned and cooked through. Move it to a plate.',
      'Add the rest of the oil to the pan. Cook the onion and peppers for 5 minutes, until soft with a little color.',
      'Return the chicken to the pan for 1 minute to warm through.',
      'Warm the tortillas in a dry pan for 20 seconds each side. Fill with the chicken and peppers, then serve with lime wedges and sour cream.'
    ],
    equipment: ['Mixing bowl', 'Large frying pan', 'Frying pan'],
    tags: ['dinner', 'family', 'quick']
  },
  {
    slug: 'baked-cod-lemon',
    title: 'Baked Cod with Lemon',
    type: 'Dinner',
    category: 'dinner',
    description: 'Flaky cod with lemon, garlic and butter under a crisp breadcrumb topping.',
    prepTime: 10,
    cookTime: 18,
    baseServings: 4,
    prices: [7.0, 0.15, 0.3, 0.5, 0.1, 0.35, 0.15, 0, 0.02],
    ingredients: [
      [4, '', 'cod fillets'],
      [1, 'tbsp', 'olive oil'],
      [2, 'tbsp', 'butter', 'melted'],
      [1, '', 'lemon', 'juiced and sliced'],
      [2, 'cloves', 'garlic', 'minced'],
      [0.5, 'cup', 'breadcrumbs'],
      [1, 'tbsp', 'parsley', 'chopped'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oven to 200°C. Pat the cod fillets dry and put them in a baking dish in one layer.',
      'Mix the breadcrumbs, garlic, parsley, melted butter and olive oil in a bowl.',
      'Spoon the breadcrumb mix over the fish and press it down gently. Put a lemon slice on each fillet.',
      'Bake for 15 to 18 minutes, until the fish flakes easily with a fork and the top is golden.',
      'Squeeze the lemon juice over the fish and serve with potatoes or rice.'
    ],
    equipment: ['Baking dish', 'Small bowl', 'Fork'],
    tags: ['dinner', 'seafood', 'oven']
  },
  {
    slug: 'sausage-and-peppers',
    title: 'Sausage and Peppers',
    type: 'Dinner',
    category: 'dinner',
    description: 'Sausages with sweet peppers and onions in a garlicky tomato sauce. Good with bread or pasta.',
    prepTime: 10,
    cookTime: 25,
    baseServings: 4,
    prices: [6.0, 0.15, 0.35, 1.6, 0.15, 0.9, 0.05, 0, 0.02],
    ingredients: [
      [8, '', 'sausages'],
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'sliced'],
      [2, '', 'bell peppers', 'sliced'],
      [3, 'cloves', 'garlic', 'sliced'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [1, 'tsp', 'dried oregano'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oil in a large frying pan over medium-high heat. Brown the sausages for 5 to 6 minutes, turning now and then. Move them to a plate.',
      'Add the onion and peppers to the pan. Cook for 5 minutes, until soft.',
      'Add the garlic and cook for 1 minute, until fragrant.',
      'Add the tomatoes, oregano, salt, pepper and the sausages. Cover and simmer over low heat for 15 minutes.',
      'Turn the sausages once in the sauce. Serve in bowls with crusty bread or pasta.'
    ],
    equipment: ['Large frying pan', 'Plate', 'Spoon'],
    tags: ['dinner', 'one-pan', 'family']
  },
  {
    slug: 'egg-fried-rice',
    title: 'Egg Fried Rice',
    type: 'Dinner',
    category: 'dinner',
    description: 'Fast fried rice with eggs, peas and spring onions. Best with cold cooked rice.',
    prepTime: 10,
    cookTime: 10,
    baseServings: 4,
    prices: [0.6, 0.75, 0.1, 0.5, 0.4, 0.15, 0.1, 0.02],
    ingredients: [
      [4, 'cups', 'cooked rice', 'cold'],
      [3, '', 'eggs'],
      [2, 'tbsp', 'vegetable oil'],
      [1, 'cup', 'frozen peas'],
      [4, '', 'spring onions', 'sliced'],
      [3, 'tbsp', 'soy sauce'],
      [1, 'tsp', 'sesame oil'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Beat the eggs with a pinch of salt in a small bowl.',
      'Heat 1 tbsp vegetable oil in a large frying pan or wok over high heat. Pour in the eggs and scramble for 1 minute, then move them to a plate.',
      'Add the rest of the oil, the cold rice and the peas. Stir-fry for 3 to 4 minutes, until the rice is hot and slightly crisp.',
      'Add the eggs, soy sauce, sesame oil, spring onions and pepper. Toss for 1 to 2 minutes and serve hot.'
    ],
    equipment: ['Large frying pan', 'Small bowl', 'Spatula'],
    tags: ['dinner', 'quick', 'budget']
  },
  {
    slug: 'pork-chops-with-apples',
    title: 'Pork Chops with Apples',
    type: 'Dinner',
    category: 'dinner',
    description: 'Pan-seared pork chops with soft apples, onion and a little honey.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 4,
    prices: [7.0, 0.15, 0.3, 1.0, 0.35, 0.2, 0.2, 0.05, 0, 0.02],
    ingredients: [
      [4, '', 'pork chops', 'about 200 g each'],
      [1, 'tbsp', 'olive oil'],
      [2, 'tbsp', 'butter'],
      [2, '', 'apples', 'cored and sliced'],
      [1, '', 'onion', 'sliced'],
      [1, 'tbsp', 'honey'],
      [0.5, 'cup', 'chicken stock'],
      [1, 'tsp', 'dried thyme'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Season the pork chops on both sides with salt and pepper.',
      'Heat the oil in a large frying pan over medium-high heat. Sear the chops for 4 to 5 minutes on each side, until golden. Move them to a plate.',
      'Melt the butter in the same pan. Add the apples and onion and cook for 5 minutes, until soft.',
      'Add the honey, stock and thyme. Stir and bring to a gentle simmer.',
      'Return the chops to the pan. Cook for 3 to 4 minutes, spooning the sauce over them, until cooked through. Serve with the apples and sauce.'
    ],
    equipment: ['Large frying pan', 'Plate', 'Spoon'],
    tags: ['dinner', 'one-pan']
  }
];

export default dinnersTwo;
