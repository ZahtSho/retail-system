<?php

namespace Retail\Controllers;

use Retail\Config\Database;
use Retail\Utils\Response;
use Throwable;

/**
 * GET /api/health: comprobación de salud para Docker, CI y monitoreo.
 * Pública (sin sesión) y sin datos sensibles: solo informa si la app y MySQL responden.
 */
class HealthController
{
    public function check(): void
    {
        $baseDeDatosActiva = $this->baseDeDatosActiva();
        $datos = [
            'status'   => $baseDeDatosActiva ? 'ok' : 'degraded',
            'database' => $baseDeDatosActiva ? 'up' : 'down',
            'time'     => date('c'),
        ];

        if (!$baseDeDatosActiva) {
            Response::json([
                'success' => false,
                'message' => 'Servicio degradado',
                'error'   => 'Servicio degradado',
                'data'    => $datos,
            ], 503);
        }

        Response::success($datos, 'Servicio operativo');
    }

    private function baseDeDatosActiva(): bool
    {
        try {
            Database::connect()->query('SELECT 1');
            return true;
        } catch (Throwable $e) {
            error_log('[health] ' . get_class($e) . ': ' . $e->getMessage());
            return false;
        }
    }
}
