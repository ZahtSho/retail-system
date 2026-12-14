<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Exceptions\ValidationException;
use Retail\Repositories\ExpenseRepository;
use Retail\Repositories\IncomeRepository;
use Retail\Repositories\ProductRepository;
use Retail\Repositories\SalesRepository;
use Retail\Services\FinanceService;

/**
 * Cálculos del dashboard financiero (HU-301) y validación del registro de egresos.
 * Los repositorios se sustituyen por clases anónimas con datos fijos: sin base de datos.
 */
final class FinanceServiceTest extends TestCase
{
    private function servicioConDatos(array $ventas, array $ingresos, array $egresos, array $alertas = []): FinanceService
    {
        $repoIngresos = new class($ingresos) extends IncomeRepository {
            public function __construct(private array $filas) {}
            public function findAllEnRango(?string $desde, ?string $hasta): array { return $this->filas; }
            public function totalEnRango(?string $desde, ?string $hasta): float
            {
                return (float) array_sum(array_column($this->filas, 'monto'));
            }
        };
        $repoEgresos = new class($egresos) extends ExpenseRepository {
            public function __construct(private array $filas) {}
            public function findAllEnRango(?string $desde, ?string $hasta): array { return $this->filas; }
            public function totalEnRango(?string $desde, ?string $hasta): float
            {
                return (float) array_sum(array_column($this->filas, 'monto'));
            }
        };
        $repoVentas = new class($ventas) extends SalesRepository {
            public function __construct(private array $filas) {}
            public function findAllEnRango(?string $desde, ?string $hasta, ?int $categoriaId = null): array { return $this->filas; }
            public function totalEnRango(?string $desde, ?string $hasta, ?int $categoriaId = null): float
            {
                return (float) array_sum(array_column($this->filas, 'subtotal_categoria'));
            }
            public function topProductos(?string $desde, ?string $hasta, ?int $categoriaId = null, int $limite = 5): array { return []; }
        };
        $repoProductos = new class($alertas) extends ProductRepository {
            public function __construct(private array $filas) {}
            public function findAlertasStock(?int $categoriaId = null): array { return $this->filas; }
        };

        return new FinanceService($repoIngresos, $repoEgresos, $repoVentas, $repoProductos);
    }

    private function servicioVacio(): FinanceService
    {
        return $this->servicioConDatos([], [], []);
    }

    // ---------- dashboard ----------

    public function testElBalanceEsIngresosMenosEgresos(): void
    {
        $servicio = $this->servicioConDatos(
            [['id' => 1, 'fecha' => '2026-12-10 10:00:00', 'cliente' => null, 'subtotal_categoria' => 52.90, 'metodo_pago' => 'Efectivo']],
            [['id' => 1, 'fecha' => '2026-12-10 10:00:00', 'descripcion' => 'Venta (Efectivo)', 'monto' => 52.90, 'metodo_pago' => 'Efectivo', 'venta_id' => 1],
             ['id' => 2, 'fecha' => '2026-12-11 09:00:00', 'descripcion' => 'Aporte', 'monto' => 100.00, 'metodo_pago' => 'Efectivo', 'venta_id' => null]],
            [['id' => 1, 'fecha' => '2026-12-11 12:00:00', 'descripcion' => 'Servicios', 'monto' => 45.50, 'motivo' => 'Otro']]
        );

        $r = $servicio->dashboard('2026-12-01', '2026-12-31');

        $this->assertSame(152.90, $r['resumen']['ingresos_periodo']);
        $this->assertSame(45.50, $r['resumen']['egresos_periodo']);
        $this->assertSame(107.40, round($r['resumen']['balance_periodo'], 2));
        $this->assertSame(52.90, $r['resumen']['ventas_periodo']);
    }

