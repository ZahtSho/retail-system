<?php

namespace Retail\Controllers;

use Retail\Middleware\AuthMiddleware;
use Retail\Services\InventoryService;
use Retail\Utils\Response;

class InventoryController
{
    private const ROLES_ALMACEN = ['administrador', 'repositor'];

    private InventoryService $service;

    public function __construct()
    {
        $this->service = new InventoryService();
    }

    public function movements(): void
    {
        AuthMiddleware::requireRole(self::ROLES_ALMACEN);
        $filtros = [
            'producto_id' => $_GET['producto_id'] ?? null,
            'tipo'        => $_GET['tipo'] ?? null,
            'origen'      => $_GET['origen'] ?? null,
            'desde'       => $_GET['desde'] ?? null,
            'hasta'       => $_GET['hasta'] ?? null,
            'limite'      => $_GET['limite'] ?? null,
        ];
        Response::success($this->service->movimientos($filtros), 'Kardex de inventario');
    }
}
