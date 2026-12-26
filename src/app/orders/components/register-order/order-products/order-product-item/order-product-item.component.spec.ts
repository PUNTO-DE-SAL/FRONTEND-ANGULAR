import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OrderProductItemComponent } from './order-product-item.component';

describe('OrderProductItemComponent', () => {
  const setup = async (changes: object = {}) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(OrderProductItemComponent);
    const product = {
      id: 1, name: 'CEVICHE', price: 5, available: true, productTypeName: 'ENTRADAS',
      description: 'Pescado con limón', imageUrl: 'https://s3.test/ceviche.webp', ...changes,
    };
    fixture.componentRef.setInput('product', product);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const cardClicked = vi.fn();
    element.addEventListener('click', cardClicked);
    return { fixture, element, product, cardClicked };
  };

  it('el ícono muestra y oculta la descripción sin agregar el producto', async () => {
    const { fixture, element, cardClicked } = await setup();
    const button = element.querySelector('button')!;
    expect(element.textContent).not.toContain('Pescado con limón');

    button.click();
    await fixture.whenStable();
    expect(element.textContent).toContain('Pescado con limón');

    button.click();
    await fixture.whenStable();
    expect(element.textContent).not.toContain('Pescado con limón');
    expect(cardClicked).not.toHaveBeenCalled();
  });

  it('sin descripción no muestra el ícono', async () => {
    const { element } = await setup({ description: '' });
    expect(element.querySelector('button')).toBeNull();
  });

  it('usa solo la foto de S3 y, si falla, deja el ícono de la categoría', async () => {
    const { fixture, element, product } = await setup();
    const image = element.querySelector('img')!;
    expect(image.src).toBe(product.imageUrl);

    image.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(element.querySelector('img')).toBeNull();
    expect(element.querySelector('.fa-leaf')).toBeTruthy();
  });
});
