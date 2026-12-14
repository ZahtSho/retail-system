<?php

namespace Retail\Controllers;

use Throwable;
use Retail\Middleware\AuthMiddleware;
use Retail\Services\InventoryService;
use Retail\Utils\Response;

class InventoryController
{
    /** El Kardex lo consultan administrador y repositor. */
    private const ROLES_KARDEX = ['administrador', 'repositor'];

    private InventoryService $service;

    public function __construct()
    {
        $this->service = new InventoryService();
    }

    public function movements(): void
    {
        AuthMiddleware::requireRole(self::ROLES_KARDEX);
        $filtros = [
            'producto_id' => $_GET['producto_id'] ?? null,
            'tipo'        => $_GET['tipo'] ?? null,
            'origen'      => $_GET['origen'] ?? null,
            'desde'       => $_GET['desde'] ?? null,
            'hasta'       => $_GET['hasta'] ?? null,
            'limite'      => $_GET['limite'] ?? null,
        ];
        try {
            Response::success($this->service->movimientos($filtros), 'Kardex de inventario');
        } catch (Throwable $e) {
            Response::fromException($e);
        }
    }
}
