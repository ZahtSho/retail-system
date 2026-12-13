<?php

namespace Retail\Utils;

use Throwable;

/**
 * Formato único de respuesta JSON: { success, message, data }
 */
class Response
{
    public static function json($data, int $code = 200): void
    {
        http_response_code($code);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function success($data = null, string $message = 'OK', int $code = 200): void
    {
        self::json([
            'success' => true,
            'message' => $message,
            'data'    => $data,
        ], $code);
    }

    public static function error(string $message, int $code = 400, $data = null): void
    {
        self::json([
            'success' => false,
            'message' => $message,
            'error'   => $message,
            'data'    => $data,
        ], $code);
    }

    public static function fromException(Throwable $e): void
    {
        $code = (int) $e->getCode();
        if ($code === 422) {
            $details = json_decode($e->getMessage(), true);
            self::json([
                'success' => false,
                'message' => 'Errores de validación',
                'error'   => 'Errores de validación',
                'data'    => is_array($details) ? $details : $e->getMessage(),
            ], 422);
        }

        // Solo se muestra el mensaje de errores propios (4xx). Cualquier otro error
        // (PDOException, fallos internos) se registra y se responde de forma genérica.
        $esControlado = !($e instanceof \PDOException) && $code >= 400 && $code < 500;
        if (!$esControlado) {
            error_log(sprintf('[%s] %s en %s:%d', get_class($e), $e->getMessage(), $e->getFile(), $e->getLine()));
            self::error('Error interno del servidor', 500);
        }

        self::error($e->getMessage() ?: 'Error en la operación', $code);
    }
}
