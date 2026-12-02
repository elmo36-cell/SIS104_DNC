<script setup lang="ts">
import type { Almacen } from '@/models/almacen'
import type { Pantalla } from '@/models/pantalla'
import type { Usuario } from '@/models/usuario'
import type { TipoPago } from '@/models/venta'
import DetallePago from '@/components/pago/DetallePago.vue'
import clienteApi from '@/plugins/axios'
import { useSesionStore } from '@/stores'
import { METODOS_PAGO } from '@/config/pagos'
import { aFechaLocal, cantidadEntera, formatearMoneda } from '@/helpers'
import { coincideBusqueda } from '@/helpers/busqueda'
import { mensajeDeError, notify } from '@/helpers/notificaciones'
import {
  Button,
  Checkbox,
  Dialog,
  InputGroup,
  InputGroupAddon,
  InputNumber,
  InputText,
  Select,
} from 'primevue'
import { computed, ref, watch } from 'vue'

const sesion = useSesionStore()
const props = defineProps({ mostrar: Boolean })
const emit = defineEmits(['guardar', 'close', 'factura'])

const almacenes = ref<Almacen[]>([])
const pantallas = ref<Pantalla[]>([])
const clientesRegistrados = ref<Usuario[]>([])

const idAlmacen = ref<number | null>(null)
const tipoCliente = ref<'SIN_REGISTRAR' | 'REGISTRADO'>('SIN_REGISTRAR')
const idClienteSeleccionado = ref<number | null>(null)
const nombreCliente = ref('S/N')
// El NIT / CI arranca vacío: si no se escribe nada, al guardar se manda "0".
const documentoCliente = ref('')
const tipoPago = ref<TipoPago>('TRANSFERENCIA BANCARIA')
const generarFactura = ref(true)
// Fecha y hora de la venta: la cargo con el momento actual, se puede ajustar y
// se manda al backend para que quede guardada con su hora en la factura.
const fechaVenta = ref(aFechaLocal(new Date()))

const almacenBloqueado = computed(
  () => sesion.rol === 'VENDEDOR' && sesion.tieneSucursal,
)

// Panel de cobro: leo el vuelto para avisarlo al guardar y lo reinicio en cada
// apertura para no arrastrar el efectivo de una venta anterior.
const panelPago = ref<InstanceType<typeof DetallePago> | null>(null)
const nombreAlmacenSeleccionado = computed(
  () => almacenes.value.find((almacen) => almacen.id === idAlmacen.value)?.nombre ?? '',
)

const mostrarFormNuevoCliente = ref(false)
const nuevoClienteUsuario = ref('')
const nuevoClienteCorreo = ref('')
const nuevoClienteTelefono = ref('')
const nuevoClienteDocumento = ref('')
const nuevoClienteClave = ref('')

// Dejo el alta rápida en blanco (incluida la contraseña) para no arrastrar lo
// que se escribió en una venta anterior.
function limpiarFormularioClienteRapido() {
  nuevoClienteUsuario.value = ''
  nuevoClienteCorreo.value = ''
  nuevoClienteTelefono.value = ''
  nuevoClienteDocumento.value = ''
  nuevoClienteClave.value = ''
}

// El alta rápida se puede abrir en cualquier modo; al crear el cliente se pasa
// a "Cliente registrado", así que en ese cambio cierro el formulario.
const modoClienteRegistrado = computed(() => tipoCliente.value === 'REGISTRADO')

watch(modoClienteRegistrado, (registrado) => {
  if (registrado) mostrarFormNuevoCliente.value = false
})

// Si el navegador alcanzó a autocompletar algo mientras el formulario estaba
// cerrado, al abrirlo lo vuelvo a dejar en blanco.
watch(mostrarFormNuevoCliente, (abierto) => {
  if (abierto) limpiarFormularioClienteRapido()
})

