<?php

namespace Retail\Exceptions;

/** Datos o reglas de negocio no cumplidos (400), o errores por campo (422). */
class ValidationException extends AppException
{
    public function __construct(string $message = 'Datos no válidos')
    {
        parent::__construct($message, 400);
    }

    /** Errores por campo: el mensaje es un JSON {campo: error} y el código es 422. */
    public static function campos(array $errores): self
    {
        $e = new self(json_encode($errores, JSON_UNESCAPED_UNICODE));
        $e->code = 422;

        return $e;
    }
}
