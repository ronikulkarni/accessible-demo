// Accessibility place categories with priority, color, and emoji icons.

export const CATEGORIES = [
    {
      priority: 1,
      label: "Essential",
      color: "#E5534B",
      icon: "🩺",
      description:
        "Critical locations that must always be accessible for safety, health, and daily independence.",
      examples: [
        { type: "Hospital", emoji: "🏥" },
        { type: "Clinic", emoji: "🩹" },
        { type: "Pharmacy", emoji: "💊" },
        { type: "Government Office", emoji: "🏛️" },
        { type: "Transit Station", emoji: "🚉" },
        { type: "Airport", emoji: "✈️" },
        { type: "Supermarket", emoji: "🛒" },
        { type: "Library", emoji: "📚" },
        { type: "School", emoji: "🏫" },
        { type: "University", emoji: "🎓" }
      ],
      recommended_accessibility: [
        "Step-free entrance",
        "Elevator access",
        "Accessible restroom",
        "Automatic doors",
        "Wide aisles and doors",
        "Visual and tactile signage"
      ]
    },
    {
      priority: 2,
      label: "Important",
      color: "#F1A208",
      icon: "🏙️",
      description:
        "Places used frequently for community, social, or business purposes. Accessibility ensures inclusion.",
      examples: [
        { type: "Restaurant", emoji: "🍽️" },
        { type: "Café", emoji: "☕" },
        { type: "Hotel", emoji: "🏨" },
        { type: "Office Building", emoji: "🏢" },
        { type: "Park", emoji: "🌳" },
        { type: "Recreation Center", emoji: "🤸" },
        { type: "Shopping Mall", emoji: "🛍️" },
        { type: "Retail Store", emoji: "🏪" },
        { type: "Place of Worship", emoji: "⛪" }
      ],
      recommended_accessibility: [
        "Ramp or step-free entry",
        "Accessible restroom",
        "Elevator or lift (if multi-floor)",
        "Wide table spacing / aisles",
        "Signage for accessible entrances"
      ]
    },
    {
      priority: 3,
      label: "Optional",
      color: "#9B59B6",
      icon: "🎭",
      description:
        "Occasional or leisure-use locations where accessibility enhances participation but is less critical daily.",
      examples: [
        { type: "Museum", emoji: "🏛️" },
        { type: "Theater", emoji: "🎭" },
        { type: "Stadium", emoji: "🏟️" },
        { type: "Tourist Attraction", emoji: "📸" },
        { type: "Rest Area", emoji: "🅿️" },
        { type: "Residential Complex", emoji: "🏘️" },
        { type: "Community Hall", emoji: "🏠" }
      ],
      recommended_accessibility: [
        "Accessible seating",
        "Ramps or lifts to viewing areas",
        "Accessible restroom",
        "Curb cuts and parking access"
      ]
    }
  ];
  
  export const CATEGORY_BY_TYPE = Object.fromEntries(
    CATEGORIES.flatMap(cat =>
      cat.examples.map(e => [e.type.toLowerCase(), { ...cat, example: e }])
    )
  );
  
  export function getCategoryByType(type = "") {
    return CATEGORY_BY_TYPE[type.toLowerCase()] || null;
  }
  
  export function getPriorityColor(priority) {
    const cat = CATEGORIES.find(c => c.priority === priority);
    return cat ? cat.color : "#9fb3c8";
  }
  
  export function sortByPriority(places = []) {
    return [...places].sort((a, b) => {
      const pa = getCategoryByType(a.category)?.priority || 99;
      const pb = getCategoryByType(b.category)?.priority || 99;
      return pa - pb;
    });
  }
  