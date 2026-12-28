import { Routes } from '@angular/router';

export const inventoryRoutes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },
  {
    // Los formularios son ventanas sobre la lista: al ser rutas hijas, la lista
    // sigue viva detrás y conserva sus filtros, su página y su desplazamiento.
    path: '',
    loadComponent: () =>
      import('./pages/inventory-page/inventory-page.component').then(
        (m) => m.InventoryPageComponent
      ),
    children: [
      { path: 'list', children: [] },
      {
        path: 'add-insumo',
        loadComponent: () =>
          import('./pages/add-insumo-page/add-insumo-page.component').then(
            (m) => m.AddInsumoPageComponent
          ),
      },
      {
        path: 'add-product',
        loadComponent: () =>
          import('./pages/add-product-page/add-product-page.component').then(
            (m) => m.AddProductPageComponent
          ),
      },
      {
        path: 'edit-insumo/:id',
        loadComponent: () =>
          import('./pages/edit-insumo-page/edit-insumo-page.component').then(
            (m) => m.EditInsumoPageComponent
          ),
      },
      {
        path: 'edit-product/:id',
        loadComponent: () =>
          import('./pages/edit-product-page/edit-product-page.component').then(
            (m) => m.EditProductPageComponent
          ),
      },
    ],
  },
];

export default inventoryRoutes;
