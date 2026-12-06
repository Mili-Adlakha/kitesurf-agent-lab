// Fictional catalog for the demo store. Not real products or prices.
window.CATALOG = [
  { id: "p1", name: "Breeze Running Shoes", category: "footwear", price: 2499, mrp: 3999, stock: 12 },
  { id: "p2", name: "Trail Grip Sneakers", category: "footwear", price: 3299, mrp: 4499, stock: 0 },
  { id: "p3", name: "Monsoon Rain Jacket", category: "jackets", price: 1899, mrp: 2999, stock: 5 },
  { id: "p4", name: "Cotton Kurta, Indigo", category: "ethnic", price: 1199, mrp: 1799, stock: 20 },
  { id: "p5", name: "Linen Shirt, Sand", category: "shirts", price: 1499, mrp: 2199, stock: 8 },
  { id: "p6", name: "Everyday Backpack 22L", category: "bags", price: 1799, mrp: 2499, stock: 3 },
  { id: "p7", name: "Stretch Denim Jeans", category: "bottoms", price: 1999, mrp: 2999, stock: 15 },
  { id: "p8", name: "Cushioned Walking Shoes", category: "footwear", price: 1799, mrp: 2599, stock: 9 },
];
window.rupees = (n) => "₹" + n.toLocaleString("en-IN");
