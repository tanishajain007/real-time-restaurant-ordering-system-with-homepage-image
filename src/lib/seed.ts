import type { MenuItem } from "./types";

/** Starter menu used by Demo Mode. Mirrors the rows in supabase/schema.sql. */
export const SEED_MENU: MenuItem[] = [
  { id: "m-paneer-tikka", name: "Paneer Tikka", description: "Charred cottage-cheese cubes marinated in saffron yoghurt, served with mint chutney.", price: 289, category: "Starters", is_veg: true, image_url: "/menu/paneer-tikka.jpg", is_available: true, sort_order: 10 },
  { id: "m-spring-rolls", name: "Crispy Veg Spring Rolls", description: "Golden rolls stuffed with garden vegetables and glass noodles, sweet-chilli dip.", price: 199, category: "Starters", is_veg: true, image_url: "/menu/spring-rolls.jpg", is_available: true, sort_order: 20 },
  { id: "m-chicken-tikka", name: "Smoky Chicken Tikka", description: "Tandoor-grilled chicken skewers, ginger-garlic marinade and a squeeze of lime.", price: 329, category: "Starters", is_veg: false, image_url: "/menu/chicken-tikka.jpg", is_available: true, sort_order: 30 },
  { id: "m-butter-chicken", name: "Butter Chicken", description: "Tender chicken in a silky tomato-butter gravy finished with cream and kasuri methi.", price: 389, category: "Mains", is_veg: false, image_url: "/menu/butter-chicken.jpg", is_available: true, sort_order: 40 },
  { id: "m-paneer-masala", name: "Paneer Butter Masala", description: "Soft paneer simmered in a rich, velvety tomato and cashew gravy.", price: 339, category: "Mains", is_veg: true, image_url: "/menu/paneer-butter-masala.jpg", is_available: true, sort_order: 50 },
  { id: "m-biryani", name: "Hyderabadi Chicken Biryani", description: "Slow-dum basmati layered with spiced chicken, fried onions, mint and saffron.", price: 369, category: "Mains", is_veg: false, image_url: "/menu/biryani.jpg", is_available: true, sort_order: 60 },
  { id: "m-margherita", name: "Wood-fired Margherita", description: "Hand-stretched sourdough, San Marzano tomato, fresh mozzarella and basil.", price: 349, category: "Mains", is_veg: true, image_url: "/menu/margherita-pizza.jpg", is_available: true, sort_order: 70 },
  { id: "m-burger", name: "Classic Cheese Burger", description: "Toasted brioche, crisp garden patty, melted cheddar, pickles and house sauce.", price: 249, category: "Mains", is_veg: true, image_url: "/menu/cheese-burger.jpg", is_available: true, sort_order: 80 },
  { id: "m-gulab-jamun", name: "Gulab Jamun", description: "Two warm milk dumplings soaked in cardamom-rose syrup.", price: 119, category: "Desserts", is_veg: true, image_url: "/menu/gulab-jamun.jpg", is_available: true, sort_order: 90 },
  { id: "m-brownie", name: "Brownie Sundae", description: "Fudgy chocolate brownie, vanilla ice cream, warm chocolate sauce.", price: 189, category: "Desserts", is_veg: true, image_url: "/menu/brownie-sundae.jpg", is_available: true, sort_order: 100 },
  { id: "m-lassi", name: "Mango Lassi", description: "Thick, chilled yoghurt blended with Alphonso mango and a pinch of cardamom.", price: 119, category: "Drinks", is_veg: true, image_url: "/menu/mango-lassi.jpg", is_available: true, sort_order: 110 },
  { id: "m-coffee", name: "Cold Coffee", description: "Cold-brewed espresso shaken with milk and ice, topped with cocoa.", price: 139, category: "Drinks", is_veg: true, image_url: "/menu/cold-coffee.jpg", is_available: true, sort_order: 120 },
  { id: "m-chai", name: "Masala Chai", description: "Assam tea simmered with ginger, cardamom and fresh milk, served in a kulhad.", price: 59, category: "Drinks", is_veg: true, image_url: "/menu/masala-chai.jpg", is_available: true, sort_order: 130 },
  { id: "m-lime-soda", name: "Fresh Lime Soda", description: "Hand-pressed lime, mint and sparkling water — sweet, salted or mixed.", price: 89, category: "Drinks", is_veg: true, image_url: "/menu/lime-soda.jpg", is_available: true, sort_order: 140 },
];

export const CATEGORY_ORDER = ["Starters", "Mains", "Desserts", "Drinks"];

export const DEMO_ACCOUNTS = [
  { email: "admin@emberelaichi.demo", password: "demo1234", role: "admin" as const, fullName: "Asha Verma", label: "Admin" },
  { email: "chef@emberelaichi.demo", password: "demo1234", role: "chef" as const, fullName: "Chef Ravi", label: "Chef" },
  { email: "desk@emberelaichi.demo", password: "demo1234", role: "receptionist" as const, fullName: "Meera Nair", label: "Receptionist" },
];
