import BabyCareIcon from '../assets/icons/Baby_Care.png';
import BeautyWellnessIcon from '../assets/icons/Beauty_Wellness.png';
import DairyBakeryIcon from '../assets/icons/Dairy_Bakery.png';
import DryFruitsIconAll from '../assets/icons/Dry_Fruits.png';
import ElectronicsIconAll from '../assets/icons/Electronics.png';
import FruitsIconAll from '../assets/icons/Fruits.png';
import HomeKitchenIcon from '../assets/icons/Home_Kitchen.png';
import HouseholdIcon from '../assets/icons/Household.png';
import PersonalCareIcon from '../assets/icons/Personal_Care.png';
import PetCareIcon from '../assets/icons/Pet_Care.png';
import SnacksDrinksIcon from '../assets/icons/Snacks_Drinks.png';
import VegetablesIconAll from '../assets/icons/Vegetables.png';
import VegetablesIcon from '../assets/icons2/Vegetables.png';
import FruitsIcon from '../assets/icons2/Fruits.png';
import DryFruitsIcon from '../assets/icons2/Dry_Fruits.png';
import ElectronicsIcon from '../assets/icons2/Electronics.png';
export const categories = ['Vegetables', 'Fruits', 'Dry Fruits', 'Electronics'];

 const categoryIcons = {
  All: { icon: 'apps', anim: 'group-hover:rotate-12', color: 'text-blue-600' },
  Vegetables: { icon: 'eco', anim: 'group-hover:animate-bounce', color: 'text-green-600' },
  Fruits: { icon: 'nutrition', anim: 'group-hover:scale-125', color: 'text-orange-500' },
  'Dry Fruits': { icon: 'grain', anim: 'group-hover:rotate-45', color: 'text-amber-700' },
  Electronics: { icon: 'devices', anim: 'group-hover:scale-110', color: 'text-sky-600' },
};
const categoryImages = {
  Vegetables: VegetablesIcon,
  Fruits: FruitsIcon,
  'Dry Fruits': DryFruitsIcon,
  Electronics: ElectronicsIcon,
};
const allCategoryIcons = [
  { name: 'Baby Care', src: BabyCareIcon },
  { name: 'Beauty & Wellness', src: BeautyWellnessIcon },
  { name: 'Dairy & Bakery', src: DairyBakeryIcon },
  { name: 'Dry Fruits', src: DryFruitsIconAll },
  { name: 'Electronics', src: ElectronicsIconAll },
  { name: 'Fruits', src: FruitsIconAll },
  { name: 'Home & Kitchen', src: HomeKitchenIcon },
  { name: 'Household', src: HouseholdIcon },
  { name: 'Personal Care', src: PersonalCareIcon },
  { name: 'Pet Care', src: PetCareIcon },
  { name: 'Snacks & Drinks', src: SnacksDrinksIcon },
  { name: 'Vegetables', src: VegetablesIconAll },
];

  const organicVegetables = [
    {
      id: 1,
      name: "Broccoli",
      price: "₹ 190 Per/ kg",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuAD3-dWghhwRY-0lWkrkmJAhn3shgsr6uuVjHKt01tS3AXKAmNB3_vur8u39ZQbRxcZGBgo9t15vWlYq8IBw7mE4iaBMbEowkWgHYkE3ppjVwpMOLIN09wQHAYU5n2pNwBehsqL9KOqfxl3A9FYMuIkRc9sFGP8gWJuIfO3aSKYYOOqyzfkCQUwGFzv6JSy1bQVCcBFt5uo3tcLqBtzzoYt-2CRxnbYBILPaENsLD9wI_ONBB7msMlq",
      rating: 4,
    },
    {
      id: 2,
      name: "Brinjels",
      price: "₹ 80 Per/ kg",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuBawEO87YSQyw8_cE_n3uBKJYv38JnE-xxCFDZ5oNlVtueUi35uM-3NQdwHHxcMzAZyX3MBnYePAenu77RbiKb_ccDwqF3a3aXDrUz_CwM5Og1gAUR1l8YlCrJEGPRmoxIxWKWgOIsJ22a2n-BYKLkAYjP9WaB3P6zH-XlUR6cvMLCS1YFQz3XTJETDM8AJ6PkArp6b2-vHZLrFDCUJdgSgny50QtomgCak1OIQH2X4i6ARXmivntKY",
      rating: 2,
    },
    {
      id: 3,
      name: "Corriander",
      price: "₹ 70 Per/ kg",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuB950DcJgNltv2dijPCoaLFlBm1NtvmmKr27J-2X-DcOmOahhiAOGpX1d-mxZYmLYjRFIZHDRmE8oZ9x95f0I0mWZRT-ehiVn_nB3oiX7mbJhdY946Ak3zyAs3dONGh9GfwMefrzGEHK67gYx7D8ZeZ7WBOs5D-goJQWCf0829xm2ASkCOBdaRdglFaVn29GP1K6bFV_GYI2nmf2cAwliNk1YyYIvzIkNooP1JJEeZkhjHygiA2y3_K",
      rating: 5,
    },
  ];
  const organicFruits = [
  {
    id: 1,
    name: "Apple",
    price: "₹ 180 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 2,
    name: "Banana",
    price: "₹ 60 Per/ dozen",
    image:
      "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 3,
    name: "Mango",
    price: "₹ 120 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1553279768-865429fa0078?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 4,
    name: "Strawberry",
    price: "₹ 250 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 5,
    name: "Orange",
    price: "₹ 90 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1547514701-42782101795e?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 6,
    name: "Grapes",
    price: "₹ 100 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1537640538966-79f369143f8f?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 7,
    name: "Watermelon",
    price: "₹ 40 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1563114773-84221bd62daa?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 8,
    name: "Pineapple",
    price: "₹ 80 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1550258987-190a2d41a8ba?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 9,
    name: "Pomegranate",
    price: "₹ 160 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1541344999736-83eca272f6fc?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
];
const dryFruits = [
  {
    id: 1,
    name: "Almonds",
    price: "₹ 800 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 2,
    name: "Cashew Nuts",
    price: "₹ 900 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1502825751399-28baa9b81efe?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 3,
    name: "Pistachios",
    price: "₹ 1200 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1608797178974-15b35a64ede9?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 4,
    name: "Walnuts",
    price: "₹ 950 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1573851552153-816d4c7a9e27?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 5,
    name: "Raisins",
    price: "₹ 350 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1596591606975-97ee5cef3a1e?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 6,
    name: "Dates",
    price: "₹ 400 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1565701530102-1ec7f9a4f4e3?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 7,
    name: "Dried Figs",
    price: "₹ 1000 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1604495772376-9657f0035eb5?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 8,
    name: "Dried Apricots",
    price: "₹ 700 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1596591606975-97ee5cef3a1e?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 9,
    name: "Hazelnuts",
    price: "₹ 1100 Per/ kg",
    image:
      "https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
];
const electronics = [
  {
    id: 1,
    name: "Smartphone",
    price: "₹ 14,999 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 2,
    name: "Wireless Headphones",
    price: "₹ 1,999 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 3,
    name: "Smartwatch",
    price: "₹ 2,499 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 4,
    name: "Laptop",
    price: "₹ 49,999 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 5,
    name: "Wireless Earbuds",
    price: "₹ 1,499 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 6,
    name: "Bluetooth Speaker",
    price: "₹ 1,799 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 7,
    name: "Digital Camera",
    price: "₹ 34,999 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
  {
    id: 8,
    name: "Gaming Controller",
    price: "₹ 3,499 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1600080972464-8e5f35f63d08?w=500&auto=format&fit=crop&q=80",
    rating: 4,
  },
  {
    id: 9,
    name: "Tablet",
    price: "₹ 22,999 Per/ piece",
    image:
      "https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=500&auto=format&fit=crop&q=80",
    rating: 5,
  },
];

  const mixedVegetables = [
    {
      id: 4,
      alt: "Fresh Vegetable Mix Pack",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuCqteMeg369QmDX-_4VU7xsnLr5F98FJSYIx8BmN7AOpUm-Ajet4OwEJZ0oPPKEYuuiKHD3rZfXktZaVWYw1ffOuBHAIrsecDof8XcebXqlHFHFgCidmxX5vmPVM9RIPw2WVEHf3jNK9C-Zo65pROkMDoJGc5FHPR1zyXjlRP64kV0MTCyKLK2H4jp7nbW0niT9Lh7USE0WVnn33HfBM8TpgMIjhcVix5el4N9EjwNqsa2btQ5FDMfK",
      rating: 4,
    },
    {
      id: 5,
      alt: "Peas & Corn Salad Pack",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuAfhMrVaSPpDBEP86jbwnFnIXa1odU4PNk28OZJCn5RCkCr1jia3QIhrVZPdQ5kdPOxgv_MsKPJp32NK08NWyyyf2LQMgJ5K5PosdyMTgbmIkt2YX2iUCarc2DxOw6ePZ4E9TVO01OidzqJ-2-MHZ1uxnikz0a4mAGkMyEwrHEvbzqNPuVnLguBUH0SyPqAU8QvyOaUVVhPLkpNteog6SGtKmd5XLN1d5rNpSCZg7vHAb1lIdGNYR17",
      rating: 5,
    },
    {
      id: 6,
      alt: "Fresh Salad Mix",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuAOqQpVKvkrZ7UVxTx9pvpKO7AXyMFlX2pSysiTzVCuHUwyOS7yO8hFXuWAYwyfqNFx4gCrWbj-psljihmJFDoiT-MGE9T0d8QWM6VM3JpL1DPXH-ms95T_IJu_1_BskS4QLWukyeKH98NN4TGlUU6SISaR_Lcrj1YhBhFgWq6CvsuPZxTjza5au9FlSP0J8lx-qWIhozvzHm3LMNnCInPUKIghh7gzSvxWk-hoUn2Xfiovb8L3DI6w",
      rating: 4,
    },
  ];

export function normalizeProduct(item, category, i) {
  const priceText = item.price || '₹ 100 Per/ kg';

  const price = Number(
    priceText.replace(/[^\d.]/g, '')
  );

  return {
    id: `${category}-${item.id ?? i + 1}`,
    name: item.name || item.alt || `Product ${i + 1}`,
    price,
    priceLabel: priceText,
    image: item.image,
    rating: item.rating || 4,
    category,
    unit: priceText.split('Per/')[1]?.trim() || 'kg',
  };
}
const vegetables = [...organicVegetables, ...mixedVegetables].map((it, i) => normalizeProduct(it, 'Vegetables', i));
const fruits = organicFruits.map((it, i) => normalizeProduct(it, 'Fruits', i));
const dryFruitsArr = dryFruits.map((it, i) => normalizeProduct(it, 'Dry Fruits', i));
const electronicsArr = electronics.map((it, i) => normalizeProduct(it, 'Electronics', i));

export const productsByCategory = {
  Vegetables: vegetables,
  Fruits: fruits,
  'Dry Fruits': dryFruitsArr,
  Electronics: electronicsArr,
};

export { organicVegetables, organicFruits, dryFruits, electronics, mixedVegetables,categoryIcons,allCategoryIcons,categoryImages };
