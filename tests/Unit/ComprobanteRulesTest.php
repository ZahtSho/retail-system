<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Exceptions\ValidationException;
use Retail\Rules\ComprobanteRules;

/**
 * Formato del número de comprobante (TK-205). La reserva del correlativo la hace la
 * base de datos (tabla correlativos); aquí solo se prueba el formato, que es puro.
 */
final class ComprobanteRulesTest extends TestCase
{
    public function testBoletaUsaSerieBYDiezDigitos(): void
    {
        $this->assertSame('B-0000000001', ComprobanteRules::formatearNumero('boleta', 1));
    }

    public function testFacturaUsaSerieF(): void
    {
        $this->assertSame('F-0000000025', ComprobanteRules::formatearNumero('factura', 25));
    }

    public function testContinuaDespuesDelNumeroDelSeed(): void
    {
        $this->assertSame('B-1000000002', ComprobanteRules::formatearNumero('boleta', 1000000002));
    }

    public function testSerieDeCadaTipo(): void
    {
        $this->assertSame('B', ComprobanteRules::serie('boleta'));
        $this->assertSame('F', ComprobanteRules::serie('factura'));
    }

    public function testRechazaTipoNoSoportado(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('Tipo de comprobante no soportado');

        ComprobanteRules::serie('nota_credito');
    }

    public function testRechazaCorrelativoMenorAUno(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('El correlativo debe ser mayor a cero');

        ComprobanteRules::formatearNumero('boleta', 0);
    }
}
