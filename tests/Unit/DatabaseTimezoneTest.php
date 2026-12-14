<?php

namespace Retail\Tests\Unit;

use DateTimeImmutable;
use DateTimeZone;
use PHPUnit\Framework\TestCase;
use Retail\Config\Database;

class DatabaseTimezoneTest extends TestCase
{
    public function testUsaElDesfaseDeLima(): void
    {
        $lima = new DateTimeImmutable('2026-12-13 20:00:00', new DateTimeZone('America/Lima'));
        $this->assertSame("SET time_zone = '-05:00'", Database::comandoZonaHoraria($lima));
    }

    public function testUsaUtcCuandoPhpEstaEnUtc(): void
    {
        $utc = new DateTimeImmutable('2026-12-13 20:00:00', new DateTimeZone('UTC'));
        $this->assertSame("SET time_zone = '+00:00'", Database::comandoZonaHoraria($utc));
    }

    public function testSinArgumentoDevuelveUnComandoValido(): void
    {
        $this->assertMatchesRegularExpression("/^SET time_zone = '[+-]\\d{2}:\\d{2}'$/", Database::comandoZonaHoraria());
    }
}
