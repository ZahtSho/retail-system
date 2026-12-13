<?php

namespace Retail\Controllers;

use Retail\Middleware\AuthMiddleware;
use Retail\Services\CustomerService;
use Retail\Utils\Response;

class CustomerController
{
    private const ROLES_CLIENTES = ['administrador', 'vendedor'];

    private CustomerService $service;

    public function __construct()
    {
        $this->service = new CustomerService();
    }

    public function index(): void
    {
        AuthMiddleware::requireRole(self::ROLES_CLIENTES);
        Response::success($this->service->listar(), 'Listado de clientes');
    }
}
