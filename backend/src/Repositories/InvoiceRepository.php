<?php

namespace Retail\Repositories;

use PDO;
use RuntimeException;
use Retail\Config\Database;
use Retail\Models\Cliente;
use Retail\Models\Factura;
use Retail\Models\Venta;
use Retail\Rules\ComprobanteRules;

class InvoiceRepository
{
    private PDO $pdo;

    public function __construct()
    {
        $this->pdo = Database::getConnection();
    }

    public function findAll(): array
    {
        $stmt = $this->pdo->query("SELECT * FROM facturas ORDER BY fecha DESC, id DESC");
        return array_map(fn($row) => (new Factura($row))->toArray(), $stmt->fetchAll());
    }

    /**
     * Reserva el siguiente número de comprobante (TK-205).
     *
     * Un solo UPDATE incrementa el contador y deja el valor en LAST_INSERT_ID():
     * InnoDB bloquea la fila `correlativos` hasta el COMMIT/ROLLBACK de quien llama,
     * por lo que dos ventas simultáneas no pueden recibir el mismo número y un
     * ROLLBACK no deja huecos. Debe llamarse dentro de la transacción de la venta.
     */
    public function siguienteNumero(string $tipo = 'boleta'): string
    {
        $serie = ComprobanteRules::serie($tipo);
        $stmt = $this->pdo->prepare(
            "UPDATE correlativos SET ultimo = LAST_INSERT_ID(ultimo + 1) WHERE serie = :serie"
        );
        $stmt->execute([':serie' => $serie]);
        if ($stmt->rowCount() !== 1) {
            throw new RuntimeException("No existe el correlativo de la serie {$serie}");
        }
        return ComprobanteRules::formatearNumero($tipo, (int) $this->pdo->lastInsertId());
    }

    public function create(array $data): int
    {
        $sql = "INSERT INTO facturas
                    (numero, tipo, fecha, ruc, razon_social, email_cliente, descripcion_servicio, monto, estado, venta_id)
                VALUES
                    (:numero, :tipo, NOW(), :ruc, :razon_social, :email_cliente, :descripcion_servicio, :monto, :estado, :venta_id)";
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([
            ':numero'               => $data['numero'],
            ':tipo'                 => $data['tipo'] ?? 'boleta',
            ':ruc'                  => $data['ruc'] ?? '00000000000',
            ':razon_social'         => $data['razon_social'] ?? 'Cliente Genérico',
            ':email_cliente'        => $data['email_cliente'] ?? null,
            ':descripcion_servicio' => $data['descripcion_servicio'] ?? 'Venta de mostrador',
            ':monto'                => $data['monto'],
            ':estado'               => 'Emitido',
            ':venta_id'             => $data['venta_id'],
        ]);
        return (int) $this->pdo->lastInsertId();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare("SELECT * FROM facturas WHERE id = :id LIMIT 1");
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ? (new Factura($row))->toArray() : null;
    }
}
