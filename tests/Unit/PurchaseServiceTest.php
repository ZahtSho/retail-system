<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PDO;
use PHPUnit\Framework\TestCase;
use Retail\Exceptions\NotFoundException;
use Retail\Exceptions\ValidationException;
use Retail\Repositories\ExpenseRepository;
use Retail\Repositories\InventoryMovementRepository;
use Retail\Repositories\ProductRepository;
use Retail\Repositories\PurchaseRepository;
use Retail\Services\PurchaseService;

/**
 * Registro de compras (RF-2.4): stock, Kardex y egreso en una sola transacción.
 * Los repositorios y el PDO se sustituyen por dobles: sin base de datos.
 */
final class PurchaseServiceTest extends TestCase
{
    /** PDO falso que solo anota las llamadas de transacción. */
    private function pdoFalso(): PDO
    {
        return new class extends PDO {
            public array $llamadas = [];
            private bool $abierta = false;
            public function __construct() {}
            public function beginTransaction(): bool { $this->llamadas[] = 'begin'; $this->abierta = true; return true; }
            public function commit(): bool { $this->llamadas[] = 'commit'; $this->abierta = false; return true; }
            public function rollBack(): bool { $this->llamadas[] = 'rollback'; $this->abierta = false; return true; }
            public function inTransaction(): bool { return $this->abierta; }
        };
    }

    /** @return array{0: PurchaseService, 1: PDO, 2: object} servicio, pdo y registro de lo ocurrido */
    private function armar(?array $producto = ['id' => 4, 'nombre' => 'Resma A4', 'stock' => 5, 'precio' => '14.50']): array
    {
        $pdo = $this->pdoFalso();
        $registro = new \stdClass();
        $registro->movimientos = [];
        $registro->egresos = [];
        $registro->stockSumado = [];

        $repo = new class($pdo) extends PurchaseRepository {
            public array $creadas = [];
            public function __construct(private PDO $pdo) {}
            public function getPdo(): PDO { return $this->pdo; }
            public function create(array $data, array $items): int { $this->creadas[] = [$data, $items]; return 31; }
            public function findById(int $id): ?array { return ['id' => $id, 'total' => 0]; }
            public function nombreProveedor(int $id): ?string { return 'Distribuidora Sur'; }
        };
        $productos = new class($producto, $registro) extends ProductRepository {
            public function __construct(private ?array $producto, private \stdClass $registro) {}
            public function findParaCompra(int $id): ?array { return $this->producto; }
            public function incrementarStock(int $id, int $cantidad): array
            {
                $this->registro->stockSumado[] = [$id, $cantidad];
                return ['producto_id' => $id, 'stock_anterior' => 5, 'stock_nuevo' => 5 + $cantidad];
            }
        };
        $egresos = new class($registro) extends ExpenseRepository {
            public function __construct(private \stdClass $registro) {}
            public function registrarCompra(float $monto, int $usuarioId, int $compraId, string $proveedor, ?string $comprobante = null): int
            {
                $this->registro->egresos[] = [$monto, $usuarioId, $compraId, $proveedor, $comprobante];
                return 99;
            }
        };
        $movimientos = new class($registro) extends InventoryMovementRepository {
            public function __construct(private \stdClass $registro) {}
            public function registrar(array $data): int { $this->registro->movimientos[] = $data; return 1; }
        };

        return [new PurchaseService($repo, $productos, $egresos, $movimientos), $pdo, $registro];
    }

    public function testRegistraCompraSumaStockDejaKardexYEgreso(): void
    {
        [$servicio, $pdo, $registro] = $this->armar();

        $r = $servicio->registrar([
            'proveedor_id' => 2,
            'comprobante'  => 'F001-123',
            'items'        => [['producto_id' => 4, 'cantidad' => 10, 'precio_unitario' => 12.00]],
        ], 1);

        $this->assertSame(['begin', 'commit'], $pdo->llamadas);
        $this->assertSame([[4, 10]], $registro->stockSumado);
        $this->assertSame(1, count($registro->movimientos));
        $this->assertSame('entrada', $registro->movimientos[0]['tipo']);
        $this->assertSame('compra', $registro->movimientos[0]['origen']);
        $this->assertSame(5, $registro->movimientos[0]['stock_anterior']);
        $this->assertSame(15, $registro->movimientos[0]['stock_nuevo']);
        $this->assertSame(31, $registro->movimientos[0]['referencia_id']);
        $this->assertSame([[120.0, 1, 31, 'Distribuidora Sur', 'F001-123']], $registro->egresos);
        $this->assertSame(99, $r['egreso_id']);
    }

    public function testElPrecioPorDefectoEsElDelProducto(): void
    {
        [$servicio, , $registro] = $this->armar();

        $servicio->registrar(['proveedor_id' => 2, 'items' => [['producto_id' => 4, 'cantidad' => 2]]], 1);

        $this->assertSame(29.0, $registro->egresos[0][0]);
    }

    public function testSinProveedorNoAbreTransaccion(): void
    {
        [$servicio, $pdo] = $this->armar();

        try {
            $servicio->registrar(['items' => [['producto_id' => 4, 'cantidad' => 1]]], 1);
            $this->fail('Debió lanzar ValidationException');
        } catch (ValidationException $e) {
            $this->assertSame('Debe seleccionar un proveedor', $e->getMessage());
            $this->assertSame([], $pdo->llamadas);
        }
    }

    public function testSinProductosEsInvalida(): void
    {
        [$servicio] = $this->armar();

        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('La compra debe tener al menos un producto');

        $servicio->registrar(['proveedor_id' => 2, 'items' => []], 1);
    }

    public function testCantidadCeroRevierteLaTransaccion(): void
    {
        [$servicio, $pdo, $registro] = $this->armar();

        try {
            $servicio->registrar(['proveedor_id' => 2, 'items' => [['producto_id' => 4, 'cantidad' => 0]]], 1);
            $this->fail('Debió lanzar ValidationException');
        } catch (ValidationException $e) {
            $this->assertSame(['begin', 'rollback'], $pdo->llamadas);
            $this->assertSame([], $registro->stockSumado);
        }
    }

    public function testProductoInexistenteRevierteYNoTocaElStock(): void
    {
        [$servicio, $pdo, $registro] = $this->armar(null);

        try {
            $servicio->registrar(['proveedor_id' => 2, 'items' => [['producto_id' => 77, 'cantidad' => 1]]], 1);
            $this->fail('Debió lanzar NotFoundException');
        } catch (NotFoundException $e) {
            $this->assertSame(['begin', 'rollback'], $pdo->llamadas);
            $this->assertSame([], $registro->stockSumado);
            $this->assertSame([], $registro->egresos);
        }
    }

    public function testPrecioNegativoEsInvalido(): void
    {
        [$servicio, $pdo] = $this->armar();

        try {
            $servicio->registrar([
                'proveedor_id' => 2,
                'items'        => [['producto_id' => 4, 'cantidad' => 1, 'precio_unitario' => -5]],
            ], 1);
            $this->fail('Debió lanzar ValidationException');
        } catch (ValidationException $e) {
            $this->assertSame('El precio unitario no puede ser negativo', $e->getMessage());
            $this->assertSame(['begin', 'rollback'], $pdo->llamadas);
        }
    }
}
