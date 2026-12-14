<?php

namespace Retail\Services;

use Retail\Exceptions\ValidationException;
use Retail\Repositories\InventoryMovementRepository;
use Retail\Rules\KardexRules;

class InventoryService
{
    private InventoryMovementRepository $movimientos;

    public function __construct(?InventoryMovementRepository $movimientos = null)
    {
        $this->movimientos = $movimientos ?? new InventoryMovementRepository();
    }

    /** Kardex con filtros validados: producto, tipo, origen, rango de fechas y límite. */
    public function movimientos(array $filtros = []): array
    {
        $tipo = $filtros['tipo'] ?? null;
        if ($tipo !== null && $tipo !== '' && !in_array($tipo, KardexRules::TIPOS, true)) {
            throw new ValidationException('Tipo de movimiento no válido');
        }
        $origen = $filtros['origen'] ?? null;
        if ($origen !== null && $origen !== '' && !in_array($origen, KardexRules::ORIGENES, true)) {
            throw new ValidationException('Origen de movimiento no válido');
        }
        $productoId = $filtros['producto_id'] ?? null;
        if ($productoId !== null && $productoId !== '' && (!is_numeric($productoId) || (int) $productoId < 1)) {
            throw new ValidationException('El producto no es válido');
        }

        $desde = $this->fecha($filtros['desde'] ?? null, 'de inicio');
        $hasta = $this->fecha($filtros['hasta'] ?? null, 'de fin');
        if ($desde !== null && $hasta !== null && $desde > $hasta) {
            throw new ValidationException('La fecha de inicio no puede ser mayor que la fecha fin');
        }

        return $this->movimientos->findAll([
            'producto_id' => $productoId,
            'tipo'        => $tipo,
            'origen'      => $origen,
            'desde'       => $desde,
            'hasta'       => $hasta,
            'limite'      => $filtros['limite'] ?? null,
        ]);
    }

    private function fecha($valor, string $campo): ?string
    {
        if ($valor === null || $valor === '') {
            return null;
        }
        if (!is_string($valor) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', trim($valor))) {
            throw new ValidationException("La fecha {$campo} debe tener formato YYYY-MM-DD");
        }
        [$anio, $mes, $dia] = array_map('intval', explode('-', trim($valor)));
        if (!checkdate($mes, $dia, $anio)) {
            throw new ValidationException("La fecha {$campo} no es válida");
        }
        return trim($valor);
    }
}
