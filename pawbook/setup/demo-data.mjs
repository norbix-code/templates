// The made-up clinic that `npm run seed` writes: staff, owners, pets,
// treatments, products, and the words of visits. Everyone here is invented:
// example.com addresses, 555-01xx phone numbers.

// Staff logins (passwords go to demo-logins.local, never committed).
export const STAFF = [
  {
    "key": "EMMA",
    "first": "Emma",
    "last": "Clarke",
    "email": "emma@pawbook.example.com",
    "role": "Reception"
  },
  {
    "key": "LUCAS",
    "first": "Lucas",
    "last": "van Dijk",
    "email": "lucas@pawbook.example.com",
    "role": "Vet"
  },
  {
    "key": "HANNAH",
    "first": "Hannah",
    "last": "Brooks",
    "email": "hannah@pawbook.example.com",
    "role": "Vet"
  }
];

// Owners; offers = their answer to "may we send you offers?" (6 said no).
export const OWNERS = [
  {
    "first": "Olivia",
    "last": "Bennett",
    "city": "Portland",
    "offers": true
  },
  {
    "first": "James",
    "last": "Whitaker",
    "city": "Bristol",
    "offers": true
  },
  {
    "first": "Sanne",
    "last": "de Vries",
    "city": "Utrecht",
    "offers": false
  },
  {
    "first": "Marcus",
    "last": "Reed",
    "city": "Portland",
    "offers": true
  },
  {
    "first": "Priya",
    "last": "Patel",
    "city": "Leicester",
    "offers": true
  },
  {
    "first": "Daniel",
    "last": "Hughes",
    "city": "Cardiff",
    "offers": false
  },
  {
    "first": "Grace",
    "last": "Mitchell",
    "city": "Seattle",
    "offers": true
  },
  {
    "first": "Thomas",
    "last": "Jansen",
    "city": "Rotterdam",
    "offers": true
  },
  {
    "first": "Amelia",
    "last": "Foster",
    "city": "York",
    "offers": true
  },
  {
    "first": "Noah",
    "last": "Campbell",
    "city": "Boston",
    "offers": false
  },
  {
    "first": "Lotte",
    "last": "Bakker",
    "city": "Haarlem",
    "offers": true
  },
  {
    "first": "William",
    "last": "Harris",
    "city": "Bath",
    "offers": true
  },
  {
    "first": "Chloe",
    "last": "Nguyen",
    "city": "San Diego",
    "offers": true
  },
  {
    "first": "Oliver",
    "last": "Wright",
    "city": "Norwich",
    "offers": false
  },
  {
    "first": "Fleur",
    "last": "Visser",
    "city": "Leiden",
    "offers": true
  },
  {
    "first": "Ethan",
    "last": "Brooks",
    "city": "Denver",
    "offers": true
  },
  {
    "first": "Isla",
    "last": "MacLeod",
    "city": "Edinburgh",
    "offers": true
  },
  {
    "first": "Ruben",
    "last": "Smit",
    "city": "Groningen",
    "offers": false
  },
  {
    "first": "Hannah",
    "last": "Kowalski",
    "city": "Chicago",
    "offers": true
  },
  {
    "first": "George",
    "last": "Turner",
    "city": "Oxford",
    "offers": true
  },
  {
    "first": "Maya",
    "last": "Rodriguez",
    "city": "Austin",
    "offers": true
  },
  {
    "first": "Jack",
    "last": "Robinson",
    "city": "Brighton",
    "offers": false
  },
  {
    "first": "Emma",
    "last": "Mulder",
    "city": "Delft",
    "offers": true
  },
  {
    "first": "Lucy",
    "last": "Carter",
    "city": "Cambridge",
    "offers": true
  },
  {
    "first": "Ben",
    "last": "Okafor",
    "city": "Manchester",
    "offers": true
  }
];

