/* Prueba de punta a punta contra la API real (Postgres en Docker).
   - Venta con fecha y hora: se guarda y se devuelve igual en detalle y listado.
   - Compra: se edita solo stock y fecha; costo y producto no cambian. */

const API = process.env.API || 'http://127.0.0.1:51001/api/v1'
let token = ''
let fallas = 0

function ok(cond, msg, extra) {
  if (cond) {
    console.log('OK   ' + msg)
  } else {
    fallas++
    console.log('FALLA ' + msg + (extra !== undefined ? ' -> ' + JSON.stringify(extra) : ''))
  }
}

async function call(method, path, body) {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const texto = await res.text()
  let data = null
  try {
    data = texto ? JSON.parse(texto) : null
  } catch {
    data = texto
  }
  return { status: res.status, data }
}

function hhmm(iso) {
  const d = new Date(iso)
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}

const login = await call('POST', '/auth/login', { nombreUsuario: 'admin', clave: '123456' })
ok(login.status === 201 || login.status === 200, 'login admin responde 2xx', login)
token = login.data?.access_token || login.data?.token || login.data?.accessToken || ''
ok(!!token, 'login devuelve token', Object.keys(login.data ?? {}))

const almacenes = (await call('GET', '/almacenes')).data
const pantallas = (await call('GET', '/pantallas')).data
const inventario = (await call('GET', '/inventario-almacen')).data
const proveedores = (await call('GET', '/proveedores')).data

const almacen = almacenes?.[0]
const proveedor = proveedores?.[0]
ok(!!almacen && !!proveedor, 'hay almacén y proveedor', { almacen: almacen?.id, proveedor: proveedor?.id })

const conStock = (inventario ?? []).filter(
  (i) => Number(i.idAlmacen) === Number(almacen.id) && Number(i.cantidad) > 2,
)
const pantallaVenta =
  pantallas.find((p) => p.id === conStock[0]?.idPantalla) ?? pantallas[0]
ok(!!pantallaVenta, 'hay pantalla con stock para vender', {
  id: pantallaVenta?.id,
  stock: conStock[0]?.cantidad,
})

const stockDe = async (idPantalla) => {
  const lista = (await call('GET', '/inventario-almacen')).data ?? []
  const fila = lista.find(
    (i) => Number(i.idPantalla) === Number(idPantalla) && Number(i.idAlmacen) === Number(almacen.id),
  )
  return Number(fila?.cantidad ?? 0)
}

/* ---------------------------- 1) VENTA ---------------------------- */

const stockAntesVenta = await stockDe(pantallaVenta.id)
const fechaVenta = '2026-11-28T14:35'

const venta = await call('POST', '/ventas', {
  idUsuario: 1,
  idAlmacen: Number(almacen.id),
  nombreCliente: 'PRUEBA E2E VENTA',
  documentoCliente: '998877',
  tipoPago: 'EFECTIVO',
  fecha: fechaVenta,
  detalles: [
    {
      idVenta: 1,
      idPantalla: Number(pantallaVenta.id),
      cantidad: 2,
      precioUnitario: Number(pantallaVenta.precioVenta),
    },
  ],
})
ok(venta.status === 201, 'venta creada (201)', venta)
const ventaCreada = venta.data
ok(hhmm(ventaCreada?.fecha) === '14:35', 'la venta guarda 14:35 (respuesta POST)', ventaCreada?.fecha)
ok(
  Number(ventaCreada?.total) === Number((2 * Number(pantallaVenta.precioVenta)).toFixed(2)),
  'total de la venta calculado por el backend',
  ventaCreada?.total,
)

const ventaDetalle = await call('GET', '/ventas/' + ventaCreada.id)
ok(hhmm(ventaDetalle.data?.fecha) === '14:35', 'detalle GET /ventas/:id conserva 14:35', ventaDetalle.data?.fecha)
ok(
  ventaDetalle.data?.detalles?.[0]?.pantalla?.nombre === pantallaVenta.nombre,
  'la línea conserva la pantalla vendida',
  ventaDetalle.data?.detalles?.[0]?.pantalla?.nombre,
)

