import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NuevaSeparacionModalComponent } from './nueva-separacion-modal.component';

const plate = (productId: number, productType: string, productPrice: number, remainingPortions: number | null = null) => ({
  productId, productName: `Plato ${productId}`, productType, productPrice, remainingPortions, imageUrl: null, soldOut: false,
});

describe('NuevaSeparacionModalComponent', () => {
  const setup = async () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(withXhr()), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(NuevaSeparacionModalComponent);
    fixture.componentRef.setInput('productosParaModal', [plate(1, 'ENTRADAS', 5), plate(6, 'SEGUNDOS', 10, 2)]);
    fixture.componentRef.setInput('pensionistas', [
      { id: 3, name: 'Pedro', creditsRemaining: 5, creditsReserved: 4, planPricePerMeal: 8 },
    ]);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const add = async (index: number, times: number) => {
      const plus = element.querySelectorAll('.fa-plus')[index].closest('button')!;
      for (let i = 0; i < times; i++) plus.click();
      await fixture.whenStable();
    };
    return { fixture, element, add };
  };

  it('no cobra la entrada incluida ni deja pasar de las porciones que quedan', async () => {
    const { element, add } = await setup();
    await add(0, 2);
    await add(1, 5);
    expect(element.textContent).toContain('S/ 20.00');
    expect(element.textContent).toContain('Se cobra al entregarla');
  });

  it('cuenta un crédito por menú y avisa si no alcanzan', async () => {
    const { fixture, element, add } = await setup();
    [...element.querySelectorAll('button')].find((b) => b.textContent?.includes('Pensionista'))!.click();
    await fixture.whenStable();
    const select = element.querySelector('select')!;
    expect(select.textContent).toContain('1 crédito(s)');
    select.value = '3';
    select.dispatchEvent(new Event('input'));
    select.dispatchEvent(new Event('change'));
    await add(1, 2);
    expect(element.textContent).toContain('S/ 16.00');
    expect(element.textContent?.replace(/\s+/g, ' ')).toContain('Usa 2 créditos de los 1 disponibles');
    TestBed.inject(HttpTestingController).verify();
  });
});
