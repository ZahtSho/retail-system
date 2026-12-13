<?php

namespace Retail\Controllers;

use Retail\Middleware\AuthMiddleware;
use Retail\Services\ReportService;
use Retail\Utils\Response;

class ReportController
{
    private const ROLES_REPORTES = ['administrador'];

    private ReportService $service;

    public function __construct()
    {
        $this->service = new ReportService();
    }

    public function index(): void
    {
        AuthMiddleware::requireRole(self::ROLES_REPORTES);
        Response::success($this->service->catalogo(), 'Catálogo de reportes');
    }

    public function summary(): void
    {
        Response::success($this->service->resumen(), 'Resumen obtenido');
    }

    public function inventory(): void
    {
        AuthMiddleware::requireRole(self::ROLES_REPORTES);
        Response::success($this->service->inventario(), 'Reporte de inventario');
    }

    public function profits(): void
    {
        AuthMiddleware::requireRole(self::ROLES_REPORTES);
        Response::success($this->service->ganancias(), 'Reporte de ganancias');
    }
}
