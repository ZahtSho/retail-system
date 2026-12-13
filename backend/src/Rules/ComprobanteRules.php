<?php

namespace Retail\Rules;

use Retail\Exceptions\ValidationException;

/**
 * Formato de los números de comprobante (TK-205). Regla pura: el correlativo lo
 * reserva InvoiceRepository con la tabla `correlativos` (ver database/schema.sql).
 */
class ComprobanteRules
{
    private const SERIES = ['boleta' => 'B', 'factura' => 'F'];

    public static function serie(string $tipo): string
    {
        if (!isset(self::SERIES[$tipo])) {
            throw new ValidationException('Tipo de comprobante no soportado');
        }
        return self::SERIES[$tipo];
    }

    public static function formatearNumero(string $tipo, int $correlativo): string
    {
        $serie = self::serie($tipo);
        if ($correlativo < 1) {
            throw new ValidationException('El correlativo debe ser mayor a cero');
        }
        return $serie . '-' . str_pad((string) $correlativo, 10, '0', STR_PAD_LEFT);
    }
}
