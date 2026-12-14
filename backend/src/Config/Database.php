<?php

namespace Retail\Config;

use PDO;
use PDOException;
use Retail\Utils\Logger;

/**
 * Única conexión PDO a MySQL (consultas preparadas).
 */

class Database
{
    private static ?PDO $conexion = null;

    /** Crea una conexión nueva. Lanza RuntimeException si falta configuración y PDOException si MySQL no está disponible. */
    public static function connect(): PDO
    {
        // Sin valores por defecto: si falta la configuración, la aplicación falla de forma explícita.
        $host = Env::require('DB_HOST');
        $name = Env::require('DB_NAME');
        $user = Env::require('DB_USER');
        $pass = (string) Env::get('DB_PASS', '');
        $charset = Env::get('DB_CHARSET', 'utf8mb4');

        $dsn = "mysql:host={$host};dbname={$name};charset={$charset}";
        $opciones = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ];

        return new PDO($dsn, $user, $pass, $opciones);
    }

    /** Conexión compartida de la petición. Si falla, responde 500 genérico y registra el motivo. */
    public static function getConnection(): PDO
    {
        if (self::$conexion instanceof PDO) {
            return self::$conexion;
        }

        try {
            self::$conexion = self::connect();
        } catch (PDOException | \RuntimeException $e) {
            Logger::error('Fallo al conectar con la base de datos', ['exception' => get_class($e), 'detail' => $e->getMessage()]);
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode([
                'success' => false,
                'message' => 'Error de conexión a la base de datos',
                'error'   => 'Error de conexión a la base de datos',
                'data'    => null,
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        return self::$conexion;
    }
}
