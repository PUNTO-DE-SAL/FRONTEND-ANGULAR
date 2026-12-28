import { Component, input, output, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OrderViewComponent } from '@orders/components/order-view/order-view.component';
import { RegisterOrderComponent } from '@orders/components/register-order/register-order.component';
import { OrderCartService, TAKEAWAY_CART } from '@orders/services/order-cart.service';
import { TakeawayOrdersComponent } from './takeaway-orders.component';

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

const ANA = { id: 'pedido-1', customerName: 'Ana', orderStatus: 'PENDING', totalPrice: 10, createdAt: new Date() };

describe('TakeawayOrdersComponent', () => {
  afterEach(() => sessionStorage.clear());

  const setup = async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    TestBed.overrideComponent(TakeawayOrdersComponent, {
      remove: { imports: [OrderViewComponent, RegisterOrderComponent] },
      add: { imports: [OrderViewStub, RegisterOrderStub] },
    });
    const fixture = TestBed.createComponent(TakeawayOrdersComponent);
    fixture.componentRef.setInput('orders', [ANA]);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const click = async (text: string) => {
      [...element.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!.click();
      await fixture.whenStable();
    };
    const child = (name: string) => fixture.debugElement.query((e) => e.name === name);
    return { fixture, element, click, child, cart: TestBed.inject(OrderCartService) };
  };

  it('crea un pedido sin mesa y conserva lo elegido al cerrar', async () => {
    const { fixture, element, click, child, cart } = await setup();
    await click('Nuevo pedido');
    expect(child('app-register-order').componentInstance.selectedTable()).toBeNull();

    cart.addProduct({ id: 6, price: 10 } as never);
    child('app-register-order').componentInstance.closeModal.emit();
    await fixture.whenStable();
    expect(cart.pendingTables().has(TAKEAWAY_CART)).toBe(true);
    expect(element.textContent).toContain('Continuar pedido');
  });

  it('lo que se modifica no se mezcla con el pedido nuevo', async () => {
    const { fixture, click, child, cart } = await setup();
    cart.setCurrentTable(TAKEAWAY_CART);
    cart.addProduct({ id: 6, price: 10 } as never);

    await click('Ana');
    child('app-order-view').componentInstance.modify.emit();
    await fixture.whenStable();
    expect(cart.cartItems()).toEqual([]);
    cart.addProduct({ id: 7, price: 10 } as never);
    child('app-register-order').componentInstance.closeModal.emit();
    await fixture.whenStable();
    expect([...cart.pendingTables()]).toEqual([TAKEAWAY_CART]);
  });

  it('se cierra el detalle si otra persona cobra el pedido', async () => {
    const { fixture, click, child } = await setup();
    await click('Ana');
    expect(child('app-order-view')).toBeTruthy();
    fixture.componentRef.setInput('orders', []);
    await fixture.whenStable();
    expect(child('app-order-view')).toBeNull();
    expect(child('app-register-order')).toBeNull();
  });
});
