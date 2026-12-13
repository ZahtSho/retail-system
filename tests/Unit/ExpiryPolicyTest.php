<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Retail\Utils\ExpiryPolicy;

/**
 * Casos límite de vencimiento (HU-101). Fecha fija "hoy" para que sean deterministas.
 */
final class ExpiryPolicyTest extends TestCase
{
    private const HOY = '2026-11-15';

    private function enDias(int $dias): string
    {
        return date('Y-m-d', strtotime(self::HOY . " {$dias} days"));
    }

    public function testSinFechaNoHayDescuentoNiNivel(): void
    {
        $this->assertNull(ExpiryPolicy::diasRestantes(null, self::HOY));
        $this->assertSame(0, ExpiryPolicy::descuentoPorcentaje(null, self::HOY));
        $this->assertNull(ExpiryPolicy::nivel('', self::HOY));
    }

    public function testProductoVencidoNoRecibeDescuento(): void
    {
        $ayer = $this->enDias(-1);

        $this->assertSame(-1, ExpiryPolicy::diasRestantes($ayer, self::HOY));
        $this->assertSame(0, ExpiryPolicy::descuentoPorcentaje($ayer, self::HOY));
        $this->assertSame('vencido', ExpiryPolicy::nivel($ayer, self::HOY));
        $this->assertSame(10.0, ExpiryPolicy::precioConDescuento(10.0, $ayer, self::HOY));
    }

    public function testVenceHoy(): void
    {
        // Comportamiento actual: 0 días cae en el primer tramo (20 %).
        // El docblock de ExpiryPolicy dice "1 a 7 días": el equipo debe decidir cuál es correcto.
        $this->assertSame(0, ExpiryPolicy::diasRestantes(self::HOY, self::HOY));
        $this->assertSame('vence_hoy', ExpiryPolicy::nivel(self::HOY, self::HOY));
        $this->assertSame(20, ExpiryPolicy::descuentoPorcentaje(self::HOY, self::HOY));
    }

    #[DataProvider('tramos')]
    public function testTramosDeDescuento(int $dias, int $porcentajeEsperado): void
    {
        $this->assertSame(
            $porcentajeEsperado,
            ExpiryPolicy::descuentoPorcentaje($this->enDias($dias), self::HOY)
        );
    }

    public static function tramos(): array
    {
        return [
            '1 día'    => [1, 20],
            '7 días'   => [7, 20],
            '8 días'   => [8, 15],
            '15 días'  => [15, 15],
            '16 días'  => [16, 10],
            '30 días'  => [30, 10],
            '31 días'  => [31, 0],
            '365 días' => [365, 0],
        ];
    }

    public function testPrecioConDescuentoRedondeaADosDecimales(): void
    {
        // 9.99 con 15 % = 8.4915 -> 8.49
        $this->assertSame(8.49, ExpiryPolicy::precioConDescuento(9.99, $this->enDias(10), self::HOY));
    }

    public function testNivelesDeAlerta(): void
    {
        $this->assertSame('critico', ExpiryPolicy::nivel($this->enDias(7), self::HOY));
        $this->assertSame('proximo', ExpiryPolicy::nivel($this->enDias(8), self::HOY));
        $this->assertSame('proximo', ExpiryPolicy::nivel($this->enDias(30), self::HOY));
        $this->assertNull(ExpiryPolicy::nivel($this->enDias(31), self::HOY));
    }

    public function testProximoAVencerExcluyeVencidos(): void
    {
        $this->assertFalse(ExpiryPolicy::proximoAVencer($this->enDias(-1), self::HOY));
        $this->assertTrue(ExpiryPolicy::proximoAVencer(self::HOY, self::HOY));
        $this->assertFalse(ExpiryPolicy::proximoAVencer($this->enDias(31), self::HOY));
    }
}
