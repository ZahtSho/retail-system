<?php

namespace Retail\Services;

use Retail\Exceptions\NotFoundException;
use Retail\Exceptions\ValidationException;
use Retail\Repositories\ExpenseRepository;
use Retail\Repositories\InventoryMovementRepository;
use Retail\Repositories\ProductRepository;
use Retail\Repositories\PurchaseRepository;
use Retail\Rules\KardexRules;
use Throwable;

class PurchaseService
{
    private PurchaseRepository $repo;
    private ProductRepository $productos;
    private ExpenseRepository $egresos;
    private InventoryMovementRepository $movimientos;

    /** Dependencias opcionales: en las pruebas se inyectan dobles y no se toca la base de datos. */
    public function __construct(
        ?PurchaseRepository $repo = null,
        ?ProductRepository $productos = null,
        ?ExpenseRepository $egresos = null,
        ?InventoryMovementRepository $movimientos = null
    ) {
        $this->repo = $repo ?? new PurchaseRepository();
        $this->productos = $productos ?? new ProductRepository();
        $this->egresos = $egresos ?? new ExpenseRepository();
        $this->movimientos = $movimientos ?? new InventoryMovementRepository();
    }

    public function listar(): array
    {
        return $this->repo->findAll();
    }

    public function obtener(int $id): array
    {
        $compra = $this->repo->findById($id);
        if (!$compra) {
            throw new NotFoundException('Compra no encontrada');
        }
        return $compra;
    }

    /**
     * RF-2.4: registra la compra, suma el stock de cada producto, deja la entrada en el
     * Kardex y genera el egreso de caja asociado, todo en una sola transacción.
     */
    public function registrar(array $data, int $usuarioId): array
    {
        $proveedorId = (int) ($data['proveedor_id'] ?? 0);
        if ($proveedorId <= 0) {
            throw new ValidationException('Debe seleccionar un proveedor');
        }

        $items = $data['items'] ?? $data['detalles'] ?? [];
        if (!is_array($items) || $items === []) {
            throw new ValidationException('La compra debe tener al menos un producto');
        }

        $pdo = $this->repo->getPdo();
        $pdo->beginTransaction();
        try {
            $lineas = [];
            $total = 0.0;

            foreach ($items as $item) {
                $productoId = (int) ($item['producto_id'] ?? $item['productoId'] ?? 0);
                $cantidad = (int) ($item['cantidad'] ?? 0);
                if ($productoId <= 0) {
                    throw new ValidationException('Cada línea debe tener un producto válido');
                }
                if ($cantidad <= 0) {
                    throw new ValidationException('La cantidad de cada producto debe ser mayor a cero');
                }

                $producto = $this->productos->findParaCompra($productoId);
                if (!$producto) {
                    throw new NotFoundException("Producto no encontrado (id {$productoId})");
                }

                if (array_key_exists('precio_unitario', $item)) {
                    $precio = (float) $item['precio_unitario'];
                } elseif (array_key_exists('precio', $item)) {
                    $precio = (float) $item['precio'];
                } else {
                    $precio = (float) $producto['precio'];
                }
                if ($precio < 0) {
                    throw new ValidationException('El precio unitario no puede ser negativo');
                }

                $lineas[] = [
                    'producto_id'     => $productoId,
                    'nombre'          => $producto['nombre'],
                    'cantidad'        => $cantidad,
                    'precio_unitario' => round($precio, 2),
                ];
                $total += $cantidad * $precio;
            }

            $total = round($total, 2);
            $fecha = $data['fecha'] ?? null;
            if (is_string($fecha) && trim($fecha) === '') {
                $fecha = null;
            }
            $compraId = $this->repo->create([
                'proveedor_id' => $proveedorId,
                'usuario_id'   => $usuarioId,
                'fecha'        => $fecha,
                'total'        => $total,
            ], $lineas);

            foreach ($lineas as $linea) {
                $stock = $this->productos->incrementarStock($linea['producto_id'], $linea['cantidad']);
                $this->movimientos->registrar(KardexRules::entradaDeCompra(
                    $linea['producto_id'],
                    $usuarioId,
                    $linea['cantidad'],
                    $stock['stock_anterior'],
                    $stock['stock_nuevo'],
                    $compraId,
                    $linea['nombre']
                ));
            }

            $proveedor = $this->repo->nombreProveedor($proveedorId) ?? 'Proveedor';
            $comprobante = $data['comprobante'] ?? $data['documento'] ?? null;
            $egresoId = $this->egresos->registrarCompra(
                $total,
                $usuarioId,
                $compraId,
                $proveedor,
                $comprobante !== null ? trim((string) $comprobante) : null
            );

            $compra = $this->repo->findById($compraId);
            $pdo->commit();

            return [
                'compra'    => $compra,
                'egreso_id' => $egresoId,
            ];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
