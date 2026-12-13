<?php

namespace Retail\Controllers;

use Retail\Middleware\AuthMiddleware;
use Retail\Services\InvoiceService;
use Retail\Utils\Response;

class InvoiceController
{
    private const ROLES_FACTURACION = ['administrador', 'vendedor'];

    private InvoiceService $service;

    public function __construct()
    {
        $this->service = new InvoiceService();
    }

    public function index(): void
    {
        AuthMiddleware::requireRole(self::ROLES_FACTURACION);
        Response::success($this->service->listar(), 'Listado de facturas');
    }
}
