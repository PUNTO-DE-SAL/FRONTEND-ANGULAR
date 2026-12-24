import { Component, input, output, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OrderViewComponent } from '@orders/components/order-view/order-view.component';
import { RegisterOrderComponent } from '@orders/components/register-order/register-order.component';
import { OrderCartService } from '@orders/services/order-cart.service';
import { TableListComponent } from './table-list.component';

@Component({ selector: 'app-order-view', template: 'detalle' })
class OrderViewStub {
  readonly activeOrder = input();
  readonly isAtm = input();
  readonly modify = output<void>();
  readonly closeModal = output<void>();
}

@Component({ selector: 'app-register-order', template: 'registro' })
class RegisterOrderStub {
  readonly selectedTable = input();
  readonly activeOrder = input();
  readonly orderCreated = output<unknown>();
  readonly orderUpdated = output<unknown>();
  readonly closeModal = output<void>();
}

describe('TableListComponent', () => {
  const setup = async (orders: Map<number, unknown>) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    TestBed.overrideComponent(TableListComponent, {
      remove: { imports: [OrderViewComponent, RegisterOrderComponent] },
      add: { imports: [OrderViewStub, RegisterOrderStub] },
    });
    const fixture = TestBed.createComponent(TableListComponent);
    fixture.componentRef.setInput('tables', [{ id: 1, number: '1', status: 'AVAILABLE' }]);
    fixture.componentRef.setInput('activeOrdersByTable', orders);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    element.querySelector<HTMLElement>('app-table-list-item .card')!.click();
    await fixture.whenStable();
    return { fixture, element };
  };

  it('una mesa libre abre un pedido nuevo', async () => {
    const { element } = await setup(new Map());
    expect(element.querySelector('app-register-order')).toBeTruthy();
    expect(element.querySelector('app-order-view')).toBeNull();
  });

  it('si otra persona cierra el pedido abierto, no se convierte en uno nuevo', async () => {
    const { fixture, element } = await setup(new Map([[1, { id: 'pedido-1' }]]));
    expect(element.querySelector('app-order-view')).toBeTruthy();

    fixture.componentRef.setInput('activeOrdersByTable', new Map());
    await fixture.whenStable();
    expect(element.querySelector('app-order-view')).toBeNull();
    expect(element.querySelector('app-register-order')).toBeNull();
  });

  it('salir de "Modificar" sin guardar no deja productos para el próximo cliente', async () => {
    const { fixture, element } = await setup(new Map([[1, { id: 'pedido-1' }]]));
    const cart = TestBed.inject(OrderCartService);
    const component = fixture.debugElement;
    component.query((e) => e.name === 'app-order-view').componentInstance.modify.emit();
    await fixture.whenStable();
    cart.addProduct({ id: 6, price: 10 } as never);

    component.query((e) => e.name === 'app-register-order').componentInstance.closeModal.emit();
    await fixture.whenStable();
    expect(cart.pendingTables().size).toBe(0);
    expect(element.querySelector('app-register-order')).toBeNull();
  });
});
