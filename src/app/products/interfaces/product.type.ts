export enum ProductsType {
  ENTRADAS = 'ENTRADAS',
  BEBIDAS = 'BEBIDAS',
  DESCARTABLES = 'DESCARTABLES',
  SEGUNDOS = 'SEGUNDOS',
  CARTA = 'CARTA',
}

export interface ProductType {
  id: number;
  name: string;
}

export interface PartialProductUpdate {
  id: number;
  available: boolean;
}

export interface RESTProductType {
  content: RestProductTypeContent[];
  totalPages: number;
  totalElements: number;
  size: number;
  page: number;
  empty: boolean;
}

export interface RestProductTypeContent {
  id: number;
  name: string;
}

export interface Product {
  id: number;
  name: string;
  price: number;
  description: string;
  active: boolean;
  available: boolean;
  productTypeId: number;
  productTypeName: string;
  imageUrl?: string;
  /** Se vende sin descontar insumos, aunque conserve su receta. */
  withoutRecipe?: boolean;
  /** Stock actual para bebidas/descartables (null para platos). */
  stock?: number | null;
  minStock?: number | null;
}

export interface RESTProduct {
  content: RestProductContent[];
  totalPages: number;
  totalElements: number;
  size: number;
  page: number;
  empty: boolean;
}

export interface RestProductContent {
  id: number;
  name: string;
  price: number;
  description: string;
  productTypeId: number;
  productTypeName: string;
  active: boolean;
  available: boolean;
  imageUrl?: string;
  /** Se vende sin descontar insumos, aunque conserve su receta. */
  withoutRecipe?: boolean;
  stock?: number | null;
  minStock?: number | null;
}

export interface RecipeItemRequest {
  inventoryId: number;
  quantity: number;
  unitOfMeasure: string;
}

export interface ProductRequest {
  name: string;
  price: number;
  description: string;
  productTypeId: number;
  /** Solo platos. */
  withoutRecipe?: boolean;
  recipe?: RecipeItemRequest[];
  /** Solo bebidas y descartables. */
  initialQuantity?: number;
  minStock?: number;
}

/** El backend da por activos y disponibles los productos que no envían estos campos. */
export interface ProductUpdateRequest extends ProductRequest {
  active: boolean;
  available: boolean;
}
