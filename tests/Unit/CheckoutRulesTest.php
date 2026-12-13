<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Retail\Exceptions\ValidationException;
use Retail\Rules\CheckoutRules;

/**
 * Reglas puras del checkout (RF-2.3, RF-1.10, HU-203). No usan base de datos.
 */
final class CheckoutRulesTest extends TestCase
{
    private const HOY = '2026-11-15';

    // ---------- método de pago ----------

    #[DataProvider('metodosValidos')]
    public function testAceptaMetodosDePagoValidos(string $metodo): void
    {
        CheckoutRules::validarMetodoPago($metodo);
        $this->addToAssertionCount(1);
    }

    public static function metodosValidos(): array
    {
        return ['efectivo' => ['Efectivo'], 'tarjeta' => ['Tarjeta'], 'yape' => ['Yape'], 'plin' => ['Plin']];
    }

    public function testRechazaMetodoDePagoDesconocido(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('Método de pago no válido');

        CheckoutRules::validarMetodoPago('Bitcoin');
    }

    public function testElMetodoDePagoDistingueMayusculas(): void
    {
        $this->expectException(ValidationException::class);

        CheckoutRules::validarMetodoPago('efectivo');
    }

    // ---------- carrito ----------

    public function testRechazaCarritoVacio(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('El carrito está vacío');

        CheckoutRules::validarCarrito([]);
    }

    public function testAceptaCarritoConItemsValidos(): void
    {
        CheckoutRules::validarCarrito([
            ['producto_id' => 1, 'cantidad' => 2],
            ['producto_id' => 5, 'cantidad' => '3'],
        ]);
        $this->addToAssertionCount(1);
    }

    #[DataProvider('itemsInvalidos')]
    public function testRechazaItemsInvalidos(array $item): void
    {
        $this->expectException(ValidationException::class);

        CheckoutRules::validarCarrito([$item]);
    }

    public static function itemsInvalidos(): array
    {
        return [
            'cantidad cero'       => [['producto_id' => 1, 'cantidad' => 0]],
            'cantidad negativa'   => [['producto_id' => 1, 'cantidad' => -2]],
            'sin cantidad'        => [['producto_id' => 1]],
            'cantidad no numérica' => [['producto_id' => 1, 'cantidad' => 'abc']],
            'producto inválido'   => [['producto_id' => 0, 'cantidad' => 1]],
            'sin producto'        => [['cantidad' => 1]],
        ];
    }

    // ---------- stock ----------

    public function testPermiteVenderExactamenteElStock(): void
    {
        CheckoutRules::validarStock('Pepsi 500ml', 3, 3);
        $this->addToAssertionCount(1);
    }

    public function testRechazaCantidadMayorAlStock(): void
    {
        try {
            CheckoutRules::validarStock('Pepsi 500ml', 2, 3);
            $this->fail('Se esperaba ValidationException');
        } catch (ValidationException $e) {
            $this->assertSame(400, $e->getCode());
            $this->assertSame('Stock insuficiente para Pepsi 500ml', $e->getMessage());
        }
    }

    public function testValidarCantidadRechazaCeroYNegativos(): void
    {
        foreach ([0, -1] as $cantidad) {
            try {
                CheckoutRules::validarCantidad($cantidad);
                $this->fail("Se esperaba rechazo para cantidad {$cantidad}");
            } catch (ValidationException $e) {
                $this->assertSame('La cantidad debe ser mayor a cero', $e->getMessage());
            }
        }
    }

    // ---------- descuentos y total ----------

    private function linea(float $precio, int $cantidad, ?string $vencimiento): array
    {
        return [
            'producto_id'       => 1,
            'nombre'            => 'Producto',
            'cantidad'          => $cantidad,
            'precio_unitario'   => $precio,
            'fecha_vencimiento' => $vencimiento,
        ];
    }

    public function testSinVencimientoNoHayDescuento(): void
    {
        $r = CheckoutRules::aplicarDescuentos([$this->linea(10.0, 2, null)], self::HOY);

        $this->assertSame(20.0, $r['total']);
        $this->assertSame(0, $r['lineas'][0]['descuento_porcentaje']);
        $this->assertSame(10.0, $r['lineas'][0]['precio_base']);
        $this->assertSame(10.0, $r['lineas'][0]['precio_unitario']);
    }

    public function testAplicaVeintePorCientoSiVenceEnCincoDias(): void
    {
        $r = CheckoutRules::aplicarDescuentos([$this->linea(10.0, 1, '2026-11-20')], self::HOY);

        $this->assertSame(20, $r['lineas'][0]['descuento_porcentaje']);
        $this->assertSame(10.0, $r['lineas'][0]['precio_base']);
        $this->assertSame(8.0, $r['lineas'][0]['precio_unitario']);
        $this->assertSame(8.0, $r['total']);
    }

    public function testUnProductoVencidoNoRecibeDescuento(): void
    {
        $r = CheckoutRules::aplicarDescuentos([$this->linea(10.0, 1, '2026-11-14')], self::HOY);

        $this->assertSame(0, $r['lineas'][0]['descuento_porcentaje']);
        $this->assertSame(10.0, $r['total']);
    }

    public function testElTotalSumaTodasLasLineas(): void
    {
        $r = CheckoutRules::aplicarDescuentos([
            $this->linea(10.0, 2, null),          // 20.00
            $this->linea(10.0, 1, '2026-11-20'),  // 8.00 con 20 %
        ], self::HOY);

        $this->assertSame(28.0, $r['total']);
        $this->assertCount(2, $r['lineas']);
    }

    public function testElTotalSeRedondeaADosDecimales(): void
    {
        // 3 x 0.10 en coma flotante da 0.30000000000000004
        $r = CheckoutRules::aplicarDescuentos([$this->linea(0.10, 3, null)], self::HOY);

        $this->assertSame(0.3, $r['total']);
    }
}
