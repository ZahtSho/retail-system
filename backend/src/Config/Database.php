<?php

namespace Retail\Config;

use PDO;
use PDOException;

/**
 * Única conexión PDO a MySQL (consultas preparadas).
 */

class Database
{
    private static ?PDO $conexion = null;

    /** Crea una conexión nueva. Lanza PDOException si MySQL no está disponible. */
    public static function connect(): PDO
    {
        $host = Env::get('DB_HOST', 'localhost');
        $name = Env::get('DB_NAME', 'planet_color');
        $user = Env::get('DB_USER', 'root');
        $pass = Env::get('DB_PASS', '');
        $charset = Env::get('DB_CHARSET', 'utf8mb4');

        $dsn = "mysql:host={$host};dbname={$name};charset={$charset}";
        $opciones = [
            // La sesión de MySQL usa la misma zona horaria que PHP (Issue #35).
            PDO::MYSQL_ATTR_INIT_COMMAND => self::comandoZonaHoraria(),
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ];

        return new PDO($dsn, $user, $pass, $opciones);
    }

    /**
     * Fija la zona horaria de la sesión de MySQL con el desfase actual de PHP, para que
     * NOW(), CURDATE() y las columnas TIMESTAMP coincidan con la hora de la aplicación.
     */
    public static function comandoZonaHoraria(?\DateTimeInterface $ahora = null): string
    {
        $ahora ??= new \DateTimeImmutable('now');
        return "SET time_zone = '" . $ahora->format('P') . "'";
    }

    /** Conexión compartida de la petición. Si falla, responde 500 genérico y registra el motivo. */
    public static function getConnection(): PDO
    {
        if (self::$conexion instanceof PDO) {
            return self::$conexion;
        }

        try {
            self::$conexion = self::connect();
        } catch (PDOException $e) {
            error_log('[Database] ' . $e->getMessage());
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
