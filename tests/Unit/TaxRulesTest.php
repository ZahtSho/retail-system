<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Exceptions\ValidationException;
use Retail\Rules\TaxRules;

/**
 * IGV 18 % (RN-005). El precio de venta ya incluye IGV: se desglosa, no se suma.
 * Se trabaja en céntimos enteros para que subtotal + IGV sea siempre igual al total.
 */
final class TaxRulesTest extends TestCase
{
    public function testLaTasaEsDieciochoPorCiento(): void
    {
        $this->assertSame(0.18, TaxRules::TASA_IGV);
    }

    public function testDesglosaUnTotalExacto(): void
    {
        $d = TaxRules::desglosar(118.00);

        $this->assertSame(100.00, $d['subtotal']);
        $this->assertSame(18.00, $d['igv']);
        $this->assertSame(118.00, $d['total']);
    }

    public function testRedondeaADosDecimales(): void
    {
        // 10.00 / 1.18 = 8.4745... -> subtotal 8.47, IGV 1.53
        $d = TaxRules::desglosar(10.00);

        $this->assertSame(8.47, $d['subtotal']);
        $this->assertSame(1.53, $d['igv']);
        $this->assertSame(10.00, $d['total']);
    }

    public function testTotalCeroDaCeros(): void
    {
        $d = TaxRules::desglosar(0.0);

        $this->assertSame(0.0, $d['subtotal']);
        $this->assertSame(0.0, $d['igv']);
        $this->assertSame(0.0, $d['total']);
    }

    public function testSubtotalMasIgvSiempreIgualaAlTotal(): void
    {
        foreach ([0.01, 0.50, 1.99, 3.33, 7.77, 19.90, 45.55, 99.99, 1234.56] as $total) {
            $d = TaxRules::desglosar($total);
            $this->assertSame(
                (int) round($total * 100),
                (int) round(($d['subtotal'] + $d['igv']) * 100),
                "No cuadra el desglose para {$total}"
            );
        }
    }

    public function testRechazaTotalNegativo(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('El total del comprobante no puede ser negativo');

        TaxRules::desglosar(-1.0);
    }

    public function testElModeloFacturaExponeSubtotalEIgv(): void
    {
        $factura = (new \Retail\Models\Factura(['monto' => '118.00', 'numero' => 'B-0000000001']))->toArray();

        $this->assertSame(100.00, $factura['subtotal']);
        $this->assertSame(18.00, $factura['igv']);
        $this->assertSame(118.00, $factura['monto']);
    }
}
