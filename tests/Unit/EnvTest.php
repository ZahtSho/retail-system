<?php

namespace Retail\Tests\Unit;

use PHPUnit\Framework\TestCase;
use Retail\Config\Env;
use RuntimeException;

class EnvTest extends TestCase
{
    protected function setUp(): void
    {
        putenv('RETAIL_TEST_VAR');
        unset($_ENV['RETAIL_TEST_VAR']);
    }

    protected function tearDown(): void
    {
        putenv('RETAIL_TEST_VAR');
        unset($_ENV['RETAIL_TEST_VAR']);
    }

    public function testRequireLanzaSiLaVariableNoExiste(): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('RETAIL_TEST_VAR');
        Env::require('RETAIL_TEST_VAR');
    }

    public function testRequireLanzaSiLaVariableEstaVacia(): void
    {
        putenv('RETAIL_TEST_VAR=');
        $this->expectException(RuntimeException::class);
        Env::require('RETAIL_TEST_VAR');
    }

    public function testRequireDevuelveElValorConfigurado(): void
    {
        putenv('RETAIL_TEST_VAR=valor');
        $this->assertSame('valor', Env::require('RETAIL_TEST_VAR'));
    }

    public function testGetUsaElValorPorDefectoSiNoExiste(): void
    {
        $this->assertSame('x', Env::get('RETAIL_TEST_VAR', 'x'));
    }
}
