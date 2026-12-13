<?php

namespace Retail\Exceptions;

/** El recurso solicitado no existe (404). */
class NotFoundException extends AppException
{
    public function __construct(string $message = 'Recurso no encontrado')
    {
        parent::__construct($message, 404);
    }
}
