# syntax=docker/dockerfile:1

# ---- Etapa 1: dependencias de producción (sin PHPUnit) ----
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --optimize-autoloader --no-scripts

# ---- Etapa 2: imagen de ejecución ----
FROM php:8.2-apache

RUN docker-php-ext-install pdo_mysql \
    && a2enmod rewrite

COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/zz-retail.ini

WORKDIR /var/www/html
COPY backend ./backend
COPY frontend ./frontend
COPY --from=vendor /app/vendor ./vendor

# Las fotos subidas se guardan aquí; en compose es un volumen para que sobrevivan al contenedor.
RUN mkdir -p backend/public/uploads \
    && chown -R www-data:www-data backend/public/uploads

EXPOSE 80
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=5 \
    CMD curl -fsS http://localhost/api/health || exit 1