    public function testLaSerieAgrupaPorDiaYSeOrdenaPorFecha(): void
    {
        $servicio = $this->servicioConDatos(
            [],
            [['id' => 1, 'fecha' => '2026-12-11 09:00:00', 'descripcion' => 'a', 'monto' => 10.0, 'metodo_pago' => 'Efectivo', 'venta_id' => null],
             ['id' => 2, 'fecha' => '2026-12-10 09:00:00', 'descripcion' => 'b', 'monto' => 5.5, 'metodo_pago' => 'Efectivo', 'venta_id' => null],
             ['id' => 3, 'fecha' => '2026-12-11 18:00:00', 'descripcion' => 'c', 'monto' => 2.5, 'metodo_pago' => 'Yape', 'venta_id' => null]],
            [['id' => 1, 'fecha' => '2026-12-11 12:00:00', 'descripcion' => 'd', 'monto' => 4.0, 'motivo' => 'Otro']]
        );

        $serie = $servicio->dashboard()['serie'];

        $this->assertSame(
            [
                ['fecha' => '2026-12-10', 'ingresos' => 5.5, 'egresos' => 0.0],
                ['fecha' => '2026-12-11', 'ingresos' => 12.5, 'egresos' => 4.0],
            ],
            $serie
        );
    }

    public function testElMovimientoDeUnaVentaReemplazaASuIngresoAutomatico(): void
    {
        $servicio = $this->servicioConDatos(
            [['id' => 7, 'fecha' => '2026-12-10 10:00:00', 'cliente' => null, 'subtotal_categoria' => 20.0, 'metodo_pago' => 'Efectivo']],
            [['id' => 9, 'fecha' => '2026-12-10 10:00:00', 'descripcion' => 'Venta (Efectivo)', 'monto' => 20.0, 'metodo_pago' => 'Efectivo', 'venta_id' => 7]],
            []
        );

        $movimientos = $servicio->dashboard()['movimientos'];

        $this->assertSame(1, count($movimientos));
        $this->assertSame('venta-7', $movimientos[0]['id']);
        $this->assertSame('Venta #7 · Mostrador', $movimientos[0]['descripcion']);
    }

    public function testLosMovimientosVanDeLoMasRecienteALoMasAntiguo(): void
    {
        $servicio = $this->servicioConDatos(
            [],
            [['id' => 1, 'fecha' => '2026-12-09 08:00:00', 'descripcion' => 'x', 'monto' => 1.0, 'metodo_pago' => 'Efectivo', 'venta_id' => null]],
            [['id' => 1, 'fecha' => '2026-12-12 08:00:00', 'descripcion' => 'y', 'monto' => 2.0, 'motivo' => 'Otro']]
        );

        $ids = array_column($servicio->dashboard()['movimientos'], 'id');

        $this->assertSame(['egreso-1', 'ingreso-1'], $ids);
    }

    // ---------- filtros ----------

    public function testRechazaRangoDeFechasInvertido(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('La fecha de inicio no puede ser mayor que la fecha fin');

        $this->servicioVacio()->dashboard('2026-12-31', '2026-12-01');
    }

    public function testRechazaFormatoDeFechaIncorrecto(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('La fecha de inicio debe tener formato YYYY-MM-DD');

        $this->servicioVacio()->dashboard('10/12/2026', null);
    }

    public function testRechazaFechaInexistente(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('La fecha de fin no es válida');

        $this->servicioVacio()->dashboard(null, '2026-02-30');
    }

    public function testRechazaCategoriaNoValida(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('La categoría no es válida');

        $this->servicioVacio()->dashboard(null, null, '0');
    }

    // ---------- registro de egresos ----------

    public function testRechazaEgresoConMontoCero(): void
    {
        try {
            $this->servicioVacio()->registrarEgreso(['descripcion' => 'Luz', 'monto' => 0], 1);
            $this->fail('Debió lanzar ValidationException');
        } catch (ValidationException $e) {
            $this->assertSame(422, $e->getCode());
        }
    }

    public function testRechazaMotivoDeEgresoDesconocido(): void
    {
        $this->expectException(ValidationException::class);
        $this->expectExceptionMessage('Motivo de egreso no válido');

        $this->servicioVacio()->registrarEgreso(['descripcion' => 'Luz', 'monto' => 10, 'motivo' => 'Regalo'], 1);
    }

    public function testRechazaDescripcionDemasiadoLarga(): void
    {
        try {
            $this->servicioVacio()->registrarEgreso(['descripcion' => str_repeat('a', 256), 'monto' => 10], 1);
            $this->fail('Debió lanzar ValidationException');
        } catch (ValidationException $e) {
            $this->assertSame(422, $e->getCode());
        }
    }
}