// Buscador de clientes registrados: filtro por nombre y NIT / CI (y también el
// teléfono, que suele dictarse en caja) para no abrir una lista larga a ojo.
const busquedaCliente = ref('')
const clientesFiltrados = computed(() =>
  clientesRegistrados.value.filter((usuario) =>
    coincideBusqueda(busquedaCliente.value, [
      usuario.nombreUsuario,
      usuario.nombre,
      usuario.primerApellido,
      usuario.segundoApellido,
      usuario.documento,
      usuario.telefono,
    ]),
  ),
)

// Nombre para la factura: uso nombre y apellidos si los cargó y, si no, el
// nombre de usuario.
function nombreCompletoCliente(cliente: Usuario): string {
  return (
    [cliente.nombre, cliente.primerApellido, cliente.segundoApellido]
      .filter(Boolean)
      .join(' ') || cliente.nombreUsuario
  )
}

const idPantalla = ref<number | null>(null)

// Buscador de productos: filtro la lista que alimenta al selector por nombre,
// código SKU, marca y modelo para no recorrer el catálogo entero a mano.
const busquedaPantalla = ref('')
const pantallasFiltradas = computed(() =>
  pantallas.value.filter((pantalla) =>
    coincideBusqueda(busquedaPantalla.value, [
      pantalla.nombre,
      pantalla.codigo,
      pantalla.modelo?.nombre,
      pantalla.modelo?.marca?.nombre,
    ]),
  ),
)

// Si la búsqueda deja una sola pantalla, la preselecciono para que el cajero no
// tenga que abrir el selector. Si hay varias y la elegida desaparece, paso a la
// primera coincidencia para que el selector no muestre un id oculto.
watch(busquedaPantalla, () => {
  const filtradas = pantallasFiltradas.value
  if (filtradas.length === 1) {
    idPantalla.value = filtradas[0]?.id ?? null
    return
  }
  const sigueVisible = filtradas.some((p) => p.id === idPantalla.value)
  if (!sigueVisible) idPantalla.value = filtradas[0]?.id ?? null
})

const cantidad = ref<number>(1)
const detalles = ref<
  {
    idPantalla: number
    nombre: string
    cantidad: number
    precioUnitario: number
  }[]
>([])

const dialogoVisible = computed({
  get: () => props.mostrar,
  set: (value) => {
    if (!value) emit('close')
  },
})

// Traigo almacenes, pantallas y clientes en paralelo. Si quien vende es
// vendedor lo dejo fijo en su sucursal, aunque el formulario traiga otra.
async function cargarDatos() {
  const [resAlm, resPan, resUsu] = await Promise.all([
    clienteApi.get('almacenes'),
    clienteApi.get('pantallas'),
    clienteApi.get('usuarios').catch(() => ({ data: [] })),
  ])
  almacenes.value = resAlm.data
  pantallas.value = resPan.data
  clientesRegistrados.value = (resUsu.data as Usuario[]).filter((u) => u.rol === 'CLIENTE')

  if (almacenes.value.length > 0 && !idAlmacen.value) {
    idAlmacen.value = almacenes.value[0]?.id ?? null
  }
  if (sesion.rol === 'VENDEDOR' && sesion.tieneSucursal) {
    idAlmacen.value = sesion.idAlmacen
  }
  // Si el catálogo trae una sola pantalla, ya viene seleccionada.
  if (pantallas.value.length > 0 && !idPantalla.value) {
    idPantalla.value = pantallas.value[0]?.id ?? null
  }
}

// Dejo la venta en blanco (cliente, productos, cobro y fecha/hora actual) al
// abrir el diálogo y también al guardar, para no arrastrar datos de la anterior.
function limpiarVenta() {
  detalles.value = []
  tipoCliente.value = 'SIN_REGISTRAR'
  idClienteSeleccionado.value = null
  busquedaCliente.value = ''
  nombreCliente.value = 'S/N'
  documentoCliente.value = ''
  limpiarFormularioClienteRapido()
  mostrarFormNuevoCliente.value = false
  busquedaPantalla.value = ''
  idPantalla.value = pantallas.value[0]?.id ?? null
  panelPago.value?.reiniciar()
  cantidad.value = 1
  tipoPago.value = 'TRANSFERENCIA BANCARIA'
  generarFactura.value = true
  fechaVenta.value = aFechaLocal(new Date())
  if (sesion.rol === 'VENDEDOR' && sesion.tieneSucursal) {
    idAlmacen.value = sesion.idAlmacen
  }
}

