import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BillingSettingsService } from '@vouchers/services/billing-settings.service';
import { IgvBreakdownComponent } from './igv-breakdown.component';

describe('IgvBreakdownComponent', () => {
  const text = async (igvRate: number | null) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: BillingSettingsService, useValue: { igvRate: signal(igvRate) } },
      ],
    });
    const fixture = TestBed.createComponent(IgvBreakdownComponent);
    fixture.componentRef.setInput('total', 11.05);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent;
  };

  it('desglosa con la tasa del negocio', async () => {
    expect(await text(10.5)).toContain('IGV (10.5%)');
  });

  it('muestra solo el total si se vende sin IGV o no se conoce la tasa', async () => {
    for (const rate of [0, null]) {
      const shown = await text(rate);
      expect(shown).toContain('S/ 11.05');
      expect(shown).not.toContain('IGV');
      TestBed.resetTestingModule();
    }
  });
});
