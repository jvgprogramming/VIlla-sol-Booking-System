export const resort = {
  name: "Villa Sol",
  category: "Private Resort",
  location: "Tagaytay, Cavite",
  cover: { src: "/images/villa-sol.webp", alt: "Villa Sol’s pool and sun terrace overlooking the Tagaytay hills" },
  gallery: [
    { src: "/images/lounge.webp", alt: "Sunlit open-air lounge beside the infinity pool" },
    { src: "/images/dusk.webp", alt: "The villa and pool overlooking the lake at dusk" },
  ],
  referencePrefix: "VS",
  timeZone: "Asia/Manila",
  colors: { forest: "#096F70", sand: "#77DED5", ivory: "#F2F4F7" },
  capacity: { included: 20, maximum: 30 },
  amenities: ["Swimming pool", "Kitchen", "Videoke", "Parking", "Wi-Fi"],
  packages: [
    { key: "day", name: "Day Tour", start: "08:00", end: "17:00", nights: 0, rate: 1450000 },
    { key: "overnight", name: "Overnight", start: "19:00", end: "07:00", nights: 1, rate: 1850000 },
    { key: "full", name: "22-Hour Stay", start: "14:00", end: "12:00", nights: 1, rate: 2200000 },
  ],
  // All rates are in PHP centavos.
  addons: {
    extraGuest: { rate: 35000 },
    mattress: { rate: 50000, max: 5 },
    videoke: { rate: 100000, max: 1 },
    grill: { rate: 50000, max: 1 },
  },
} as const;
