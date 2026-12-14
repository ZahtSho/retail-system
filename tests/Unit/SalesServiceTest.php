<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PDO;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use RuntimeException;
use Retail\Exceptions\NotFoundException;
use Retail\Exceptions\UnauthorizedException;
use Retail\Exceptions\ValidationException;
use Retail\Repositories\IncomeRepository;
use Retail\Repositories\InventoryMovementRepository;
use Retail\Repositories\ProductRepository;
use Retail\Repositories\SalesRepository;
use Retail\Services\InvoiceService;
use Retail\Services\SalesService;

/**
 * Flujo del checkout con dobles de los repositorios: sin base de datos.
 * Verifica atomicidad (commit / rollback) y que el total llegue bien a la venta y al ingreso.
 */
final class SalesServiceTest extends TestCase
{
    private MockObject&PDO $pdo;
    private MockObject&ProductRepository $productos;
    private MockObject&SalesRepository $ventas;
    private MockObject&IncomeRepository $ingresos;
    private MockObject&InvoiceService $facturas;
    private MockObject&InventoryMovementRepository $movimientos;

    protected function setUp(): void
    {
        $this->pdo = $this->createMock(PDO::class);
        $this->productos = $this->createMock(ProductRepository::class);
        $this->ventas = $this->createMock(SalesRepository::class);
        $this->ingresos = $this->createMock(IncomeRepository::class);
        $this->facturas = $this->createMock(InvoiceService::class);
        $this->movimientos = $this->createMock(InventoryMovementRepository::class);

        $this->productos->method('getPdo')->willReturn($this->pdo);
    }

    private function servicio(): SalesService
    {
        return new SalesService($this->ventas, $this->productos, $this->ingresos, $this->facturas, $this->movimientos);
    }

    private function disponible(float $precio, int $cantidad, ?string $vencimiento = null): array
    {
        return [[
            'producto_id'       => 1,
            'nombre'            => 'Pepsi 500ml',
            'cantidad'          => $cantidad,
            'precio_unitario'   => $precio,
            'fecha_vencimiento' => $vencimiento,
            'stock'             => 10,
        ]];
    }

