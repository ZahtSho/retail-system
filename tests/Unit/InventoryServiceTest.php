<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Exceptions\ValidationException;
use Retail\Repositories\InventoryMovementRepository;
use Retail\Services\InventoryService;

/**
 * Consulta del Kardex: los filtros se validan antes de llegar a la base de datos.
 */
final class InventoryServiceTest extends TestCase
{
    private function servicio(?array &$recibido = null): InventoryService
    {
        $repo = new class($recibido) extends InventoryMovementRepository {
            public function __construct(private ?array &$destino) {}
            public function findAll(array $filtros = []): array
            {
                $this->destino = $filtros;
                return [['id' => 1]];
            }
        };

        return new InventoryService($repo);
    }

    public function testPasaLosFiltrosValidosAlRepositorio(): void
    {
        $recibido = null;
        $r = $this->servicio($recibido)->movimientos([
            'producto_id' => '4', 'tipo' => 'entrada', 'origen' => 'compra',
            'desde' => '2026-12-01', 'hasta' => '2026-12-31',
        ]);

        $this->assertSame([['id' => 1]], $r);
        $this->assertSame('entrada', $recibido['tipo']);
        $this->assertSame('compra', $recibido['origen']);
        $this->assertSame('2026-12-01', $recibido['desde']);
    }

    public function testRechazaTipoDesconocido(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('Tipo de movimiento no válido');

        $this->servicio()->movimientos(['tipo' => 'robo']);
    }

    public function testRechazaOrigenDesconocido(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('Origen de movimiento no válido');

        $this->servicio()->movimientos(['origen' => 'regalo']);
    }

    public function testRechazaProductoNoNumerico(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('El producto no es válido');

        $this->servicio()->movimientos(['producto_id' => 'abc']);
    }

    public function testRechazaRangoInvertido(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('La fecha de inicio no puede ser mayor que la fecha fin');

        $this->servicio()->movimientos(['desde' => '2026-12-31', 'hasta' => '2026-12-01']);
    }

    public function testRechazaFechaInexistente(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('La fecha de fin no es válida');

        $this->servicio()->movimientos(['hasta' => '2026-02-30']);
    }
}
