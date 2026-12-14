<?php

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Utils\Logger;
use Retail\Utils\RequestContext;

class LoggerTest extends TestCase
{
    public function testFormatGeneraUnaLineaJsonConNivelMensajeYRequestId(): void
    {
        $linea = Logger::format('error', 'Fallo', ['detail' => 'ñandú'], 'abc12345');
        $datos = json_decode($linea, true);

        $this->assertSame('error', $datos['level']);
        $this->assertSame('Fallo', $datos['message']);
        $this->assertSame('abc12345', $datos['request_id']);
        $this->assertSame('ñandú', $datos['detail']);
        $this->assertStringNotContainsString("\n", $linea);
    }

    public function testResolveAceptaUnIdEntranteValido(): void
    {
        $this->assertSame('req-12345678', RequestContext::resolve('req-12345678'));
    }

    public function testResolveReemplazaUnIdEntranteInseguro(): void
    {
        $id = RequestContext::resolve("mal\nid;<script>");
        $this->assertMatchesRegularExpression('/^[a-f0-9]{16}$/', $id);
    }

    public function testResolveGeneraIdSiNoHayEntrante(): void
    {
        $this->assertMatchesRegularExpression('/^[a-f0-9]{16}$/', RequestContext::resolve(null));
    }
}
