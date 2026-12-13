<?php

namespace Retail\Controllers;

use Retail\Middleware\AuthMiddleware;
use Retail\Services\SupplierService;
use Retail\Utils\Response;

class SupplierController
{
    private const ROLES_PROVEEDORES = ['administrador', 'repositor'];

    private SupplierService $service;

    public function __construct()
    {
        $this->service = new SupplierService();
    }

    public function index(): void
    {
        AuthMiddleware::requireRole(self::ROLES_PROVEEDORES);
        Response::success($this->service->listar(), 'Listado de proveedores');
    }
}
