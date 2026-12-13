<?php

namespace Retail\Middleware;

class CorsMiddleware
{
    public static function apply(): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';

        if ($origin !== '' && self::esOrigenDeRedLocal($origin)) {
            header("Access-Control-Allow-Origin: {$origin}");
            header('Access-Control-Allow-Credentials: true');
            header('Vary: Origin');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');

        if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }

    /**
     * Acepta localhost, nombres de equipo y direcciones IPv4 privadas
     * (10/8, 172.16/12, 192.168/16 y 169.254/16) para poder exponer la
     * demo a otras laptops de la LAN sin abrirla a Internet.
     */
    private static function esOrigenDeRedLocal(string $origin): bool
    {
        if (!preg_match('#^https?://([^/:]+)(?::\d+)?$#i', $origin, $coincidencias)) {
            return false;
        }

        $host = strtolower($coincidencias[1]);

        if (in_array($host, ['localhost', '127.0.0.1', '0.0.0.0', '::1', 'host.docker.internal'], true)) {
            return true;
        }

        if (str_ends_with($host, '.local')) {
            return true;
        }

        if (!filter_var($host, FILTER_VALIDATE_IP)) {
            return !str_contains($host, '.');
        }

        return (bool) preg_match(
            '#^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.)#',
            $host
        );
    }
}