watch(
  () => props.mostrar,
  async (val) => {
    if (!val) return
    await cargarDatos()
    limpiarVenta()
  },
)

// Al elegir un cliente registrado piso el "S/N" y el "0" de la venta anónima
// con sus datos reales, que es lo que se imprime en la factura.
function seleccionarClienteRegistrado(cliente: Usuario) {
  idClienteSeleccionado.value = cliente.id
  nombreCliente.value = nombreCompletoCliente(cliente)
  documentoCliente.value = cliente.documento ?? ''
}

// Cambio de tipo de cliente: al volver a "sin registrar" dejo los valores por
// defecto (S/N y 0) y al pasar a "registrado" limpio esos dos campos para que
// el cajero escriba o elija un cliente, sin que el S/N se cuele en la factura.
function cambiarTipoCliente() {
  idClienteSeleccionado.value = null
  busquedaCliente.value = ''
  limpiarFormularioClienteRapido()
  if (tipoCliente.value === 'SIN_REGISTRAR') {
    nombreCliente.value = 'S/N'
    documentoCliente.value = ''
    return
  }
  nombreCliente.value = ''
  documentoCliente.value = ''
}

// Al presionar el botón +: si la pantalla ya está en la lista, AUMENTA su cantidad
function agregarItem() {
  const p = pantallas.value.find((x) => x.id === idPantalla.value)
  if (!p) {
    notify.warn('Selecciona una pantalla de la lista')
    return
  }

  const cantAgregar = cantidadEntera(cantidad.value)
  const existente = detalles.value.find((d) => d.idPantalla === p.id)

  if (existente) {
    existente.cantidad += cantAgregar
  } else {
    detalles.value.push({
      idPantalla: p.id,
      nombre: p.nombre,
      cantidad: cantAgregar,
      precioUnitario: Number(p.precioVenta),
    })
  }

  cantidad.value = 1
}

function cambiarCantidadItem(indice: number, delta: number) {
  const articulo = detalles.value[indice]
  if (!articulo) return
  const nueva = articulo.cantidad + delta
  if (nueva >= 1) {
    articulo.cantidad = nueva
  }
}

// La cantidad también se puede escribir directo en la línea; la mantengo como
// entero positivo para que el total no quede en NaN si borran el campo.
function fijarCantidad(articulo: { cantidad: number }, valor: number | null | undefined) {
  // Mientras el campo queda vacío no toco nada: PrimeVue lo repone al salir.
  if (valor === null || valor === undefined) return
  articulo.cantidad = cantidadEntera(valor)
}

function quitarItem(indice: number) {
  detalles.value.splice(indice, 1)
}

// Alta rápida desde la caja: creo el cliente, lo dejo seleccionado y la venta
// sigue cargada, así el cajero no tiene que salir del diálogo.
async function registrarNuevoClienteRapido() {
  if (!nuevoClienteUsuario.value || !nuevoClienteCorreo.value || !nuevoClienteClave.value) {
    notify.warn('Completa usuario, correo y contraseña para registrar al cliente')
    return
  }
  try {
    const res = await clienteApi.post('usuarios', {
      nombreUsuario: nuevoClienteUsuario.value,
      correo: nuevoClienteCorreo.value,
      telefono: nuevoClienteTelefono.value,
      documento: nuevoClienteDocumento.value,
      clave: nuevoClienteClave.value,
      rol: 'CLIENTE',
      activo: true,
    })
    const creado: Usuario = res.data
    clientesRegistrados.value.push(creado)
    // Dejo el modo "registrado" y el cliente elegido automáticamente, y limpio
    // la búsqueda para que la fila nueva se vea resaltada en la lista.
    tipoCliente.value = 'REGISTRADO'
    busquedaCliente.value = ''
    idClienteSeleccionado.value = creado.id
    nombreCliente.value = nombreCompletoCliente(creado)
    documentoCliente.value = creado.documento ?? ''
    mostrarFormNuevoCliente.value = false
    limpiarFormularioClienteRapido()
    notify.success(`Cliente "${creado.nombreUsuario}" registrado y seleccionado`)
  } catch (error) {
    notify.error(mensajeDeError(error, 'Error al registrar el cliente'))
  }
}

