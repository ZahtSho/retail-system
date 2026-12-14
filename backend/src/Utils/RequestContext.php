<?php

namespace Retail\Utils;

/**
 * Identificador de la petición actual (X-Request-Id). Une la respuesta con las líneas del log.
 */
class RequestContext
{
    private static ?string $id = null;

    /** Acepta el id enviado por el cliente solo si tiene un formato seguro; si no, genera uno nuevo. */
    public static function resolve(?string $entrante): string
    {
        if ($entrante !== null && preg_match('/^[A-Za-z0-9-]{8,64}$/', $entrante) === 1) {
            return $entrante;
        }
        return bin2hex(random_bytes(8));
    }

    public static function id(): string
    {
        if (self::$id === null) {
            self::$id = self::resolve($_SERVER['HTTP_X_REQUEST_ID'] ?? null);
        }
        return self::$id;
    }
}
