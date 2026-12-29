export type SupplierId = 'A' | 'B';

export interface Hotel {
  hotelId: string;
  name: string;
  price: number;
}

interface CatalogEntry {
  hotelId: string;
  name: string;
  pricePerNight: number;
}

const h = (hotelId: string, name: string, pricePerNight: number): CatalogEntry => ({ hotelId, name, pricePerNight });

// Fictional hotels, INR per night. The comment on each city says which comparison it demonstrates.
const catalog: Record<string, Record<SupplierId, CatalogEntry[]>> = {
  paris: { // A cheaper
    A: [h('PAR-1', 'Seine View Hotel', 4200), h('PAR-2', 'Montmartre Inn', 5600), h('PAR-3', 'Louvre Garden Suites', 9800)],
    B: [h('PAR-1', 'Seine View Hotel', 4800), h('PAR-4', 'Latin Quarter Rooms', 5100)],
  },
  london: { // B cheaper
    A: [h('LON-1', 'Thames Bridge Hotel', 6100), h('LON-2', 'Camden Lodge', 7400)],
    B: [h('LON-1', 'Thames Bridge Hotel', 6400), h('LON-3', 'Soho Square Hotel', 5500)],
  },
  rome: { // same cheapest price
    A: [h('ROM-1', 'Colosseum Stay', 3900), h('ROM-2', 'Trevi Corner Hotel', 5200)],
    B: [h('ROM-3', 'Pantheon Residence', 3900), h('ROM-2', 'Trevi Corner Hotel', 5000)],
  },
  delhi: { // A cheaper
    A: [h('DEL-1', 'Connaught Circle Residency', 3800), h('DEL-2', 'Lodhi Road Suites', 5200)],
    B: [h('DEL-1', 'Connaught Circle Residency', 4100), h('DEL-3', 'Karol Bagh Comfort Inn', 4300)],
  },
  gurgaon: { // B cheaper
    A: [h('GUR-1', 'Cyber Hub Business Hotel', 5600), h('GUR-2', 'Golf Course Road Stay', 6900)],
    B: [h('GUR-1', 'Cyber Hub Business Hotel', 5900), h('GUR-3', 'Sohna Road Suites', 4800)],
  },
  pune: { // A cheaper
    A: [h('PUN-1', 'Koregaon Park Inn', 3400), h('PUN-2', 'Shivaji Nagar Residency', 4100)],
    B: [h('PUN-1', 'Koregaon Park Inn', 3600), h('PUN-3', 'Hinjewadi Tech Stay', 3900)],
  },
  bengaluru: { // same cheapest price
    A: [h('BLR-1', 'MG Road Grand', 4500), h('BLR-2', 'Indiranagar Suites', 5800)],
    B: [h('BLR-3', 'Whitefield Residency', 4500), h('BLR-1', 'MG Road Grand', 4700)],
  },
  shimla: { // B cheaper
    A: [h('SHI-1', 'Mall Road Heritage', 4900), h('SHI-2', 'Jakhu Hill Cottage', 6200)],
    B: [h('SHI-1', 'Mall Road Heritage', 5200), h('SHI-3', 'Kufri Valley View', 4400)],
  },
  goa: { // same cheapest price
    A: [h('GOA-1', 'Calangute Beach Resort', 6500), h('GOA-2', 'Panjim Riverside Inn', 4200)],
    B: [h('GOA-3', 'Baga Sands Retreat', 4200), h('GOA-1', 'Calangute Beach Resort', 6800)],
  },
  manali: { // A cheaper
    A: [h('MAN-1', 'Old Manali Woods', 3200), h('MAN-2', 'Solang Snow Lodge', 4600)],
    B: [h('MAN-1', 'Old Manali Woods', 3500), h('MAN-3', 'Hadimba Pine Cottage', 3700)],
  },
  mussoorie: { // B cheaper
    A: [h('MUS-1', "Camel's Back Retreat", 4800)],
    B: [h('MUS-1', "Camel's Back Retreat", 5000), h('MUS-2', 'Kempty Falls View', 4100)],
  },
  rishikesh: { // A cheaper
    A: [h('RIS-1', 'Ganga View Stay', 2200), h('RIS-2', 'Laxman Jhula Riverside', 3100)],
    B: [h('RIS-1', 'Ganga View Stay', 2500), h('RIS-3', 'Tapovan Yoga Retreat', 2800)],
  },
  haridwar: { // B cheaper
    A: [h('HAR-1', 'Har Ki Pauri Residency', 2600)],
    B: [h('HAR-1', 'Har Ki Pauri Residency', 2700), h('HAR-2', 'Ganga Ghat Inn', 2100)],
  },
  mandi: { // A cheaper
    A: [h('MND-1', 'Beas Riverside Lodge', 1900)],
    B: [h('MND-1', 'Beas Riverside Lodge', 2300), h('MND-2', 'Rewalsar Lake Inn', 2400)],
  },
  varanasi: { // same cheapest price
    A: [h('VNS-1', 'Dashashwamedh Ghat Stay', 2800), h('VNS-2', 'Assi Ghat Heritage', 3600)],
    B: [h('VNS-3', 'Sarnath Garden Inn', 2800), h('VNS-1', 'Dashashwamedh Ghat Stay', 3000)],
  },
  lucknow: { // B cheaper
    A: [h('LKO-1', 'Hazratganj Residency', 3300), h('LKO-2', 'Gomti Nagar Suites', 4000)],
    B: [h('LKO-1', 'Hazratganj Residency', 3500), h('LKO-3', 'Nawab Heritage House', 2900)],
  },
  ooty: { // A cheaper
    A: [h('OOT-1', 'Nilgiri Tea Estate Stay', 3700), h('OOT-2', 'Ooty Lake View', 4500)],
    B: [h('OOT-1', 'Nilgiri Tea Estate Stay', 4000), h('OOT-3', 'Doddabetta Hill Inn', 4200)],
  },
  shoja: { // only Supplier A has hotels (B returns empty)
    A: [h('SHO-1', 'Jalori Pass Cottage', 2700), h('SHO-2', 'Seraj Valley Homestay', 3200)],
    B: [],
  },
  mumbai: { // B cheaper
    A: [h('MUM-1', 'Marine Drive Sea View', 8200), h('MUM-2', 'Bandra Bay Hotel', 7600)],
    B: [h('MUM-1', 'Marine Drive Sea View', 8000), h('MUM-3', 'Juhu Beach Residency', 6900)],
  },
  chennai: { // A cheaper
    A: [h('CHE-1', 'Marina Beach Inn', 3600), h('CHE-2', 'T Nagar Comfort', 4200)],
    B: [h('CHE-1', 'Marina Beach Inn', 3900), h('CHE-3', 'Besant Nagar Suites', 4300)],
  },
  amritsar: { // B cheaper
    A: [h('AMR-1', 'Heritage Street Inn', 3100)],
    B: [h('AMR-1', 'Heritage Street Inn', 3300), h('AMR-2', 'Ranjit Avenue Residency', 2700)],
  },
  nainital: { // A cheaper
    A: [h('NAI-1', 'Naini Lake Retreat', 4300), h('NAI-2', 'Mall Road Hill Stay', 5100)],
    B: [h('NAI-1', 'Naini Lake Retreat', 4600), h('NAI-3', 'Snow View Cottage', 4700)],
  },
  kashmir: { // only Supplier B has hotels (A returns empty)
    A: [],
    B: [h('KAS-1', 'Dal Lake Houseboat', 5400), h('KAS-2', 'Gulmarg Meadow Lodge', 6300)],
  },
  jammu: { // same cheapest price
    A: [h('JAM-1', 'Raghunath Bazaar Inn', 2500)],
    B: [h('JAM-2', 'Tawi Riverside Hotel', 2500)],
  },
  katra: { // B cheaper
    A: [h('KAT-1', 'Vaishno Devi Base Camp Stay', 2400)],
    B: [h('KAT-1', 'Vaishno Devi Base Camp Stay', 2600), h('KAT-2', 'Trikuta Hills Residency', 2000)],
  },
};

// Other common spellings people type for the same city.
const aliases: Record<string, string> = {
  'new delhi': 'delhi',
  gurugram: 'gurgaon',
  bangalore: 'bengaluru',
  banglore: 'bengaluru',
  bombay: 'mumbai',
  madras: 'chennai',
  varnasi: 'varanasi',
  benares: 'varanasi',
  banaras: 'varanasi',
  mussorie: 'mussoorie',
  nanital: 'nainital',
  srinagar: 'kashmir',
};

export function countNights(checkIn: string, checkOut: string): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const nights = Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / msPerDay);
  // The backend validates dates; this guard only keeps the mock from returning nonsense prices.
  return Number.isFinite(nights) && nights > 0 ? nights : 1;
}

/** Hotels for a city with the total price for the stay. Unknown cities return an empty list. */
export function findHotels(supplier: SupplierId, city: string, nights: number): Hotel[] {
  const typed = city.trim().toLowerCase();
  const entries = catalog[aliases[typed] ?? typed]?.[supplier] ?? [];
  return entries.map((entry) => ({
    hotelId: entry.hotelId,
    name: entry.name,
    price: entry.pricePerNight * nights,
  }));
}
