<?php

namespace Retail\Exceptions;

/** El usuario está identificado pero no puede realizar la acción (403). */
class ForbiddenException extends AppException
{
    public function __construct(string $message = 'Acción no permitida')
    {
        parent::__construct($message, 403);
    }
}
