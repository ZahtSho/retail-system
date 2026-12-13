<?php

namespace Retail\Rules;

use Retail\Exceptions\ValidationException;

/**
 * IGV 18 % (RN-005). Regla pura: el precio de venta ya incluye IGV, así que se
 * desglosa el total en subtotal e IGV (no se suma impuesto encima).
 *
 * Se calcula en céntimos enteros para que subtotal + IGV siempre sea igual al total.
 * No genera comprobantes electrónicos (UBL/SUNAT está fuera de alcance, CH-004).
 */
class TaxRules
{
    public const TASA_IGV = 0.18;

    /**
     * @return array{subtotal: float, igv: float, total: float}
     */
    public static function desglosar(float $total): array
    {
        if ($total < 0) {
            throw new ValidationException('El total del comprobante no puede ser negativo');
        }

        $totalCentimos = (int) round($total * 100);
        $subtotalCentimos = (int) round($totalCentimos / (1 + self::TASA_IGV));
        $igvCentimos = $totalCentimos - $subtotalCentimos;

        return [
            'subtotal' => $subtotalCentimos / 100.0,
            'igv'      => $igvCentimos / 100.0,
            'total'    => $totalCentimos / 100.0,
        ];
    }
}
