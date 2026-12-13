<?php

namespace Retail\Exceptions;

use Exception;

/**
 * Error de negocio esperado. El código de la excepción es el estado HTTP con que
 * Response::fromException lo traduce; los servicios usan la subclase, no el número.
 */
abstract class AppException extends Exception
{
    public function __construct(string $message, int $codigoHttp)
    {
        parent::__construct($message, $codigoHttp);
    }
}