// What a vet can give or do; a vaccine repeats after repeat_months.
export const TREATMENTS = [
  {
    "name": "DHPP vaccine",
    "kind": "vaccine",
    "species": [
      "dog"
    ],
    "repeat_months": 12
  },
  {
    "name": "Rabies vaccine",
    "kind": "vaccine",
    "species": [
      "dog",
      "cat"
    ],
    "repeat_months": 36
  },
  {
    "name": "Kennel cough vaccine",
    "kind": "vaccine",
    "species": [
      "dog"
    ],
    "repeat_months": 12
  },
  {
    "name": "Leptospirosis vaccine",
    "kind": "vaccine",
    "species": [
      "dog"
    ],
    "repeat_months": 12
  },
  {
    "name": "FVRCP vaccine",
    "kind": "vaccine",
    "species": [
      "cat"
    ],
    "repeat_months": 12
  },
  {
    "name": "RHDV2 vaccine",
    "kind": "vaccine",
    "species": [
      "rabbit"
    ],
    "repeat_months": 12
  },
  {
    "name": "Myxomatosis vaccine",
    "kind": "vaccine",
    "species": [
      "rabbit"
    ],
    "repeat_months": 12
  },
  {
    "name": "Deworming",
    "kind": "medicine",
    "species": [
      "dog",
      "cat",
      "rabbit"
    ],
    "repeat_months": 3
  },
  {
    "name": "Flea and tick treatment",
    "kind": "medicine",
    "species": [
      "dog",
      "cat"
    ],
    "repeat_months": 1
  },
  {
    "name": "Annual health check",
    "kind": "check",
    "species": [
      "dog",
      "cat",
      "rabbit"
    ],
    "repeat_months": 12
  },
  {
    "name": "Dental cleaning",
    "kind": "procedure",
    "species": [
      "dog",
      "cat"
    ],
    "repeat_months": 0
  },
  {
    "name": "Blood test",
    "kind": "test",
    "species": [
      "dog",
      "cat",
      "rabbit"
    ],
    "repeat_months": 0
  },
  {
    "name": "Nail trim",
    "kind": "procedure",
    "species": [
      "dog",
      "cat",
      "rabbit"
    ],
    "repeat_months": 0
  },
  {
    "name": "Skin scraping",
    "kind": "test",
    "species": [
      "dog",
      "cat"
    ],
    "repeat_months": 0
  },
  {
    "name": "Weight check",
    "kind": "check",
    "species": [
      "dog",
      "cat",
      "rabbit"
    ],
    "repeat_months": 0
  }
];

// What the clinic sells; offers go to owners of pets with a matching need.
export const PRODUCTS = [
  {
    "name": "Gentle Tummy dry food",
    "kind": "food",
    "species": [
      "dog",
      "cat"
    ],
    "for_conditions": [
      "sensitive_stomach"
    ],
    "price": 34.9,
    "days_in_stock": 2,
    "description": "A new dry food made for pets with a sensitive stomach: one protein, easy to digest. 2 kg bag."
  },
  {
    "name": "Skin & Coat omega oil",
    "kind": "supplement",
    "species": [
      "dog",
      "cat"
    ],
    "for_conditions": [
      "skin_allergy"
    ],
    "price": 21.5,
    "days_in_stock": 60,
    "description": "Fish oil drops for the daily bowl."
  },
  {
    "name": "Easy Joints chews",
    "kind": "supplement",
    "species": [
      "dog"
    ],
    "for_conditions": [
      "joint_care",
      "senior"
    ],
    "price": 27.0,
    "days_in_stock": 120,
    "description": "Soft chews with glucosamine for older or very active dogs."
  },
  {
    "name": "Fresh Smile dental chews",
    "kind": "care",
    "species": [
      "dog",
      "cat"
    ],
    "for_conditions": [
      "dental_care"
    ],
    "price": 12.9,
    "days_in_stock": 200,
    "description": "Daily chews that help keep teeth clean between dental checks."
  },
  {
    "name": "Light & Lively food",
    "kind": "food",
    "species": [
      "dog",
      "cat"
    ],
    "for_conditions": [
      "weight_control"
    ],
    "price": 31.0,
    "days_in_stock": 90,
    "description": "A lighter dry food for pets that should lose a little weight."
  }
];

