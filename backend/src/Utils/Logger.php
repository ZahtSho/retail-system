<?php

namespace Retail\Utils;

/**
 * Logs estructurados (una línea JSON) hacia stderr mediante error_log (12-Factor XI).
 */
class Logger
{
    /** Formatea una entrada de log. Pura: no escribe nada, por eso se prueba sin efectos. */
    public static function format(string $nivel, string $mensaje, array $contexto, string $requestId): string
    {
        return json_encode(
            ['level' => $nivel, 'message' => $mensaje, 'request_id' => $requestId] + $contexto,
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        );
    }

    public static function error(string $mensaje, array $contexto = []): void
    {
        error_log(self::format('error', $mensaje, $contexto, RequestContext::id()));
    }

    public static function info(string $mensaje, array $contexto = []): void
    {
        error_log(self::format('info', $mensaje, $contexto, RequestContext::id()));
    }
}
