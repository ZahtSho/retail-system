<?php

namespace Retail\Controllers;

use Throwable;
use Retail\Middleware\AuthMiddleware;
use Retail\Services\FinanceService;
use Retail\Utils\Request;
use Retail\Utils\Response;

class FinanceController
{
    private const ROLES_FINANZAS = ['administrador'];

    private FinanceService $service;

    public function __construct()
    {
        $this->service = new FinanceService();
    }

    public function ingresos(): void
    {
        AuthMiddleware::requireRole(self::ROLES_FINANZAS);
        Response::success($this->service->listarIngresos(), 'Listado de ingresos');
    }

    public function egresos(): void
    {
        AuthMiddleware::requireRole(self::ROLES_FINANZAS);
        Response::success($this->service->listarEgresos(), 'Listado de egresos');
    }

    public function movimientos(): void
    {
        AuthMiddleware::requireRole(self::ROLES_FINANZAS);
        Response::success($this->service->movimientos(), 'Movimientos financieros');
    }

    public function storeIngreso(): void
    {
        AuthMiddleware::requireRole(self::ROLES_FINANZAS);
        $usuario = AuthMiddleware::currentUser();
        try {
            $ingreso = $this->service->registrarIngreso(Request::input(), (int) $usuario['id']);
            Response::success($ingreso, 'Ingreso de caja registrado', 201);
        } catch (Throwable $e) {
            Response::fromException($e);
        }
    }

    public function storeEgreso(): void
    {
        AuthMiddleware::requireRole(self::ROLES_FINANZAS);
        $usuario = AuthMiddleware::currentUser();
        try {
            $egreso = $this->service->registrarEgreso(Request::input(), (int) $usuario['id']);
            Response::success($egreso, 'Egreso de caja registrado', 201);
        } catch (Throwable $e) {
            Response::fromException($e);
        }
    }
}
