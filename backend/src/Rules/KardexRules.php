<?php

namespace Retail\Rules;

/**
 * Reglas del Kardex (RF-1.11): cada entrada o salida de stock deja un movimiento con
 * stock anterior y stock nuevo. Reglas puras: se prueban sin base de datos.
 */
class KardexRules
{
    public const TIPOS = ['entrada', 'salida', 'ajuste'];
    public const ORIGENES = ['compra', 'venta', 'ajuste', 'inventario_inicial', 'devolucion'];

    /**
     * Movimientos de salida de una venta, uno por línea. Si el mismo producto aparece
     * dos veces en el carrito, la segunda línea parte del stock que dejó la primera.
     *
     * @param array<int, array> $lineas cada línea trae producto_id, nombre, cantidad y stock (antes de vender)
     * @return array<int, array>
     */
    public static function salidasDeVenta(array $lineas, int $usuarioId, int $ventaId): array
    {
        $stockActual = [];
        $movimientos = [];

        foreach ($lineas as $linea) {
            $productoId = (int) $linea['producto_id'];
            $cantidad = (int) $linea['cantidad'];
            $anterior = $stockActual[$productoId] ?? (int) ($linea['stock'] ?? 0);
            $nuevo = $anterior - $cantidad;
            $stockActual[$productoId] = $nuevo;

            $movimientos[] = [
                'producto_id'    => $productoId,
                'usuario_id'     => $usuarioId,
                'tipo'           => 'salida',
                'cantidad'       => -$cantidad,
                'stock_anterior' => $anterior,
                'stock_nuevo'    => $nuevo,
                'origen'         => 'venta',
                'referencia_id'  => $ventaId,
                'motivo'         => "Venta #{$ventaId} - " . ($linea['nombre'] ?? "producto {$productoId}"),
            ];
        }

        return $movimientos;
    }

    /** Movimiento de entrada de una línea de compra. */
    public static function entradaDeCompra(
        int $productoId,
        int $usuarioId,
        int $cantidad,
        int $stockAnterior,
        int $stockNuevo,
        int $compraId,
        string $nombreProducto
    ): array {
        return [
            'producto_id'    => $productoId,
            'usuario_id'     => $usuarioId,
            'tipo'           => 'entrada',
            'cantidad'       => $cantidad,
            'stock_anterior' => $stockAnterior,
            'stock_nuevo'    => $stockNuevo,
            'origen'         => 'compra',
            'referencia_id'  => $compraId,
            'motivo'         => "Compra #{$compraId} - {$nombreProducto}",
        ];
    }
}