const listadoVentas = await call('GET', '/ventas')
const enListado = (listadoVentas.data ?? []).find((v) => v.id === ventaCreada.id)
ok(!!enListado, 'la venta aparece en el listado')
ok(hhmm(enListado?.fecha) === '14:35', 'el listado muestra la hora 14:35', enListado?.fecha)

ok((await stockDe(pantallaVenta.id)) === stockAntesVenta - 2, 'la venta descontó 2 del stock')

/* --------------------------- 2) COMPRA ---------------------------- */

const pantallaCompra = pantallas.find((p) => p.id !== pantallaVenta.id) ?? pantallaVenta
const costoOriginal = 123.45
const stockAntesCompra = await stockDe(pantallaCompra.id)

const compra = await call('POST', '/compras', {
  idProveedor: Number(proveedor.id),
  idUsuario: 1,
  idAlmacen: Number(almacen.id),
  detalles: [
    { idCompra: 1, idPantalla: Number(pantallaCompra.id), cantidad: 5, costoUnitario: costoOriginal },
  ],
})
ok(compra.status === 201, 'compra creada (201)', compra)
const compraCreada = compra.data
ok(
  (await stockDe(pantallaCompra.id)) === stockAntesCompra + 5,
  'la compra sumó 5 al stock',
  { antes: stockAntesCompra, despues: await stockDe(pantallaCompra.id) },
)

// Simulo exactamente lo que manda el formulario en edición: misma pantalla y
// mismo costo (solo lectura), cantidad nueva y fecha nueva.
const fechaCompra = '2026-11-20T09:15'
const linea = compraCreada.detalles[0]
const edicion = await call('PATCH', '/compras/' + compraCreada.id, {
  idProveedor: Number(proveedor.id),
  idAlmacen: Number(almacen.id),
  fecha: fechaCompra,
  detalles: [
    {
      idCompra: Number(compraCreada.id),
      idPantalla: Number(linea.idPantalla),
      cantidad: 8,
      costoUnitario: Number(linea.costoUnitario),
    },
  ],
})
ok(edicion.status === 200, 'PATCH de compra responde 200', edicion)

const compraEditada = edicion.data
const lineaEditada = compraEditada?.detalles?.[0]
ok(hhmm(compraEditada?.fecha) === '09:15', 'la compra guarda la nueva fecha/hora 09:15', compraEditada?.fecha)
ok(Number(lineaEditada?.cantidad) === 8, 'la cantidad (stock) cambió a 8', lineaEditada?.cantidad)
ok(
  Number(lineaEditada?.costoUnitario) === costoOriginal,
  'el costo unitario NO cambió (' + costoOriginal + ')',
  lineaEditada?.costoUnitario,
)
ok(
  Number(lineaEditada?.idPantalla) === Number(pantallaCompra.id) &&
    lineaEditada?.pantalla?.nombre === pantallaCompra.nombre,
  'el producto de la línea NO cambió',
  { id: lineaEditada?.idPantalla, nombre: lineaEditada?.pantalla?.nombre },
)
ok(
  Number(compraEditada?.total) === Number((8 * costoOriginal).toFixed(2)),
  'total recalculado con el costo original',
  compraEditada?.total,
)
ok(
  Number(compraEditada?.proveedor?.id) === Number(proveedor.id),
  'el proveedor se mantiene',
  compraEditada?.proveedor?.id,
)

const stockFinal = await stockDe(pantallaCompra.id)
ok(stockFinal === stockAntesCompra + 8, 'el stock quedó en +8 respecto del inicio', {
  antes: stockAntesCompra,
  final: stockFinal,
})

const compraPersistida = await call('GET', '/compras/' + compraCreada.id)
ok(
  hhmm(compraPersistida.data?.fecha) === '09:15' &&
    Number(compraPersistida.data?.detalles?.[0]?.costoUnitario) === costoOriginal,
  'la compra releída conserva fecha y costo',
)

console.log('\nRESUMEN', {
  ventaId: ventaCreada?.id,
  ventaFecha: ventaCreada?.fecha,
  compraId: compraCreada?.id,
  compraFecha: compraEditada?.fecha,
  costo: lineaEditada?.costoUnitario,
  stockCompra: stockFinal,
  fallas,
})
process.exit(fallas ? 1 : 0)