const totalVenta = computed(() =>
  detalles.value.reduce((acc, d) => acc + Number(d.cantidad) * Number(d.precioUnitario), 0),
)

// Valido lo mínimo, mando la venta y, si corresponde, traigo la venta completa
// para abrir la factura. El total lo calcula el backend, no lo mando yo.
async function guardarCambios() {
  if (!idAlmacen.value) {
    notify.warn('Selecciona un almacén de salida')
    return
  }
  if (detalles.value.length === 0) {
    notify.warn('Agrega al menos una pantalla a la venta')
    return
  }
  if (!nombreCliente.value.trim()) {
    notify.warn('Ingresa el nombre del cliente')
    return
  }
  try {
    const { data: creada } = await clienteApi.post('ventas', {
      idUsuario: Number(sesion.userId || 1),
      idAlmacen: Number(idAlmacen.value),
      nombreCliente: nombreCliente.value.trim() || 'S/N',
      documentoCliente: documentoCliente.value.trim() || '0',
      tipoPago: tipoPago.value,
      // Fecha y hora en hora local, tal como se muestran en el formulario.
      ...(fechaVenta.value ? { fecha: fechaVenta.value } : {}),
      detalles: detalles.value.map((d) => ({
        idPantalla: Number(d.idPantalla),
        cantidad: Number(d.cantidad),
        precioUnitario: Number(d.precioUnitario),
      })),
    })

    // La venta ya quedó registrada: si falla la carga de la factura no la doy
    // por fallida ni dejo el formulario cargado para que no se guarde dos veces.
    if (generarFactura.value && creada?.id) {
      try {
        const { data: completa } = await clienteApi.get(`ventas/${creada.id}`)
        emit('factura', completa)
      } catch {
        notify.warn('La venta se registró, pero no se pudo cargar la factura')
      }
    }

    // Leo el vuelto y la forma de pago antes de limpiar el formulario: al quedar
    // el total en cero el panel se reinicia y perdería el monto.
    const cambio = panelPago.value?.cambio ?? 0
    const pagoEnEfectivo = tipoPago.value === 'EFECTIVO'

    emit('guardar')
    dialogoVisible.value = false
    limpiarVenta()
    notify.success('Venta registrada exitosamente')
    if (pagoEnEfectivo && cambio > 0) {
      notify.info(`Cambio a devolver: ${formatearMoneda(cambio)}`)
    }
  } catch (error) {
    notify.error(mensajeDeError(error, 'Error al registrar la venta'))
  }
}
</script>

