<?php

namespace Retail\Rules;

use Retail\Exceptions\ValidationException;
use Retail\Utils\ExpiryPolicy;

/**
 * Reglas del checkout (RF-2.3, RF-1.10). Son puras: no consultan la base de datos,
 * por eso se prueban sin infraestructura (tests/Unit/CheckoutRulesTest.php).
 */
class CheckoutRules
{
    public const METODOS_PAGO = ['Efectivo', 'Tarjeta', 'Yape', 'Plin'];

    public static function validarMetodoPago(string $metodoPago): void
    {
        if (!in_array($metodoPago, self::METODOS_PAGO, true)) {
            throw new ValidationException('Método de pago no válido');
        }
    }

    public static function validarCarrito(array $items): void
    {
        if ($items === []) {
            throw new ValidationException('El carrito está vacío');
        }

        foreach ($items as $item) {
            if ((int) ($item['producto_id'] ?? 0) <= 0) {
                throw new ValidationException('Producto no válido en el carrito');
            }
            self::validarCantidad((int) ($item['cantidad'] ?? 0));
        }
    }

    public static function validarCantidad(int $cantidad): void
    {
        if ($cantidad <= 0) {
            throw new ValidationException('La cantidad debe ser mayor a cero');
        }
    }

    public static function validarStock(string $nombreProducto, int $stockDisponible, int $cantidad): void
    {
        if ($stockDisponible < $cantidad) {
            throw new ValidationException("Stock insuficiente para {$nombreProducto}");
        }
    }

    /**
     * Aplica el descuento por vencimiento (se calcula en el servidor, no en el cliente)
     * y devuelve las líneas con precio_base, descuento_porcentaje y precio_unitario final,
     * más el total redondeado a 2 decimales.
     *
     * @param array<int, array> $lineas cada línea trae cantidad, precio_unitario y fecha_vencimiento
     * @return array{lineas: array<int, array>, total: float}
     */
    public static function aplicarDescuentos(array $lineas, ?string $hoy = null): array
    {
        $resultado = [];
        $total = 0.0;

        foreach ($lineas as $linea) {
            $precioBase = (float) $linea['precio_unitario'];
            $vencimiento = $linea['fecha_vencimiento'] ?? null;

            $linea['precio_base'] = $precioBase;
            $linea['descuento_porcentaje'] = ExpiryPolicy::descuentoPorcentaje($vencimiento, $hoy);
            $linea['precio_unitario'] = ExpiryPolicy::precioConDescuento($precioBase, $vencimiento, $hoy);

            $total += (int) $linea['cantidad'] * $linea['precio_unitario'];
            $resultado[] = $linea;
        }

        return ['lineas' => $resultado, 'total' => round($total, 2)];
    }
}
