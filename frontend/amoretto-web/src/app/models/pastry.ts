export interface Pastry {
  id: number | string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isFeatured: boolean;
  isAvailable: boolean;
  categoryId: number | string;
  categoryName: string;
}

export interface Category {
  id: number | string;
  name: string;
  slug: string;
}

export interface NewPastry {
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  isFeatured: boolean;
  isAvailable: boolean;
}
