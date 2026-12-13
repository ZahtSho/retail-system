<?php

namespace Retail\Routes;

use Retail\Controllers\HealthController;
use Retail\Utils\Response;

if ($method !== 'GET') {
    Response::error('Método no permitido para /health', 405);
}

(new HealthController())->check();
