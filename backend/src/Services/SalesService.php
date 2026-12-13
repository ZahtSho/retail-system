<?php

namespace Retail\Services;

use Retail\Exceptions\NotFoundException;
use Retail\Exceptions\UnauthorizedException;
use Retail\Repositories\IncomeRepository;
use Retail\Repositories\ProductRepository;
use Retail\Repositories\SalesRepository;
use Retail\Rules\CheckoutRules;
use Throwable;

class SalesService
{
    private SalesRepository $ventas;
    private ProductRepository $productos;
    private IncomeRepository $ingresos;
    private InvoiceService $facturas;

    /**
     * Las dependencias son opcionales para no romper a los controladores existentes;
     * en las pruebas se inyectan dobles y el servicio no toca la base de datos.
     */
    public function __construct(
        ?SalesRepository $ventas = null,
        ?ProductRepository $productos = null,
        ?IncomeRepository $ingresos = null,
        ?InvoiceService $facturas = null
    ) {
        $this->ventas = $ventas ?? new SalesRepository();
        $this->productos = $productos ?? new ProductRepository();
        $this->ingresos = $ingresos ?? new IncomeRepository();
        $this->facturas = $facturas ?? new InvoiceService();
    }

    public function listar(): array
    {
        return $this->ventas->findAll();
    }

    public function obtener(int $id): array
    {
        $venta = $this->ventas->findById($id);
        if (!$venta) {
            throw new NotFoundException('Venta no encontrada');
        }
        return $venta;
    }

    public function checkout(array $items, string $metodoPago, int $usuarioId, ?int $clienteId = null): array
    {
        if ($usuarioId < 1) {
            throw new UnauthorizedException('El cajero de la sesión no es válido');
        }
        CheckoutRules::validarMetodoPago($metodoPago);
        CheckoutRules::validarCarrito($items);

        $pdo = $this->productos->getPdo();
        $pdo->beginTransaction();
        try {
            $disponibles = $this->productos->verificarDisponibilidad($items);
            ['lineas' => $lineas, 'total' => $total] = CheckoutRules::aplicarDescuentos($disponibles);

            $ventaId = $this->ventas->create([
                'cliente_id'  => $clienteId ?: 1,
                'usuario_id'  => $usuarioId,
                'metodo_pago' => $metodoPago,
                'total'       => $total,
            ], $lineas);

            $this->productos->descontarStock($lineas);
            $this->ingresos->registrar($total, $metodoPago, $usuarioId, $ventaId);

            $venta = $this->ventas->findById($ventaId);
            $factura = $this->facturas->generar($venta);

            $pdo->commit();
            return ['venta' => $venta, 'factura' => $factura];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
