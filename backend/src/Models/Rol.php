<?php

namespace Retail\Models;

/**
 * backend/src/Models/Rol.php
 * -----------------------------------------------------------------------
 * DTO plano que representa una fila de la tabla `roles`.
 * -----------------------------------------------------------------------
 */
class Rol
{
    public ?int $id;
    public string $nombre;
    public ?string $descripcion;
    public ?string $created_at;

    public function __construct(array $data = [])
    {
        $this->id = isset($data['id']) ? (int) $data['id'] : null;
        $this->nombre = $data['nombre'] ?? '';
        $this->descripcion = $data['descripcion'] ?? null;
        $this->created_at = $data['created_at'] ?? null;
    }

    public function toArray(): array
    {
        return [
            'id'          => $this->id,
            'nombre'      => $this->nombre,
            'descripcion' => $this->descripcion,
            'created_at'  => $this->created_at,
        ];
    }
}
