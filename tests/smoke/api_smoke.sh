#!/usr/bin/env bash
# Prueba de humo de la API contra una BD real (schema.sql + seed.sql).
# Uso:  BASE=http://127.0.0.1:8000 bash tests/smoke/api_smoke.sh
# Requiere: curl y jq. Devuelve código 1 si alguna comprobación falla.
set -u
BASE="${BASE:-http://127.0.0.1:8000}"
JAR="$(mktemp)"
FALLOS=0

comprobar() { # descripcion esperado obtenido
  if [ "$2" = "$3" ]; then echo "  OK   $1"; else echo "  FAIL $1 (esperado '$2', obtenido '$3')"; FALLOS=$((FALLOS+1)); fi
}
estado() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
json()   { curl -s "$@"; }

echo "== Salud =="
comprobar "/api/health sin sesión -> 200" 200 "$(estado "$BASE/api/health")"

echo "== Autenticación =="
comprobar "sin sesión -> 401" 401 "$(estado "$BASE/api/products")"
comprobar "credenciales incorrectas -> 401" 401 "$(estado -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -d '{"email":"admin@planetcolor.test","password":"mal"}')"
comprobar "login admin -> 200" 200 "$(estado -c "$JAR" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -d '{"email":"admin@planetcolor.test","password":"admin123"}')"
comprobar "/auth/me con sesión -> 200" 200 "$(estado -b "$JAR" "$BASE/api/auth/me")"

crear_publicar() { # codigo precio stock [fecha_vencimiento]
  local venc=()
  [ -n "${4:-}" ] && venc=(-F "fecha_vencimiento=$4")
  local id
  id=$(json -b "$JAR" -X POST "$BASE/api/products/drafts" -F "nombre=Prueba $1" -F "codigo_barra=$1" \
        -F categoria_id=1 -F proveedor_id=1 -F "precio=$2" -F "stock=$3" "${venc[@]}" | jq -r '.data.id')
  curl -s -o /dev/null -b "$JAR" -X POST "$BASE/api/products/drafts/$id/publish" -F "precio=$2" -F "stock=$3" "${venc[@]}"
  echo "$id"
}

SUF="$(date +%s)"
echo "== Control de acceso por rol (finanzas) =="
comprobar "finanzas sin sesión -> 401" 401 "$(estado "$BASE/api/finance/dashboard")"
comprobar "finanzas con administrador -> 200" 200 "$(estado -b "$JAR" "$BASE/api/finance/dashboard")"
JARV="$(mktemp)"
curl -s -o /dev/null -c "$JARV" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
     -d '{"email":"vendedor@planetcolor.test","password":"admin123"}'
comprobar "finanzas con vendedor -> 403" 403 "$(estado -b "$JARV" "$BASE/api/finance/dashboard")"
comprobar "registrar egreso con vendedor -> 403" 403 "$(estado -b "$JARV" -X POST "$BASE/api/expenses" -H 'Content-Type: application/json' -d '{"descripcion":"x","monto":1}')"
rm -f "$JARV"
comprobar "rango de fechas invertido -> 400" 400 "$(estado -b "$JAR" "$BASE/api/finance/dashboard?desde=2026-12-31&hasta=2026-12-01")"
comprobar "dashboard trae resumen con balance" "true" "$(json -b "$JAR" "$BASE/api/finance/dashboard" | jq -r '.data.resumen | has("balance_periodo")')"

echo "== Productos: crear y publicar =="
ID=$(crear_publicar "SMK-$SUF" 10 5)
comprobar "borrador publicado tiene id" "true" "$([ -n "$ID" ] && [ "$ID" != "null" ] && echo true || echo false)"
comprobar "código de barras duplicado -> 400" 400 "$(estado -b "$JAR" -X POST "$BASE/api/products/drafts" -F "nombre=Dup" -F "codigo_barra=SMK-$SUF" -F categoria_id=1 -F proveedor_id=1)"

echo "== Checkout y stock =="
comprobar "venta de 2 unidades -> 201" 201 "$(estado -b "$JAR" -X POST "$BASE/api/sales/checkout" -H 'Content-Type: application/json' -d "{\"metodo_pago\":\"Efectivo\",\"items\":[{\"producto_id\":$ID,\"cantidad\":2}]}")"
comprobar "stock queda en 3" 3 "$(json -b "$JAR" "$BASE/api/products/$ID" | jq -r '.data.stock')"
comprobar "cantidad mayor al stock -> 400" 400 "$(estado -b "$JAR" -X POST "$BASE/api/sales/checkout" -H 'Content-Type: application/json' -d "{\"metodo_pago\":\"Efectivo\",\"items\":[{\"producto_id\":$ID,\"cantidad\":99}]}")"
comprobar "stock no cambia tras el rechazo" 3 "$(json -b "$JAR" "$BASE/api/products/$ID" | jq -r '.data.stock')"

echo "== Vencimiento en checkout =="
ID5=$(crear_publicar "SMK-V5-$SUF" 10 5 "$(date -d '+5 days' +%F)")
T=$(json -b "$JAR" -X POST "$BASE/api/sales/checkout" -H 'Content-Type: application/json' -d "{\"metodo_pago\":\"Efectivo\",\"items\":[{\"producto_id\":$ID5,\"cantidad\":1}]}" | jq -r '.data.venta.total')
comprobar "vence en 5 días: 20 % de descuento (total 8.00)" "8.00" "$(printf '%.2f' "$T")"
IDV=$(crear_publicar "SMK-VV-$SUF" 10 5 "$(date -d '-3 days' +%F)")
T=$(json -b "$JAR" -X POST "$BASE/api/sales/checkout" -H 'Content-Type: application/json' -d "{\"metodo_pago\":\"Efectivo\",\"items\":[{\"producto_id\":$IDV,\"cantidad\":1}]}" | jq -r '.data.venta.total')
comprobar "vencido: sin descuento (total 10.00)" "10.00" "$(printf '%.2f' "$T")"

echo "== Correlativo de comprobantes (TK-205): ventas simultáneas =="
# Cada cajero usa su propia sesión: PHP bloquea el archivo de sesión y serializaría
# las peticiones que comparten cookie, ocultando la condición de carrera.
IDC=$(crear_publicar "SMK-C-$SUF" 10 20)
JARS=()
for i in 1 2 3 4 5; do
  J="$(mktemp)"; JARS+=("$J")
  curl -s -o /dev/null -c "$J" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' \
       -d '{"email":"admin@planetcolor.test","password":"admin123"}'
done
SALIDA="$(mktemp -d)"
for i in 1 2 3 4 5; do
  curl -s -o "$SALIDA/$i.json" -w '%{http_code}\n' -b "${JARS[$((i-1))]}" -X POST "$BASE/api/sales/checkout" \
       -H 'Content-Type: application/json' \
       -d "{\"metodo_pago\":\"Efectivo\",\"items\":[{\"producto_id\":$IDC,\"cantidad\":1}]}" > "$SALIDA/$i.code" &
done
wait
EXITOS=$(cat "$SALIDA"/*.code | grep -c '^201$')
comprobar "5 ventas simultáneas -> 5 respuestas 201" 5 "$EXITOS"
DISTINTOS=$(jq -r '.data.factura.numero' "$SALIDA"/*.json | sort -u | wc -l | tr -d ' ')
comprobar "5 comprobantes con número distinto" 5 "$DISTINTOS"
for J in "${JARS[@]}"; do rm -f "$J"; done
rm -rf "$SALIDA"

echo
echo "Fallos: $FALLOS"
rm -f "$JAR"
[ "$FALLOS" -eq 0 ]