    public function testCheckoutExitosoConfirmaLaTransaccion(): void
    {
        $this->productos->method('verificarDisponibilidad')->willReturn($this->disponible(10.0, 2));
        $this->ventas->method('create')->willReturn(7);
        $this->ventas->method('findById')->with(7)->willReturn(['id' => 7, 'total' => 20.0]);
        $this->facturas->method('generar')->willReturn(['numero' => 'B001-00001']);

        $this->pdo->expects($this->once())->method('beginTransaction');
        $this->pdo->expects($this->once())->method('commit');
        $this->pdo->expects($this->never())->method('rollBack');
        $this->productos->expects($this->once())->method('descontarStock');
        $this->ingresos->expects($this->once())->method('registrar')->with(20.0, 'Efectivo', 3, 7);

        $resultado = $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 2]], 'Efectivo', 3);

        $this->assertSame(7, $resultado['venta']['id']);
        $this->assertSame('B001-00001', $resultado['factura']['numero']);
    }

    public function testRegistraUnaSalidaEnElKardexPorCadaLinea(): void
    {
        $this->productos->method('verificarDisponibilidad')->willReturn($this->disponible(10.0, 2));
        $this->ventas->method('create')->willReturn(7);
        $this->ventas->method('findById')->willReturn(['id' => 7, 'total' => 20.0]);
        $this->facturas->method('generar')->willReturn([]);

        $this->movimientos->expects($this->once())->method('registrar')
            ->with($this->callback(fn(array $m): bool =>
                $m['tipo'] === 'salida'
                && $m['origen'] === 'venta'
                && $m['cantidad'] === -2
                && $m['stock_anterior'] === 10
                && $m['stock_nuevo'] === 8
                && $m['referencia_id'] === 7
                && $m['usuario_id'] === 3
            ));

        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 2]], 'Efectivo', 3);
    }

    public function testSiFallaElKardexSeRevierteLaVenta(): void
    {
        $this->productos->method('verificarDisponibilidad')->willReturn($this->disponible(10.0, 2));
        $this->ventas->method('create')->willReturn(7);
        $this->movimientos->method('registrar')->willThrowException(new RuntimeException('fallo de kardex'));

        $this->pdo->method('inTransaction')->willReturn(true);
        $this->pdo->expects($this->once())->method('rollBack');
        $this->pdo->expects($this->never())->method('commit');

        $this->expectException(RuntimeException::class);
        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 2]], 'Efectivo', 3);
    }

    public function testAplicaElDescuentoPorVencimientoAlTotalDeLaVenta(): void
    {
        $venceEnCincoDias = date('Y-m-d', strtotime('+5 days'));
        $this->productos->method('verificarDisponibilidad')->willReturn($this->disponible(10.0, 1, $venceEnCincoDias));
        $this->ventas->method('findById')->willReturn(['id' => 1]);
        $this->facturas->method('generar')->willReturn([]);

        $this->ventas->expects($this->once())->method('create')
            ->with(
                $this->callback(fn(array $d): bool => $d['total'] === 8.0 && $d['metodo_pago'] === 'Yape'),
                $this->callback(fn(array $lineas): bool => $lineas[0]['descuento_porcentaje'] === 20)
            )
            ->willReturn(1);

        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 1]], 'Yape', 3);
    }

    public function testSiFallaLaFacturaSeRevierteTodo(): void
    {
        $this->productos->method('verificarDisponibilidad')->willReturn($this->disponible(10.0, 2));
        $this->ventas->method('create')->willReturn(7);
        $this->ventas->method('findById')->willReturn(['id' => 7]);
        $this->facturas->method('generar')->willThrowException(new RuntimeException('fallo de factura'));

        $this->pdo->method('inTransaction')->willReturn(true);
        $this->pdo->expects($this->once())->method('beginTransaction');
        $this->pdo->expects($this->once())->method('rollBack');
        $this->pdo->expects($this->never())->method('commit');

        $this->expectException(RuntimeException::class);
        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 2]], 'Efectivo', 3);
    }

    public function testSiNoHayStockSeRevierteYNoSeRegistraLaVenta(): void
    {
        $this->productos->method('verificarDisponibilidad')
            ->willThrowException(new ValidationException('Stock insuficiente para Pepsi 500ml'));

        $this->pdo->method('inTransaction')->willReturn(true);
        $this->pdo->expects($this->once())->method('rollBack');
        $this->pdo->expects($this->never())->method('commit');
        $this->ventas->expects($this->never())->method('create');
        $this->ingresos->expects($this->never())->method('registrar');

        $this->expectException(ValidationException::class);
        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 99]], 'Efectivo', 3);
    }

    public function testNoIntentaRollbackSiLaTransaccionYaNoEstaActiva(): void
    {
        $this->productos->method('verificarDisponibilidad')
            ->willThrowException(new ValidationException('Stock insuficiente para Pepsi 500ml'));

        $this->pdo->method('inTransaction')->willReturn(false);
        $this->pdo->expects($this->never())->method('rollBack');

        $this->expectException(ValidationException::class);
        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 99]], 'Efectivo', 3);
    }

    public function testCajeroInvalidoSeRechazaConUnauthorizedSinAbrirTransaccion(): void
    {
        $this->pdo->expects($this->never())->method('beginTransaction');

        $this->expectException(UnauthorizedException::class);
        $this->expectExceptionMessage('El cajero de la sesión no es válido');
        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 1]], 'Efectivo', 0);
    }

    public function testMetodoDePagoInvalidoNoAbreTransaccion(): void
    {
        $this->pdo->expects($this->never())->method('beginTransaction');

        $this->expectException(ValidationException::class);
        $this->servicio()->checkout([['producto_id' => 1, 'cantidad' => 1]], 'Bitcoin', 3);
    }

    public function testCarritoVacioNoAbreTransaccion(): void
    {
        $this->pdo->expects($this->never())->method('beginTransaction');

        $this->expectException(ValidationException::class);
        $this->servicio()->checkout([], 'Efectivo', 3);
    }

    public function testObtenerVentaInexistenteLanzaNotFound(): void
    {
        $this->ventas->method('findById')->with(99)->willReturn(null);

        $this->expectException(NotFoundException::class);
        $this->servicio()->obtener(99);
    }
}
