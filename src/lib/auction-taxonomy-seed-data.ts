/** Seed nodes for AuctionCategoryNode (upserted on first taxonomy API call). */

export type TaxonomySeedNode = {
  id: string
  parentId: string | null
  slug: string
  labelHu: string
  labelEn: string
  labelDe: string
  labelRo: string
  sizeProfile?: string
  sortOrder: number
}

export const AUCTION_TAXONOMY_SEED: TaxonomySeedNode[] = [
  { id: 'root_women', parentId: null, slug: 'women_fashion', labelHu: 'Női divat', labelEn: "Women's fashion", labelDe: 'Damenmode', labelRo: 'Modă femei', sortOrder: 10 },
  { id: 'root_men', parentId: null, slug: 'men_fashion', labelHu: 'Férfi divat', labelEn: "Men's fashion", labelDe: 'Herrenmode', labelRo: 'Modă bărbați', sortOrder: 20 },
  { id: 'root_kids', parentId: null, slug: 'kids_fashion', labelHu: 'Gyerekdivat', labelEn: "Kids' fashion", labelDe: 'Kindermode', labelRo: 'Modă copii', sizeProfile: 'kids', sortOrder: 30 },
  { id: 'root_electronics', parentId: null, slug: 'electronics', labelHu: 'Elektronika', labelEn: 'Electronics', labelDe: 'Elektronik', labelRo: 'Electronică', sizeProfile: 'none', sortOrder: 40 },
  { id: 'root_home', parentId: null, slug: 'home_garden', labelHu: 'Otthon és kert', labelEn: 'Home & garden', labelDe: 'Haus & Garten', labelRo: 'Casă și grădină', sizeProfile: 'none', sortOrder: 50 },
  { id: 'root_sports', parentId: null, slug: 'sports', labelHu: 'Sport', labelEn: 'Sports', labelDe: 'Sport', labelRo: 'Sport', sortOrder: 60 },
  { id: 'root_beauty', parentId: null, slug: 'beauty', labelHu: 'Szépségápolás', labelEn: 'Beauty', labelDe: 'Schönheit', labelRo: 'Îngrijire', sizeProfile: 'none', sortOrder: 70 },
  { id: 'root_toys', parentId: null, slug: 'toys', labelHu: 'Játékok', labelEn: 'Toys', labelDe: 'Spielzeug', labelRo: 'Jucării', sizeProfile: 'none', sortOrder: 80 },
  { id: 'root_tools', parentId: null, slug: 'tools', labelHu: 'Szerszámok', labelEn: 'Tools', labelDe: 'Werkzeuge', labelRo: 'Unelte', sizeProfile: 'none', sortOrder: 90 },
  { id: 'root_hobby', parentId: null, slug: 'hobby', labelHu: 'Hobbi és gyűjtemények', labelEn: 'Hobby & collectibles', labelDe: 'Hobby', labelRo: 'Hobby', sizeProfile: 'none', sortOrder: 100 },
  { id: 'root_auto', parentId: null, slug: 'auto', labelHu: 'Autó és motor', labelEn: 'Car & motor', labelDe: 'Auto & Motor', labelRo: 'Auto', sizeProfile: 'none', sortOrder: 110 },
  { id: 'root_pets', parentId: null, slug: 'pets', labelHu: 'Állattartás', labelEn: 'Pets', labelDe: 'Haustiere', labelRo: 'Animale', sizeProfile: 'none', sortOrder: 120 },
  { id: 'root_other', parentId: null, slug: 'other', labelHu: 'Egyéb', labelEn: 'Other', labelDe: 'Sonstiges', labelRo: 'Altele', sizeProfile: 'none', sortOrder: 130 },

  { id: 'women_clothing', parentId: 'root_women', slug: 'clothing', labelHu: 'Ruházat', labelEn: 'Clothing', labelDe: 'Kleidung', labelRo: 'Îmbrăcăminte', sizeProfile: 'clothing', sortOrder: 1 },
  { id: 'women_jackets', parentId: 'women_clothing', slug: 'jackets_coats', labelHu: 'Kabátok és dzsekik', labelEn: 'Coats & jackets', labelDe: 'Jacken', labelRo: 'Jachete', sizeProfile: 'clothing', sortOrder: 1 },
  { id: 'leaf_bomber_women', parentId: 'women_jackets', slug: 'bomber_jackets', labelHu: 'Bomberdzsekik', labelEn: 'Bomber jackets', labelDe: 'Bomberjacken', labelRo: 'Jachete bomber', sizeProfile: 'clothing', sortOrder: 1 },
  { id: 'leaf_coat_women', parentId: 'women_jackets', slug: 'coats', labelHu: 'Kabátok', labelEn: 'Coats', labelDe: 'Mäntel', labelRo: 'Paltoane', sizeProfile: 'clothing', sortOrder: 2 },
  { id: 'women_dresses', parentId: 'women_clothing', slug: 'dresses', labelHu: 'Ruhák', labelEn: 'Dresses', labelDe: 'Kleider', labelRo: 'Rochii', sizeProfile: 'clothing', sortOrder: 2 },
  { id: 'women_jeans', parentId: 'women_clothing', slug: 'jeans', labelHu: 'Nadrágok / farmerek', labelEn: 'Jeans & trousers', labelDe: 'Jeans', labelRo: 'Blugi', sizeProfile: 'pants', sortOrder: 3 },
  { id: 'women_shoes', parentId: 'root_women', slug: 'shoes', labelHu: 'Cipők', labelEn: 'Shoes', labelDe: 'Schuhe', labelRo: 'Încălțăminte', sizeProfile: 'shoes', sortOrder: 2 },
  { id: 'women_bags', parentId: 'root_women', slug: 'bags', labelHu: 'Táskák', labelEn: 'Bags', labelDe: 'Taschen', labelRo: 'Genți', sizeProfile: 'none', sortOrder: 3 },

  { id: 'men_clothing', parentId: 'root_men', slug: 'clothing', labelHu: 'Ruházat', labelEn: 'Clothing', labelDe: 'Kleidung', labelRo: 'Îmbrăcăminte', sizeProfile: 'clothing', sortOrder: 1 },
  { id: 'men_jackets', parentId: 'men_clothing', slug: 'jackets', labelHu: 'Dzsekik', labelEn: 'Jackets', labelDe: 'Jacken', labelRo: 'Jachete', sizeProfile: 'clothing', sortOrder: 1 },
  { id: 'men_shoes', parentId: 'root_men', slug: 'shoes', labelHu: 'Cipők', labelEn: 'Shoes', labelDe: 'Schuhe', labelRo: 'Încălțăminte', sizeProfile: 'shoes', sortOrder: 2 },

  { id: 'elec_phones', parentId: 'root_electronics', slug: 'phones', labelHu: 'Telefonok', labelEn: 'Phones', labelDe: 'Telefone', labelRo: 'Telefoane', sizeProfile: 'none', sortOrder: 1 },
  { id: 'elec_laptops', parentId: 'root_electronics', slug: 'laptops', labelHu: 'Laptopok', labelEn: 'Laptops', labelDe: 'Laptops', labelRo: 'Laptopuri', sizeProfile: 'none', sortOrder: 2 },

  { id: 'home_furniture', parentId: 'root_home', slug: 'furniture', labelHu: 'Bútor', labelEn: 'Furniture', labelDe: 'Möbel', labelRo: 'Mobilier', sizeProfile: 'none', sortOrder: 1 },
]

export const AUCTION_BRAND_SEED = [
  'Higgins',
  'Zara',
  'H&M',
  'Reserved',
  'Mango',
  'Nike',
  'Adidas',
  'Puma',
  'Levi\'s',
  'Gucci',
  'Samsung',
  'Apple',
  'Xiaomi',
]