// Pets: owner = index in OWNERS. The first one, Bella, is the pet of the video.
export const PETS = [
  {
    "owner": 0,
    "name": "Bella",
    "species": "dog",
    "breed": "Beagle",
    "sex": "female",
    "age": 4,
    "color": "tricolour",
    "needs": [
      "sensitive_stomach"
    ],
    "allergies": [
      "chicken"
    ]
  },
  {
    "owner": 0,
    "name": "Milo",
    "species": "cat",
    "breed": "British Shorthair",
    "sex": "male",
    "age": 7,
    "color": "blue",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 1,
    "name": "Rocky",
    "species": "dog",
    "breed": "Boxer",
    "sex": "male",
    "age": 9,
    "color": "fawn",
    "needs": [
      "joint_care",
      "senior"
    ],
    "allergies": []
  },
  {
    "owner": 2,
    "name": "Pip",
    "species": "rabbit",
    "breed": "Netherland Dwarf",
    "sex": "female",
    "age": 2,
    "color": "grey",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 2,
    "name": "Luna",
    "species": "cat",
    "breed": "Domestic shorthair",
    "sex": "female",
    "age": 5,
    "color": "black",
    "needs": [
      "sensitive_stomach"
    ],
    "allergies": []
  },
  {
    "owner": 3,
    "name": "Max",
    "species": "dog",
    "breed": "Labrador Retriever",
    "sex": "male",
    "age": 6,
    "color": "yellow",
    "needs": [
      "weight_control"
    ],
    "allergies": []
  },
  {
    "owner": 4,
    "name": "Coco",
    "species": "dog",
    "breed": "Cavapoo",
    "sex": "female",
    "age": 3,
    "color": "apricot",
    "needs": [
      "sensitive_stomach"
    ],
    "allergies": [
      "beef"
    ]
  },
  {
    "owner": 5,
    "name": "Simba",
    "species": "cat",
    "breed": "Maine Coon",
    "sex": "male",
    "age": 4,
    "color": "red tabby",
    "needs": [
      "sensitive_stomach"
    ],
    "allergies": []
  },
  {
    "owner": 6,
    "name": "Daisy",
    "species": "dog",
    "breed": "Golden Retriever",
    "sex": "female",
    "age": 11,
    "color": "golden",
    "needs": [
      "joint_care",
      "senior"
    ],
    "allergies": []
  },
  {
    "owner": 6,
    "name": "Oscar",
    "species": "cat",
    "breed": "Siamese",
    "sex": "male",
    "age": 8,
    "color": "seal point",
    "needs": [
      "dental_care"
    ],
    "allergies": []
  },
  {
    "owner": 7,
    "name": "Bram",
    "species": "dog",
    "breed": "Dutch Shepherd",
    "sex": "male",
    "age": 5,
    "color": "brindle",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 8,
    "name": "Rosie",
    "species": "dog",
    "breed": "Cocker Spaniel",
    "sex": "female",
    "age": 6,
    "color": "golden",
    "needs": [
      "skin_allergy"
    ],
    "allergies": [
      "grass pollen"
    ]
  },
  {
    "owner": 9,
    "name": "Teddy",
    "species": "dog",
    "breed": "Shih Tzu",
    "sex": "male",
    "age": 10,
    "color": "white and gold",
    "needs": [
      "dental_care",
      "senior"
    ],
    "allergies": []
  },
  {
    "owner": 10,
    "name": "Mochi",
    "species": "cat",
    "breed": "Ragdoll",
    "sex": "female",
    "age": 3,
    "color": "blue point",
    "needs": [
      "sensitive_stomach"
    ],
    "allergies": []
  },
  {
    "owner": 10,
    "name": "Snuffel",
    "species": "rabbit",
    "breed": "Holland Lop",
    "sex": "male",
    "age": 4,
    "color": "orange",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 11,
    "name": "Charlie",
    "species": "dog",
    "breed": "Border Collie",
    "sex": "male",
    "age": 7,
    "color": "black and white",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 12,
    "name": "Kiwi",
    "species": "cat",
    "breed": "Bengal",
    "sex": "female",
    "age": 2,
    "color": "spotted brown",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 12,
    "name": "Nala",
    "species": "dog",
    "breed": "French Bulldog",
    "sex": "female",
    "age": 4,
    "color": "cream",
    "needs": [
      "skin_allergy",
      "sensitive_stomach"
    ],
    "allergies": [
      "chicken"
    ]
  },
  {
    "owner": 13,
    "name": "Buster",
    "species": "dog",
    "breed": "Staffordshire Bull Terrier",
    "sex": "male",
    "age": 8,
    "color": "brindle",
    "needs": [
      "weight_control"
    ],
    "allergies": []
  },
  {
    "owner": 14,
    "name": "Saar",
    "species": "cat",
    "breed": "Norwegian Forest Cat",
    "sex": "female",
    "age": 6,
    "color": "silver tabby",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 15,
    "name": "Bear",
    "species": "dog",
    "breed": "Bernese Mountain Dog",
    "sex": "male",
    "age": 5,
    "color": "tricolour",
    "needs": [
      "joint_care"
    ],
    "allergies": []
  },
  {
    "owner": 15,
    "name": "Willow",
    "species": "cat",
    "breed": "Domestic longhair",
    "sex": "female",
    "age": 12,
    "color": "tortoiseshell",
    "needs": [
      "kidney_care",
      "senior"
    ],
    "allergies": []
  },
  {
    "owner": 16,
    "name": "Hamish",
    "species": "dog",
    "breed": "Scottish Terrier",
    "sex": "male",
    "age": 9,
    "color": "black",
    "needs": [
      "skin_allergy"
    ],
    "allergies": []
  },
  {
    "owner": 17,
    "name": "Joep",
    "species": "dog",
    "breed": "Kooikerhondje",
    "sex": "male",
    "age": 3,
    "color": "orange and white",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 17,
    "name": "Poes",
    "species": "cat",
    "breed": "Domestic shorthair",
    "sex": "female",
    "age": 14,
    "color": "ginger",
    "needs": [
      "kidney_care",
      "senior"
    ],
    "allergies": []
  },
  {
    "owner": 18,
    "name": "Pierogi",
    "species": "dog",
    "breed": "Dachshund",
    "sex": "male",
    "age": 6,
    "color": "red",
    "needs": [
      "weight_control"
    ],
    "allergies": []
  },
  {
    "owner": 19,
    "name": "Biscuit",
    "species": "dog",
    "breed": "Jack Russell Terrier",
    "sex": "female",
    "age": 5,
    "color": "white and tan",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 19,
    "name": "Earl",
    "species": "cat",
    "breed": "Persian",
    "sex": "male",
    "age": 9,
    "color": "cream",
    "needs": [
      "dental_care"
    ],
    "allergies": []
  },
  {
    "owner": 20,
    "name": "Lola",
    "species": "dog",
    "breed": "Chihuahua",
    "sex": "female",
    "age": 7,
    "color": "fawn",
    "needs": [
      "dental_care"
    ],
    "allergies": []
  },
  {
    "owner": 20,
    "name": "Churro",
    "species": "cat",
    "breed": "Abyssinian",
    "sex": "male",
    "age": 3,
    "color": "ruddy",
    "needs": [
      "sensitive_stomach"
    ],
    "allergies": []
  },
  {
    "owner": 21,
    "name": "Murphy",
    "species": "dog",
    "breed": "Irish Setter",
    "sex": "male",
    "age": 4,
    "color": "mahogany",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 22,
    "name": "Fien",
    "species": "cat",
    "breed": "Domestic shorthair",
    "sex": "female",
    "age": 1,
    "color": "black and white",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 22,
    "name": "Dropje",
    "species": "rabbit",
    "breed": "Lionhead",
    "sex": "female",
    "age": 3,
    "color": "black",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 23,
    "name": "Poppy",
    "species": "dog",
    "breed": "Whippet",
    "sex": "female",
    "age": 6,
    "color": "blue fawn",
    "needs": [
      "sensitive_stomach"
    ],
    "allergies": []
  },
  {
    "owner": 23,
    "name": "Tigger",
    "species": "cat",
    "breed": "Domestic shorthair",
    "sex": "male",
    "age": 10,
    "color": "orange tabby",
    "needs": [
      "weight_control"
    ],
    "allergies": []
  },
  {
    "owner": 24,
    "name": "Zeus",
    "species": "dog",
    "breed": "German Shepherd",
    "sex": "male",
    "age": 8,
    "color": "black and tan",
    "needs": [
      "joint_care"
    ],
    "allergies": []
  },
  {
    "owner": 24,
    "name": "Pepper",
    "species": "cat",
    "breed": "Domestic shorthair",
    "sex": "female",
    "age": 2,
    "color": "grey tabby",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 5,
    "name": "Archie",
    "species": "dog",
    "breed": "Pug",
    "sex": "male",
    "age": 5,
    "color": "fawn",
    "needs": [
      "weight_control"
    ],
    "allergies": []
  },
  {
    "owner": 11,
    "name": "Maple",
    "species": "cat",
    "breed": "Scottish Fold",
    "sex": "female",
    "age": 4,
    "color": "cream",
    "needs": [],
    "allergies": []
  },
  {
    "owner": 3,
    "name": "Ziggy",
    "species": "cat",
    "breed": "Sphynx",
    "sex": "male",
    "age": 3,
    "color": "pink",
    "needs": [
      "skin_allergy"
    ],
    "allergies": []
  }
];

