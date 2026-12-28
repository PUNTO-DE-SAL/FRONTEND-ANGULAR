import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OrderTotalComponent } from './order-total.component';

describe('OrderTotalComponent', () => {
  const text = async (total: number, linesTotal: number) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(OrderTotalComponent);
    fixture.componentRef.setInput('total', total);
    fixture.componentRef.setInput('linesTotal', linesTotal);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent;
  };

  it('explica el descuento de las entradas incluidas', async () => {
    const shown = await text(20, 25);
    expect(shown).toContain('S/ 25.00');
    expect(shown).toContain('- S/ 5.00');
    expect(shown).toContain('S/ 20.00');
    expect(shown).not.toContain('IGV');
  });

  it('muestra solo el total si no hay nada que descontar', async () => {
    const shown = await text(19, 19);
    expect(shown).toContain('S/ 19.00');
    expect(shown).not.toContain('Subtotal');
  });
});