<template>
  <Dialog v-model:visible="dialogoVisible" header="Registrar Nueva Venta" :style="{ width: '38rem' }" modal>
    <div class="d-flex flex-column gap-3 pt-2">
      <!-- Orden del formulario de lo general a lo particular: primero quién
           compra (cliente), después desde qué sucursal sale la mercadería
           (almacén), luego qué se lleva (pantallas) y al final cómo paga. -->
      <!-- Opciones de Cliente: Sin registrar / Registrado / Nuevo Usuario -->
      <div class="p-3 rounded border">
        <div class="d-flex justify-content-between align-articulos-center mb-2 flex-wrap gap-2">
          <div class="d-flex gap-3">
            <label class="d-flex align-articulos-center gap-1" style="cursor: pointer">
              <input type="radio" value="SIN_REGISTRAR" v-model="tipoCliente" @change="cambiarTipoCliente" />
              <span>Cliente sin registrar</span>
            </label>
            <label class="d-flex align-articulos-center gap-1" style="cursor: pointer">
              <input type="radio" value="REGISTRADO" v-model="tipoCliente" @change="cambiarTipoCliente" />
              <span>Cliente registrado</span>
            </label>
          </div>

          <Button type="button" :label="mostrarFormNuevoCliente ? 'Cancelar Registro' : 'Registrar Cliente'"
            size="small" severity="info" title="Dar de alta un cliente nuevo y seleccionarlo"
            @click="mostrarFormNuevoCliente = !mostrarFormNuevoCliente" />
        </div>

        <!-- Formulario para crear usuario cliente ahí mismo. Le pongo
             autocomplete="off" y nombres que no parecen de login para que el
             navegador no lo rellene con las credenciales del que está logueado. -->
        <div v-if="mostrarFormNuevoCliente" class="p-3 mb-3 rounded border" autocomplete="off">
          <div class="fw-bold mb-2 small">Nuevo Usuario Cliente</div>
          <div class="row g-2">
            <div class="col-6">
              <InputText v-model="nuevoClienteUsuario" placeholder="Nombre de Usuario" class="w-100"
                name="nuevo-cliente-usuario" autocomplete="off" />
            </div>
            <div class="col-6">
              <InputText v-model="nuevoClienteCorreo" placeholder="Correo electrónico" class="w-100"
                name="nuevo-cliente-correo" autocomplete="off" />
            </div>
            <div class="col-6">
              <InputText v-model="nuevoClienteTelefono" placeholder="Teléfono" class="w-100"
                name="nuevo-cliente-telefono" autocomplete="off" />
            </div>
            <div class="col-6">
              <InputText v-model="nuevoClienteDocumento" placeholder="NIT / CI" class="w-100"
                name="nuevo-cliente-documento" autocomplete="off" />
            </div>
            <div class="col-6">
              <InputText v-model="nuevoClienteClave" type="password" placeholder="Contraseña (mín. 6)"
                class="w-100" name="nuevo-cliente-clave" autocomplete="new-password" />
            </div>
          </div>
          <div class="text-end mt-2">
            <Button type="button" label="Crear y Seleccionar Cliente" size="small"
              @click="registrarNuevoClienteRapido" />
          </div>
        </div>

        <!-- Buscador de cliente registrado: los resultados se eligen con un
             clic en la misma lista, sin desplegable aparte. -->
        <div v-if="tipoCliente === 'REGISTRADO'" class="mb-2">
          <label class="fw-semibold d-block mb-1 small">Buscar Cliente Registrado</label>
          <InputGroup>
            <InputGroupAddon><i class="pi pi-search"></i></InputGroupAddon>
            <InputText v-model="busquedaCliente" type="text" placeholder="Nombre, NIT / CI o teléfono" />
          </InputGroup>

          <div v-if="clientesFiltrados.length > 0" class="lista-clientes mt-2">
            <button v-for="cliente in clientesFiltrados" :key="cliente.id" type="button"
              class="cliente-opcion" :class="{ 'is-activo': cliente.id === idClienteSeleccionado }"
              @click="seleccionarClienteRegistrado(cliente)">
              <span class="fw-semibold">{{ cliente.nombreUsuario }}</span>
              <small class="text-muted">
                {{ nombreCompletoCliente(cliente) }} · NIT / CI {{ cliente.documento || 'S/N' }}
              </small>
            </button>
          </div>
          <small v-else class="text-muted d-block mt-2">
            {{ clientesRegistrados.length === 0
              ? 'No hay clientes registrados todavía.'
              : 'Ningún cliente coincide con la búsqueda.' }}
          </small>

          <small v-if="busquedaCliente.trim() && clientesFiltrados.length > 0" class="text-muted">
            {{ clientesFiltrados.length }} de {{ clientesRegistrados.length }} clientes
          </small>
        </div>

        <!-- Nombre y NIT/CI -->
        <div class="row g-2">
          <div class="col-12 col-md-7">
            <label class="fw-semibold d-block mb-1 small">Nombre Cliente</label>
            <InputText v-model="nombreCliente" class="w-100" placeholder="S/N" />
          </div>
          <div class="col-12 col-md-5">
            <label class="fw-semibold d-block mb-1 small">NIT / CI</label>
            <InputText v-model="documentoCliente" class="w-100" placeholder="NIT / CI" />
          </div>
        </div>
      </div>

      <!-- Almacén y fecha/hora de la venta -->
      <div class="row g-2">
        <div class="col-12 col-md-6">
          <label class="fw-semibold d-block mb-1">Almacén de Salida</label>
          <Select v-model="idAlmacen" :options="almacenes" optionLabel="nombre" optionValue="id"
            placeholder="Seleccione almacén" class="w-100" :disabled="almacenBloqueado" />
          <small v-if="almacenBloqueado" class="text-muted">
            Tu usuario solo puede vender desde la sucursal que tiene asignada.
          </small>
        </div>
        <div class="col-12 col-md-6">
          <label class="fw-semibold d-block mb-1">Fecha y hora de la venta</label>
          <input v-model="fechaVenta" type="datetime-local" class="form-control" />
          <small class="text-muted">Se registra la hora en que se hace la venta.</small>
        </div>
      </div>

      <!-- Buscador de productos: filtra la lista antes de elegir la pantalla -->
      <div>
        <label class="fw-semibold d-block mb-1">Buscar pantalla</label>
        <InputGroup class="buscador-pantalla">
          <InputGroupAddon><i class="pi pi-search"></i></InputGroupAddon>
          <InputText v-model="busquedaPantalla" type="text"
            placeholder="Buscar por nombre, código SKU, marca o modelo" />
        </InputGroup>
        <small v-if="busquedaPantalla.trim()" class="text-muted">
          {{ pantallasFiltradas.length }} de {{ pantallas.length }} pantallas
          <template v-if="pantallasFiltradas.length === 1">· seleccionada automáticamente</template>
        </small>
      </div>

      <!-- Selección de Pantalla y Cantidad -->
      <div class="row g-2 align-articulos-end">
        <div class="col-12 col-md-6">
          <label class="fw-semibold d-block mb-1">Pantalla</label>
          <Select v-model="idPantalla" :options="pantallasFiltradas" optionLabel="nombre" optionValue="id"
            placeholder="Seleccione pantalla" class="w-100">
            <template #option="slotProps">
              <div class="d-flex flex-column">
                <span class="fw-semibold">{{ slotProps.option.nombre }}</span>
                <small class="text-muted">
                  {{ slotProps.option.codigo }} · {{ slotProps.option.modelo?.marca?.nombre }}
                  {{ slotProps.option.modelo?.nombre }} · Bs. {{ slotProps.option.precioVenta }}
                </small>
              </div>
            </template>
          </Select>
          <small v-if="pantallasFiltradas.length === 0" class="text-muted">
            No se encontraron pantallas con esa búsqueda.
          </small>
        </div>
        <div class="col-6 col-md-3">
          <label class="fw-semibold d-block mb-1">Cantidad a sumar</label>
          <InputNumber v-model="cantidad" :min="1" inputClass="w-100 text-center" class="w-100" />
        </div>
        <div class="col-6 col-md-3">
          <Button type="button" label="+ Añadir / Sumar" class="w-100" @click="agregarItem" />
        </div>
      </div>

      <!-- Lista de ítems con botones - y + para aumentar/disminuir cantidad -->
      <div v-if="detalles.length > 0" class="border rounded p-2">
        <div v-for="(articulo, idx) in detalles" :key="articulo.idPantalla"
          class="d-flex justify-content-between align-articulos-center border-bottom py-2 gap-2">
          <div class="flex-grow-1">
            <div class="fw-bold">{{ articulo.nombre }}</div>
            <div class="small text-muted">Bs. {{ articulo.precioUnitario.toFixed(2) }} c/u</div>
          </div>

          <!-- Cantidad escribible, además de los botones - y + -->
          <div class="d-flex align-articulos-center gap-1">
            <Button type="button" label="-" size="small" severity="secondary" @click="cambiarCantidadItem(idx, -1)" />
            <InputNumber :model-value="articulo.cantidad" :min="1" :max="99999" :allow-empty="false"
              inputClass="text-center" class="cantidad-item"
              @update:model-value="(valor) => fijarCantidad(articulo, valor)" />
            <Button type="button" label="+" size="small" severity="info" @click="cambiarCantidadItem(idx, 1)" />
          </div>

          <div class="fw-bold text-end" style="min-width: 90px">
            Bs. {{ (articulo.cantidad * articulo.precioUnitario).toFixed(2) }}
          </div>

          <Button type="button" label="Quitar" severity="danger" text size="small" @click="quitarItem(idx)" />
        </div>
      </div>

      <div class="row g-2 align-articulos-end">
        <div class="col-12 col-md-6">
          <label class="fw-semibold d-block mb-1">Método de pago</label>
                          <Select v-model="tipoPago" :options="METODOS_PAGO" optionLabel="etiqueta" optionValue="valor"
                  class="w-100" />
        </div>
        <div class="col-12 col-md-6 d-flex align-articulos-center gap-2 pb-2">
          <Checkbox v-model="generarFactura" :binary="true" inputId="facturaCheck" />
          <label for="facturaCheck" class="mb-0 fw-semibold">Generar factura al guardar</label>
        </div>
      </div>

      <!-- Cobro según el método: vuelto en efectivo, QR o cuentas de destino -->
      <DetallePago ref="panelPago" :tipo-pago="tipoPago" :total="totalVenta"
        :nota-efectivo="`Cobra en caja en ${nombreAlmacenSeleccionado || 'la sucursal'} y entrega el cambio.`" />

      <div class="text-end fw-bold fs-5">Total Venta: Bs. {{ totalVenta.toFixed(2) }}</div>

      <div class="d-flex justify-content-end gap-2">
        <Button type="button" label="Cancelar" severity="secondary" @click="dialogoVisible = false" />
        <Button type="button" label="Guardar Venta" :disabled="detalles.length === 0" @click="guardarCambios" />
      </div>
    </div>
  </Dialog>
</template>

<style scoped>
/* Resultados del buscador de clientes: filas clicables con la elegida
   resaltada, en una lista con scroll para no estirar el diálogo. */
.lista-clientes {
  max-height: 9rem;
  overflow-y: auto;
  border: 1px solid #dee2e6;
  border-radius: 0.375rem;
}

.cliente-opcion {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0.35rem 0.6rem;
  border: 0;
  background: transparent;
  text-align: left;
}

.cliente-opcion + .cliente-opcion {
  border-top: 1px solid #dee2e6;
}

.cliente-opcion:hover {
  background: rgba(13, 110, 253, 0.08);
}

.cliente-opcion.is-activo {
  background: rgba(13, 110, 253, 0.14);
}

/* Buscador de pantallas más grande: es el paso que más se usa en caja. */
.buscador-pantalla :deep(input) {
  padding-top: 0.6rem;
  padding-bottom: 0.6rem;
  font-size: 1.05rem;
}

/* Cantidad de la línea: se escribe directo o con los botones - y +. */
.cantidad-item {
  width: 4.5rem;
}

.cantidad-item :deep(input) {
  width: 100%;
  padding: 0.25rem 0.25rem;
  text-align: center;
  font-weight: 700;
}
</style>