// Reasons for a visit.
export const REASONS = {
  "check": [
    "Annual check-up",
    "Weight check",
    "Follow-up check"
  ],
  "sick": [
    "Limping on the front leg",
    "Upset stomach for two days",
    "Scratching a lot",
    "Ear infection",
    "Not eating well",
    "Eye discharge",
    "Small cut on the paw"
  ]
};

// The vet's note for each reason.
export const NOTES = {
  "Annual check-up": "Healthy and alert. Heart and lungs clear, teeth fine. Weight stable.",
  "Weight check": "Weight down a little since last time. Keep the same portions and walks.",
  "Follow-up check": "Doing well, the earlier problem has cleared up.",
  "Limping on the front leg": "Mild sprain, no fracture felt. Rest for a week, short walks only.",
  "Upset stomach for two days": "Mild gastritis. Bland food for three days, plenty of water.",
  "Scratching a lot": "Fleas found. Flea treatment given, treat the home and other pets too.",
  "Ear infection": "Left ear red and itchy. Ear drops for 7 days, check again after.",
  "Not eating well": "Tooth sore on the left side. Booked for a dental cleaning.",
  "Eye discharge": "Mild conjunctivitis. Eye drops twice a day for 5 days.",
  "Small cut on the paw": "Cleaned and dressed. Keep it dry, change the dressing in two days.",
  "Vaccination": "Vaccine given, no reaction. Next one booked in the reminders.",
  "Dental cleaning": "Teeth cleaned under light sedation, one loose tooth removed. Soft food for two days."
};

