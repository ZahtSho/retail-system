<?php

namespace Retail\Exceptions;

/** Credenciales ausentes o incorrectas (401). */
class UnauthorizedException extends AppException
{
    public function __construct(string $message = 'No autenticado')
    {
        parent::__construct($message, 401);
    }
}
