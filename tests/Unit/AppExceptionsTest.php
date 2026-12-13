<?php

declare(strict_types=1);

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Exceptions\AppException;
use Retail\Exceptions\ForbiddenException;
use Retail\Exceptions\NotFoundException;
use Retail\Exceptions\UnauthorizedException;
use Retail\Exceptions\ValidationException;

/**
 * Las excepciones de dominio llevan el estado HTTP como código para que
 * Response::fromException las traduzca sin que el servicio conozca HTTP.
 */
final class AppExceptionsTest extends TestCase
{
    public function testCadaExcepcionTieneSuCodigoHttp(): void
    {
        $this->assertSame(404, (new NotFoundException('x'))->getCode());
        $this->assertSame(400, (new ValidationException('x'))->getCode());
        $this->assertSame(401, (new UnauthorizedException('x'))->getCode());
        $this->assertSame(403, (new ForbiddenException('x'))->getCode());
    }

    public function testConservanElMensaje(): void
    {
        $this->assertSame('Venta no encontrada', (new NotFoundException('Venta no encontrada'))->getMessage());
    }

    public function testTodasSonAppException(): void
    {
        $this->assertInstanceOf(AppException::class, new NotFoundException('x'));
        $this->assertInstanceOf(AppException::class, new ValidationException('x'));
        $this->assertInstanceOf(\Exception::class, new ForbiddenException('x'));
    }

    public function testErroresPorCampoUsanCodigo422ConJson(): void
    {
        $e = ValidationException::campos(['nombre' => 'es obligatorio']);

        $this->assertSame(422, $e->getCode());
        $this->assertSame(['nombre' => 'es obligatorio'], json_decode($e->getMessage(), true));
    }
}
