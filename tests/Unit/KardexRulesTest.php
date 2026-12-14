<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Rules\KardexRules;

/**
 * Movimientos del Kardex (RF-1.11): stock anterior y nuevo coherentes en ventas y compras.
 */
final class KardexRulesTest extends TestCase
{
    public function testLaVentaGeneraUnaSalidaConCantidadNegativa(): void
    {
        $m = KardexRules::salidasDeVenta(
            [['producto_id' => 1, 'nombre' => 'Pepsi', 'cantidad' => 3, 'stock' => 10]],
            2,
            55
        );

        $this->assertSame(1, count($m));
        $this->assertSame('salida', $m[0]['tipo']);
        $this->assertSame('venta', $m[0]['origen']);
        $this->assertSame(-3, $m[0]['cantidad']);
        $this->assertSame(10, $m[0]['stock_anterior']);
        $this->assertSame(7, $m[0]['stock_nuevo']);
        $this->assertSame(55, $m[0]['referencia_id']);
        $this->assertSame(2, $m[0]['usuario_id']);
        $this->assertSame('Venta #55 - Pepsi', $m[0]['motivo']);
    }

    public function testElMismoProductoDosVecesEncadenaElStock(): void
    {
        $m = KardexRules::salidasDeVenta(
            [
                ['producto_id' => 1, 'nombre' => 'Pepsi', 'cantidad' => 2, 'stock' => 10],
                ['producto_id' => 1, 'nombre' => 'Pepsi', 'cantidad' => 3, 'stock' => 10],
            ],
            2,
            9
        );

        $this->assertSame(10, $m[0]['stock_anterior']);
        $this->assertSame(8, $m[0]['stock_nuevo']);
        $this->assertSame(8, $m[1]['stock_anterior']);
        $this->assertSame(5, $m[1]['stock_nuevo']);
    }

    public function testProductosDistintosNoSeMezclan(): void
    {
        $m = KardexRules::salidasDeVenta(
            [
                ['producto_id' => 1, 'nombre' => 'A', 'cantidad' => 1, 'stock' => 5],
                ['producto_id' => 2, 'nombre' => 'B', 'cantidad' => 4, 'stock' => 20],
            ],
            1,
            3
        );

        $this->assertSame(4, $m[0]['stock_nuevo']);
        $this->assertSame(16, $m[1]['stock_nuevo']);
    }

    public function testLaCompraGeneraUnaEntradaConCantidadPositiva(): void
    {
        $m = KardexRules::entradaDeCompra(4, 1, 12, 5, 17, 31, 'Resma');

        $this->assertSame('entrada', $m['tipo']);
        $this->assertSame('compra', $m['origen']);
        $this->assertSame(12, $m['cantidad']);
        $this->assertSame(5, $m['stock_anterior']);
        $this->assertSame(17, $m['stock_nuevo']);
        $this->assertSame(31, $m['referencia_id']);
        $this->assertSame('Compra #31 - Resma', $m['motivo']);
    }

    public function testLosTiposYOrigenesCoincidenConElEsquema(): void
    {
        $this->assertSame(['entrada', 'salida', 'ajuste'], KardexRules::TIPOS);
        $this->assertSame(['compra', 'venta', 'ajuste', 'inventario_inicial', 'devolucion'], KardexRules::ORIGENES);
    }
}
