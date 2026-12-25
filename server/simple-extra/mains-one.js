// Extra main dish recipes for the Simple Recipes cookbook: family-style dinners.
// Same shape as the definitions in server/simpleCookbook.js.
const mainsOne = [
  {
    slug: 'roast-chicken-dinner',
    title: 'Roast Chicken Dinner',
    type: 'Main dishes',
    category: 'dinner',
    description: 'A whole roast chicken with potatoes and carrots. A simple Sunday dinner.',
    prepTime: 15,
    cookTime: 75,
    baseServings: 4,
    prices: [6.5, 1.6, 0.8, 0.4, 0.3, 0.1, 0, 0.02],
    ingredients: [
      [1, '', 'whole chicken', 'about 1.5 kg'],
      [4, '', 'potatoes', 'cut into chunks'],
      [3, '', 'carrots', 'cut into thick slices'],
      [1, '', 'onion', 'quartered'],
      [2, 'tbsp', 'olive oil'],
      [1, 'tsp', 'dried thyme'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oven to 200°C. Pat the chicken dry and put it in a large roasting tin.',
      'Rub the chicken with 1 tbsp of the oil, half the thyme, salt and pepper.',
      'Toss the potatoes, carrots and onion with the rest of the oil and thyme. Spread them around the chicken.',
      'Roast for 1 hour 15 minutes, until the chicken juices run clear and the vegetables are golden.',
      'Rest the chicken for 10 minutes before carving. Serve with the roasted vegetables.'
    ],
    equipment: ['Roasting tin', 'Knife', 'Cutting board', 'Pastry brush'],
    tags: ['dinner', 'family', 'one-pan']
  },
  {
    slug: 'simple-lasagna',
    title: 'Simple Lasagna',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Layers of pasta, beef sauce and cheese baked until bubbling. Comfort food made easy.',
    prepTime: 20,
    cookTime: 40,
    baseServings: 4,
    prices: [1.2, 4.0, 0.4, 0.1, 1.8, 0.3, 1.6, 1.2, 0.3, 0, 0.02],
    ingredients: [
      [12, 'sheets', 'lasagna sheets'],
      [500, 'g', 'ground beef'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'crushed'],
      [2, 'cans', 'chopped tomatoes', '400 g each'],
      [2, 'tbsp', 'tomato paste'],
      [2, 'cups', 'grated mozzarella'],
      [1, 'cup', 'grated parmesan'],
      [2, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oven to 190°C. Heat the oil in a large pan over medium heat. Cook the onion for 5 minutes, until soft.',
      'Add the garlic and beef. Cook for 6 to 8 minutes, until the beef is brown. Stir in the tomatoes, tomato paste, salt and pepper.',
      'Simmer the sauce for 10 minutes. Spread a little sauce in a baking dish, then add a layer of lasagna sheets.',
      'Repeat the layers and finish with sauce, mozzarella and parmesan.',
      'Bake for 35 to 40 minutes, until golden and bubbling. Rest for 10 minutes before serving.'
    ],
    equipment: ['Large pan', 'Baking dish', 'Oven', 'Spoon'],
    tags: ['dinner', 'family', 'comfort']
  },
  {
    slug: 'chicken-rice-casserole',
    title: 'Chicken and Rice Casserole',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Rice, chicken and vegetables baked in one dish. An easy dinner with little washing up.',
    prepTime: 10,
    cookTime: 50,
    baseServings: 4,
    prices: [0.6, 4.2, 0.4, 0.8, 0.5, 1.2, 0.1, 0.15, 0, 0.02],
    ingredients: [
      [1.5, 'cups', 'long-grain rice'],
      [500, 'g', 'chicken thighs', 'boneless, cut in pieces'],
      [1, '', 'onion', 'chopped'],
      [1, '', 'bell pepper', 'chopped'],
      [1, 'cup', 'frozen peas'],
      [3, 'cups', 'chicken stock'],
      [1, 'tsp', 'dried thyme'],
      [1, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oven to 190°C. Heat the oil in a large ovenproof pan over medium heat. Cook the onion and bell pepper for 4 minutes.',
      'Add the chicken and cook for 5 minutes, until it turns white on the outside.',
      'Stir in the rice, stock, peas, thyme, salt and pepper. Cover with a lid or foil.',
      'Bake for 40 minutes, until the rice is tender and the chicken is cooked through. Rest for 5 minutes before serving.'
    ],
    equipment: ['Ovenproof pan', 'Spoon', 'Lid or foil'],
    tags: ['dinner', 'family', 'one-pot']
  },
  {
    slug: 'beef-broccoli-stir-fry',
    title: 'Beef and Broccoli Stir-Fry',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Tender beef and broccoli in a quick soy sauce glaze. On the table in 25 minutes.',
    prepTime: 10,
    cookTime: 15,
    baseServings: 4,
    prices: [5.5, 1.0, 0.18, 0.05, 0.1, 0.12, 0, 0.08, 0.4],
    ingredients: [
      [500, 'g', 'beef sirloin', 'thinly sliced'],
      [2, 'cups', 'broccoli florets'],
      [2, 'tbsp', 'soy sauce'],
      [1, 'tbsp', 'cornstarch'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tbsp', 'vegetable oil'],
      [2, 'tbsp', 'water'],
      [1, 'tsp', 'sesame oil'],
      [2, 'cups', 'cooked rice', 'to serve']
    ],
    steps: [
      'Toss the beef with 1 tbsp of the soy sauce and the cornstarch in a bowl. Let it sit for 5 minutes.',
      'Heat the vegetable oil in a large pan or wok over high heat. Add the beef in one layer and cook for 2 minutes. Remove it to a plate.',
      'Add the broccoli and water. Cover and cook for 3 minutes, until the broccoli is bright green and tender.',
      'Return the beef with the garlic, sesame oil and the rest of the soy sauce. Stir-fry for 1 minute. Serve over rice.'
    ],
    equipment: ['Wok or large pan', 'Mixing bowl', 'Spoon'],
    tags: ['dinner', 'quick', 'family']
  },
  {
    slug: 'stuffed-bell-peppers',
    title: 'Stuffed Bell Peppers',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Bell peppers filled with a savory rice and beef mix, baked with melted cheese.',
    prepTime: 15,
    cookTime: 40,
    baseServings: 4,
    prices: [2.4, 0.25, 2.0, 0.4, 0.9, 0.9, 0.08, 0.15, 0, 0.02],
    ingredients: [
      [4, '', 'bell peppers', 'halved and seeded'],
      [1, 'cup', 'cooked rice'],
      [250, 'g', 'ground beef'],
      [1, '', 'onion', 'chopped'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [1, 'cup', 'grated cheddar cheese'],
      [1, 'tsp', 'dried oregano'],
      [1, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Heat the oven to 190°C. Heat the oil in a pan and cook the onion for 4 minutes. Add the beef and cook for 6 minutes, until browned.',
      'Stir in the rice, tomatoes, oregano, salt and pepper. Simmer for 5 minutes.',
      'Put the pepper halves in a baking dish and fill them with the beef and rice mix.',
      'Cover with foil and bake for 25 minutes. Remove the foil, add the cheese and bake for 10 minutes more, until melted.'
    ],
    equipment: ['Baking dish', 'Frying pan', 'Foil', 'Spoon'],
    tags: ['dinner', 'family', 'meal-prep']
  },
  {
    slug: 'tofu-vegetable-stir-fry',
    title: 'Tofu Vegetable Stir-Fry',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Crisp tofu and colorful vegetables with a simple ginger soy sauce. A quick meat-free dinner.',
    prepTime: 15,
    cookTime: 15,
    baseServings: 4,
    prices: [2.5, 0.05, 0.24, 1.6, 0.1, 0.15, 0.27, 0.08, 0.7],
    ingredients: [
      [400, 'g', 'firm tofu', 'pressed and cut in cubes'],
      [2, 'tbsp', 'cornstarch'],
      [2, 'tbsp', 'vegetable oil'],
      [2, 'cups', 'mixed stir-fry vegetables'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tsp', 'grated ginger'],
      [3, 'tbsp', 'soy sauce'],
      [1, 'tsp', 'sesame oil'],
      [2, 'cups', 'cooked noodles', 'to serve']
    ],
    steps: [
      'Toss the tofu cubes with the cornstarch in a bowl.',
      'Heat 1 tbsp of the oil in a large pan over medium-high heat. Cook the tofu for 6 to 8 minutes, turning often, until golden. Remove it to a plate.',
      'Add the rest of the oil, the vegetables, garlic and ginger. Cook for 4 minutes, until the vegetables are tender but still crisp.',
      'Return the tofu and add the soy sauce and sesame oil. Toss for 1 minute and serve with noodles.'
    ],
    equipment: ['Wok or large pan', 'Mixing bowl', 'Spatula'],
    tags: ['dinner', 'quick', 'vegetarian']
  },
  {
    slug: 'simple-pot-roast',
    title: 'Simple Pot Roast',
    type: 'Main dishes',
    category: 'dinner',
    description: 'A tender beef roast with potatoes and carrots cooked slowly in one pot.',
    prepTime: 15,
    cookTime: 150,
    baseServings: 4,
    prices: [9.5, 1.6, 0.8, 0.4, 1.0, 0.25, 0.1, 0.12, 0, 0.02],
    ingredients: [
      [1, 'kg', 'beef chuck roast'],
      [4, '', 'potatoes', 'cut in chunks'],
      [3, '', 'carrots', 'cut in chunks'],
      [1, '', 'onion', 'sliced'],
      [2, 'cups', 'beef stock'],
      [1, 'tbsp', 'tomato paste'],
      [1, 'tsp', 'dried thyme'],
      [1, 'tbsp', 'vegetable oil'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Pat the beef dry and season it with salt and pepper. Heat the oil in a heavy pot over high heat. Brown the beef for 3 to 4 minutes on each side.',
      'Add the onion and cook for 3 minutes. Stir in the tomato paste and thyme.',
      'Pour in the stock and add the potatoes and carrots around the beef. Cover with a lid.',
      'Lower the heat and simmer gently for 2 hours 30 minutes, until the beef is very tender.',
      'Rest the beef for 10 minutes, then slice it and serve with the vegetables and cooking juices.'
    ],
    equipment: ['Heavy pot with lid', 'Tongs', 'Knife', 'Cutting board'],
    tags: ['dinner', 'family', 'comfort']
  }
];

export default mainsOne;
