export interface SalesSummary {
  totalRevenue: number;
  totalOrders: number;
  averageTicket: number;
  totalCashOrders: number;
  totalWalletOrders: number;
  totalCashRevenue: number;
  totalWalletRevenue: number;
}

export interface DailySale {
  date: string;
  orderCount: number;
  revenue: number;
}

export interface TopProduct {
  productId: number;
  productName: string;
  productTypeName: string;
  totalQuantity: number;
  totalRevenue: number;
}
