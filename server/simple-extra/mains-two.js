// Extra main dish recipes for the built-in Simple Recipes cookbook.
// Same definition shape as the entries in server/simpleCookbook.js.
const mainsTwo = [
  {
    slug: 'baked-chicken-breasts',
    title: 'Baked Chicken Breasts',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Juicy oven-baked chicken breasts with a simple herb rub. Ready in about 30 minutes.',
    prepTime: 5,
    cookTime: 25,
    baseServings: 4,
    prices: [5.0, 0.15, 0.05, 0.05, 0.05, 0, 0.02],
    ingredients: [
      [4, '', 'chicken breasts', 'boneless and skinless'],
      [1, 'tbsp', 'olive oil'],
      [1, 'tsp', 'paprika'],
      [1, 'tsp', 'garlic powder'],
      [1, 'tsp', 'dried oregano'],
      [0.5, 'tsp', 'salt'],
      [0.25, 'tsp', 'black pepper']
    ],
    steps: [
      'Heat the oven to 200°C. Lightly oil a baking dish.',
      'Pat the chicken dry with paper towels. Rub each breast with olive oil.',
      'Mix the paprika, garlic powder, oregano, salt and pepper in a small bowl. Sprinkle the mix over both sides of the chicken.',
      'Put the chicken in the dish in one layer. Bake for 20 to 25 minutes, until the middle is no longer pink.',
      'Take the dish out of the oven. Rest the chicken for 5 minutes before serving.'
    ],
    equipment: ['Baking dish', 'Small bowl', 'Paper towels'],
    tags: ['dinner', 'quick', 'family']
  },
  {
    slug: 'shepherds-pie',
    title: "Shepherd's Pie",
    type: 'Main dishes',
    category: 'dinner',
    description: 'Ground beef and vegetables under a soft mashed potato top, baked until golden.',
    prepTime: 15,
    cookTime: 40,
    baseServings: 4,
    prices: [1.6, 0.3, 0.1, 0.15, 0.4, 5.5, 0.7, 0.5, 0.3, 0, 0.02],
    ingredients: [
      [4, '', 'large potatoes', 'peeled and cut into chunks'],
      [2, 'tbsp', 'butter'],
      [0.25, 'cup', 'milk'],
      [1, 'tbsp', 'olive oil'],
      [1, '', 'onion', 'chopped'],
      [500, 'g', 'ground beef'],
      [1, 'cup', 'frozen peas and carrots'],
      [1, 'cup', 'beef stock'],
      [2, 'tbsp', 'tomato paste'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Boil the potatoes in salted water for 15 to 20 minutes, until soft. Drain them, then mash with the butter, milk, salt and pepper.',
      'Heat the oven to 200°C. Heat the oil in a large frying pan over medium heat and cook the onion for 4 minutes.',
      'Add the ground beef and cook for 6 to 8 minutes, breaking it up, until browned. Stir in the tomato paste, stock and frozen vegetables. Simmer for 5 minutes.',
      'Put the beef mix in a baking dish. Spread the mashed potato on top and rough the surface with a fork.',
      'Bake for 20 minutes, until the top is golden and the filling is hot. Serve in warm bowls.'
    ],
    equipment: ['Large pot', 'Frying pan', 'Baking dish', 'Potato masher'],
    tags: ['dinner', 'family']
  },
  {
    slug: 'chicken-parmesan',
    title: 'Chicken Parmesan',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Crisp breaded chicken with tomato sauce and melted cheese, finished in the oven.',
    prepTime: 15,
    cookTime: 25,
    baseServings: 4,
    prices: [5.0, 0.08, 0.5, 0.5, 1.0, 1.2, 1.2, 0.3, 0, 0.02],
    ingredients: [
      [4, '', 'chicken breasts', 'boneless and skinless'],
      [0.5, 'cup', 'plain flour'],
      [2, '', 'eggs', 'beaten'],
      [1, 'cup', 'breadcrumbs'],
      [0.5, 'cup', 'grated parmesan'],
      [1, 'cup', 'tomato pasta sauce'],
      [1, 'cup', 'mozzarella cheese', 'shredded'],
      [2, 'tbsp', 'olive oil'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Heat the oven to 200°C. Put the flour, beaten egg and breadcrumbs in three separate bowls. Mix the parmesan, salt and pepper into the breadcrumbs.',
      'Press each chicken breast flat with the palm of your hand. Coat it in flour, then egg, then the breadcrumb mix.',
      'Heat the oil in a large frying pan over medium heat. Cook the chicken for 3 to 4 minutes on each side, until golden.',
      'Put the chicken in a baking dish. Spoon the tomato sauce over each piece, then top with mozzarella.',
      'Bake for 12 to 15 minutes, until the cheese melts and bubbles. Serve hot.'
    ],
    equipment: ['Three bowls', 'Frying pan', 'Baking dish'],
    tags: ['dinner', 'family']
  },
  {
    slug: 'turkey-meatballs',
    title: 'Turkey Meatballs',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Tender turkey meatballs simmered in tomato sauce. Serve with pasta or rice.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 4,
    prices: [4.5, 0.3, 0.25, 1.0, 0.1, 0.05, 0, 0.02, 0.3, 2.5],
    ingredients: [
      [500, 'g', 'ground turkey'],
      [0.5, 'cup', 'breadcrumbs'],
      [1, '', 'egg'],
      [0.5, 'cup', 'grated parmesan'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tsp', 'dried oregano'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch'],
      [1, 'tbsp', 'olive oil'],
      [1, 'jar', 'tomato pasta sauce', 'about 700 g']
    ],
    steps: [
      'Put the turkey, breadcrumbs, egg, parmesan, garlic, oregano, salt and pepper in a bowl. Mix with your hands until just combined.',
      'Roll the mix into 16 small balls.',
      'Heat the oil in a large frying pan over medium heat. Brown the meatballs for 4 to 5 minutes, turning now and then.',
      'Pour in the tomato sauce and bring to a gentle simmer. Cover and cook for 10 to 12 minutes, until the meatballs are cooked through.',
      'Serve over pasta, rice or mashed potatoes.'
    ],
    equipment: ['Mixing bowl', 'Large frying pan'],
    tags: ['dinner', 'family', 'budget']
  },
  {
    slug: 'chicken-enchiladas',
    title: 'Chicken Enchiladas',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Rolled tortillas filled with chicken, beans and corn, baked with sauce and cheese.',
    prepTime: 10,
    cookTime: 20,
    baseServings: 4,
    prices: [3.0, 1.0, 0.5, 1.0, 2.4, 1.5, 1.8, 0.15],
    ingredients: [
      [2, 'cups', 'cooked chicken', 'shredded'],
      [1, 'can', 'black beans', 'drained and rinsed'],
      [1, 'cup', 'frozen corn'],
      [1, 'cup', 'salsa'],
      [2, 'cups', 'cheddar cheese', 'grated'],
      [8, '', 'flour tortillas'],
      [1, 'can', 'enchilada sauce', 'about 400 g'],
      [1, 'tbsp', 'olive oil']
    ],
    steps: [
      'Heat the oven to 190°C. Lightly oil a baking dish with the olive oil.',
      'Mix the chicken, beans, corn, salsa and half the cheese in a bowl.',
      'Spoon the mix down the middle of each tortilla. Roll them up and put them side by side in the dish.',
      'Pour the enchilada sauce over the tortillas and sprinkle the rest of the cheese on top.',
      'Bake for 20 minutes, until the sauce bubbles and the cheese is golden. Serve warm.'
    ],
    equipment: ['Mixing bowl', 'Baking dish', 'Spoon'],
    tags: ['dinner', 'family']
  },
  {
    slug: 'black-bean-burgers',
    title: 'Black Bean Burgers',
    type: 'Main dishes',
    category: 'dinner',
    description: 'Hearty bean patties with cumin and paprika, fried until crisp and served in buns.',
    prepTime: 15,
    cookTime: 12,
    baseServings: 4,
    prices: [2.0, 0.3, 0.25, 0.2, 0.1, 0.05, 0.05, 0.3, 1.2, 0, 0.02],
    ingredients: [
      [2, 'cans', 'black beans', 'drained and rinsed'],
      [0.5, 'cup', 'breadcrumbs'],
      [1, '', 'egg'],
      [0.5, '', 'onion', 'finely chopped'],
      [2, 'cloves', 'garlic', 'crushed'],
      [1, 'tsp', 'ground cumin'],
      [1, 'tsp', 'smoked paprika'],
      [2, 'tbsp', 'olive oil'],
      [4, '', 'burger buns', 'to serve'],
      [null, '', 'salt', 'a pinch'],
      [null, '', 'black pepper', 'a pinch']
    ],
    steps: [
      'Mash the beans in a bowl with a fork, leaving a few soft pieces.',
      'Add the breadcrumbs, egg, onion, garlic, cumin, paprika, salt and pepper. Mix well, then shape into 4 patties.',
      'Heat the oil in a large frying pan over medium heat. Cook the patties for 4 to 5 minutes on each side, until golden and firm.',
      'Toast the buns if you like. Put a patty in each bun and serve with your favorite toppings.'
    ],
    equipment: ['Mixing bowl', 'Fork', 'Frying pan'],
    tags: ['dinner', 'vegetarian', 'budget']
  },
  {
    slug: 'simple-fish-pie',
    title: 'Simple Fish Pie',
    type: 'Main dishes',
    category: 'dinner',
    description: 'White fish and peas in a creamy sauce under a mashed potato crust.',
    prepTime: 15,
    cookTime: 35,
    baseServings: 4,
    prices: [5.0, 1.6, 0.3, 0.4, 0.6, 0.02, 0.2, 0.05, 0, 0.02],
    ingredients: [
      [500, 'g', 'white fish fillets', 'cut into large chunks'],
      [4, '', 'large potatoes', 'peeled and cut into chunks'],
      [2, 'tbsp', 'butter'],
      [1, 'cup', 'milk'],
      [1, 'cup', 'frozen peas'],
      [1, 'tbsp', 'plain flour'],
      [0.5, '', 'onion', 'chopped'],
      [1, 'tsp', 'dried parsley'],
      [null, '', 'salt', 'to taste'],
      [null, '', 'black pepper', 'to taste']
    ],
    steps: [
      'Boil the potatoes in salted water for 15 to 20 minutes, until soft. Drain them and mash with half the butter and 2 tbsp of the milk. Add salt and pepper.',
      'Heat the oven to 200°C. Melt the rest of the butter in a saucepan over medium heat. Cook the onion for 3 minutes.',
      'Stir in the flour and cook for 1 minute. Add the rest of the milk slowly, whisking, until the sauce is smooth and thick.',
      'Add the peas and parsley. Put the fish in a baking dish, pour the sauce over it, then top with the mashed potato.',
      'Bake for 25 minutes, until the top is golden and the filling is hot. Let it rest for 5 minutes before serving.'
    ],
    equipment: ['Large pot', 'Saucepan', 'Baking dish', 'Potato masher', 'Whisk'],
    tags: ['dinner', 'family']
  }
];

export default mainsTwo;
