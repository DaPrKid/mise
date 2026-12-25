// Simple dinner recipes: one-pan, one-pot and weeknight favourites.
// Same definition shape as the core recipes in server/simpleCookbook.js.
// Prices are rough supermarket estimates in US dollars, one value per ingredient line.

const dinnersOne = [
  {
    slug: 'one-pan-lemon-chicken-potatoes',
    title: 'One-Pan Lemon Chicken and Potatoes',
    type: 'Dinner',
    category: 'dinner',
    description: 'Juicy chicken thighs roasted with potatoes, garlic and lemon on one tray.',
    prepTime: 10,
    cookTime: 40,
    baseServings: 4,
    prices: [5.5, 1.2, 0.3, 0.6, 0.15, 0.1, 0, 0.02],
    ingredients: [
      [4, '', 'chicken thighs', 'bone-in, skin-on'],
      [500, 'g', 'baby potatoes', 'halved'],
      [2, 'tbsp', 'olive oil'],
      [1, '', 'lemon', 'sliced'],
      [3, 'cloves', 'garlic', 'minced'],
      [1, 'tsp', 'dried oregano'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Put the potatoes on a large baking tray and toss with 1 tbsp of the oil.',
      'Rub the chicken thighs with the rest of the oil, garlic, oregano, salt and pepper. Put them on the tray, skin side up.',
      'Add the lemon slices to the tray. Roast for 35 to 40 minutes, until the chicken is golden and cooked through and the potatoes are soft.',
      'Take the tray out and let it rest for 5 minutes. Spoon the juices over the chicken before serving.'
    ],
    equipment: ['Baking tray', 'Knife', 'Spoon'],
    tags: ['dinner', 'one-pan']
  },
  {
    slug: 'easy-beef-tacos',
    title: 'Easy Beef Tacos',
    type: 'Dinner',
    category: 'dinner',
    description: 'Seasoned ground beef in warm tortillas with cheese, lettuce and tomato.',
    prepTime: 10,
    cookTime: 15,
    baseServings: 4,
    prices: [4.5, 0.4, 0.1, 0.25, 0.12, 1.6, 0.5, 1.0, 0.6],
    ingredients: [
      [500, 'g', 'ground beef'],
      [1, '', 'onion', 'chopped'],
      [2, 'cloves', 'garlic', 'minced'],
      [1, 'tbsp', 'chili powder'],
      [1, 'tsp', 'ground cumin'],
      [8, '', 'small tortillas'],
      [1, 'cup', 'lettuce', 'shredded'],
      [1, 'cup', 'cheddar cheese', 'grated'],
      [1, '', 'tomato', 'chopped']
    ],
    steps: [
      'Heat a frying pan over medium heat. Cook the beef and onion for 6 to 8 minutes, until the beef is browned. Break it up with a spoon.',
      'Add the garlic, chili powder and cumin. Cook for 1 minute more, then season with a pinch of salt.',
      'Warm the tortillas in a dry pan for 20 to 30 seconds each side.',
      'Fill each tortilla with beef, lettuce, cheese and tomato. Fold and serve warm.'
    ],
    equipment: ['Frying pan', 'Spoon', 'Knife'],
    tags: ['dinner', 'quick']
  },
  {
    slug: 'one-pot-sausage-rice',
    title: 'One-Pot Sausage and Rice',
    type: 'Dinner',
    category: 'dinner',
    description: 'Smoky sausage, peppers and rice cooked together in one pot.',
    prepTime: 10,
    cookTime: 30,
    baseServings: 4,
    prices: [4.0, 0.4, 0.9, 0.5, 0.8, 0.1, 0.15, 0, 0.02],
    ingredients: [
      [6, '', 'sausages', 'sliced'],
      [1, '', 'onion', 'chopped'],
      [1, '', 'bell pepper', 'chopped'],
      [1, 'cup', 'long-grain rice'],
      [2, 'cups', 'chicken stock'],
      [1, 'tsp', 'paprika'],
      [1, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the sausages for 5 minutes, until browned. Take them out and set them aside.',
      'Add the onion and bell pepper to the pot. Cook for 4 minutes, until soft.',
      'Stir in the rice, paprika, stock, salt and pepper. Put the sausages back on top.',
      'Cover and cook on low for 18 to 20 minutes, until the rice is tender and the liquid is gone. Rest for 5 minutes before serving.'
    ],
    equipment: ['Large pot', 'Spoon', 'Knife'],
    tags: ['dinner', 'one-pot']
  },
  {
    slug: 'baked-salmon-vegetables',
    title: 'Baked Salmon and Vegetables',
    type: 'Dinner',
    category: 'dinner',
    description: 'Salmon fillets baked on one tray with zucchini, pepper and tomatoes.',
    prepTime: 10,
    cookTime: 18,
    baseServings: 2,
    prices: [7.0, 0.9, 0.9, 1.2, 0.3, 0.3, 0, 0.02, 0.1],
    ingredients: [
      [2, '', 'salmon fillets'],
      [1, '', 'zucchini', 'sliced'],
      [1, '', 'bell pepper', 'sliced'],
      [1, 'cup', 'cherry tomatoes', 'halved'],
      [2, 'tbsp', 'olive oil'],
      [null, '', 'lemon juice', 'from half a lemon'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [1, 'tsp', 'dried thyme']
    ],
    steps: [
      'Heat the oven to 200°C. Put the zucchini, bell pepper and tomatoes on a baking tray. Toss with 1 tbsp of the oil, salt and pepper.',
      'Roast the vegetables for 8 minutes.',
      'Put the salmon on the tray with the vegetables. Brush with the rest of the oil and sprinkle with thyme.',
      'Bake for 10 to 12 minutes, until the salmon flakes easily with a fork. Drizzle with lemon juice before serving.'
    ],
    equipment: ['Baking tray', 'Knife', 'Pastry brush'],
    tags: ['dinner', 'quick', 'one-pan']
  },
  {
    slug: 'quick-chicken-broccoli-stir-fry',
    title: 'Quick Chicken and Broccoli Stir-Fry',
    type: 'Dinner',
    category: 'dinner',
    description: 'Tender chicken and broccoli in a simple sweet soy sauce, ready in 25 minutes.',
    prepTime: 10,
    cookTime: 15,
    baseServings: 4,
    prices: [5.5, 1.6, 0.25, 0.2, 0.1, 0.12, 0.05, 0.5],
    ingredients: [
      [500, 'g', 'chicken breast', 'sliced'],
      [4, 'cups', 'broccoli florets'],
      [2, 'tbsp', 'soy sauce'],
      [1, 'tbsp', 'honey'],
      [2, 'cloves', 'garlic', 'minced'],
      [1, 'tbsp', 'vegetable oil'],
      [1, 'tsp', 'cornstarch'],
      [2, 'cups', 'cooked rice', 'to serve']
    ],
    steps: [
      'Mix the soy sauce, honey, cornstarch and 2 tbsp of water in a small bowl.',
      'Heat the oil in a wok or large frying pan over high heat. Add the chicken and cook for 5 to 6 minutes, until golden and cooked through.',
      'Add the broccoli and garlic. Cook for 3 to 4 minutes, adding a splash of water if the pan looks dry.',
      'Pour in the sauce and toss for 1 minute, until it thickens and coats the chicken. Serve over rice.'
    ],
    equipment: ['Wok or frying pan', 'Mixing bowl', 'Spoon'],
    tags: ['dinner', 'quick']
  },
  {
    slug: 'simple-beef-chili',
    title: 'Simple Beef Chili',
    type: 'Dinner',
    category: 'dinner',
    description: 'A hearty chili with ground beef, beans and tomatoes in one pot.',
    prepTime: 10,
    cookTime: 35,
    baseServings: 4,
    prices: [4.5, 0.4, 0.15, 0.9, 0.9, 0.3, 0.4, 0.12, 0.15, 0, 0.02],
    ingredients: [
      [500, 'g', 'ground beef'],
      [1, '', 'onion', 'chopped'],
      [3, 'cloves', 'garlic', 'minced'],
      [1, 'can', 'chopped tomatoes', '400 g'],
      [1, 'can', 'kidney beans', '400 g, drained'],
      [2, 'tbsp', 'tomato paste'],
      [2, 'tsp', 'chili powder'],
      [1, 'tsp', 'ground cumin'],
      [1, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oil in a large pot over medium heat. Cook the beef and onion for 6 to 8 minutes, until the beef is browned. Break it up with a spoon.',
      'Add the garlic, chili powder, cumin and tomato paste. Cook for 1 minute, stirring often.',
      'Add the chopped tomatoes and kidney beans. Fill the tomato can halfway with water, add it to the pot, and season with salt and pepper.',
      'Bring to a simmer, then cover and cook on low for 25 minutes. Stir now and then, and serve hot.'
    ],
    equipment: ['Large pot', 'Spoon', 'Knife'],
    tags: ['dinner', 'budget']
  },
  {
    slug: 'baked-ziti',
    title: 'Baked Ziti',
    type: 'Dinner',
    category: 'dinner',
    description: 'Pasta baked in tomato sauce under a golden layer of melted cheese.',
    prepTime: 10,
    cookTime: 35,
    baseServings: 4,
    prices: [1.2, 2.0, 2.4, 1.0, 0.15, 0.1, 0, 0.02],
    ingredients: [
      [350, 'g', 'ziti pasta'],
      [3, 'cups', 'tomato pasta sauce'],
      [2, 'cups', 'mozzarella cheese', 'shredded'],
      [1, 'cup', 'parmesan cheese', 'grated'],
      [1, 'tbsp', 'olive oil'],
      [1, 'tsp', 'dried basil'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 190°C. Cook the ziti in salted water for 2 minutes less than the packet says. Drain and mix with the oil.',
      'Mix the pasta with the tomato sauce, half the mozzarella, half the parmesan, the basil, salt and pepper.',
      'Put the pasta in a baking dish. Scatter the rest of the mozzarella and parmesan on top.',
      'Bake for 20 to 25 minutes, until the cheese is golden and bubbling. Rest for 5 minutes before serving.'
    ],
    equipment: ['Large pot', 'Baking dish', 'Colander'],
    tags: ['dinner', 'vegetarian']
  }
];

export default dinnersOne;
