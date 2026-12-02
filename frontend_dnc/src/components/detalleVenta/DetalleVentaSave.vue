<script setup lang="ts">
import type { DetalleVenta } from '@/models/detalle-venta'
import type { Venta } from '@/models/venta'
import type { Pantalla } from '@/models/pantalla'
import clienteApi from '@/plugins/axios'
import { formatearMoneda } from '@/helpers'
import { mensajeDeError, notify } from '@/helpers/notificaciones'
import { Button, Dialog, InputNumber, Select } from 'primevue'
import { computed, ref, watch } from 'vue'

const RUTA_API = 'detalles-venta'
const props = defineProps({
  mostrar: Boolean,
  detalleVenta: {
    type: Object as () => DetalleVenta,
    default: () => ({}) as DetalleVenta,
  },
  modoEdicion: Boolean,
})
const emit = defineEmits(['guardar', 'close'])

const ventas = ref<Venta[]>([])
const pantallas = ref<Pantalla[]>([])
const detalleVenta = ref<DetalleVenta>({ ...props.detalleVenta })

const dialogoVisible = computed({
  get: () => props.mostrar,
  set: (value) => {
    if (!value) emit('close')
  },
})

const nombrePantalla = computed(
  () =>
    detalleVenta.value.pantalla?.nombre ||
    pantallas.value.find((pantalla) => pantalla.id === detalleVenta.value.idPantalla)?.nombre ||
    `Pantalla #${detalleVenta.value.idPantalla ?? ''}`,
)

async function obtenerDatos() {
  const [resVentas, resPantallas] = await Promise.all([
    clienteApi.get('ventas'),
    clienteApi.get('pantallas'),
  ])
  ventas.value = resVentas.data
  pantallas.value = resPantallas.data
}

watch(
  () => props.mostrar,
  (nuevoValor) => {
    if (nuevoValor) {
      obtenerDatos()
      detalleVenta.value = { ...props.detalleVenta }
    }
  },
)

async function guardarCambios() {
  const cantidad = Math.max(1, Math.floor(Number(detalleVenta.value.cantidad) || 1))

  try {
    if (props.modoEdicion) {
      // En una venta ya registrada solo corrijo la cantidad: la pantalla y el
      // precio no se tocan. El backend ajusta el stock del almacén de la venta
      // y recalcula el subtotal y el total.
      await clienteApi.patch(`${RUTA_API}/${detalleVenta.value.id}`, { cantidad })
      notify.success('Cantidad actualizada y stock ajustado')
    } else {
      await clienteApi.post(RUTA_API, {
        idVenta: detalleVenta.value.idVenta,
        idPantalla: detalleVenta.value.idPantalla,
        cantidad,
        precioUnitario: Number(detalleVenta.value.precioUnitario),
      })
      notify.success('Detalle de venta guardado correctamente')
    }
    emit('guardar')
    detalleVenta.value = {} as DetalleVenta
    dialogoVisible.value = false
  } catch (error) {
    notify.error(mensajeDeError(error, 'Error al guardar el detalle de venta'))
  }
}
</script>

<template>
  <Dialog v-model:visible="dialogoVisible"
    :header="props.modoEdicion ? 'Editar Detalle de Venta' : 'Crear Detalle de Venta'" style="width: 25rem" modal>
    <div class="flex flex-column gap-3">
      <p v-if="modoEdicion" class="aviso-linea">
        <i class="pi pi-info-circle"></i>
        <span>
          Solo se puede corregir la cantidad. La pantalla y el precio unitario quedan como se
          vendieron, y el stock se ajusta automáticamente.
        </span>
      </p>

      <template v-if="modoEdicion">
        <div class="dato-fijo">
          <span>Venta</span>
          <strong>#{{ detalleVenta.idVenta }}</strong>
        </div>
        <div class="dato-fijo">
          <span>Pantalla</span>
          <strong>{{ nombrePantalla }}</strong>
        </div>
        <div class="dato-fijo">
          <span>Precio unitario</span>
          <strong>{{ formatearMoneda(detalleVenta.precioUnitario) }}</strong>
        </div>
      </template>

      <template v-else>
        <div>
          <label class="font-semibold block mb-1">Venta</label>
          <Select v-model="detalleVenta.idVenta" :options="ventas" optionLabel="id" optionValue="id"
            placeholder="Seleccione ID de Venta" class="w-full" />
        </div>
        <div>
          <label class="font-semibold block mb-1">Pantalla</label>
          <Select v-model="detalleVenta.idPantalla" :options="pantallas" optionLabel="nombre" optionValue="id"
            placeholder="Seleccione una pantalla" class="w-full" />
        </div>
        <div>
          <label class="font-semibold block mb-1">Precio Unitario (Bs.)</label>
          <InputNumber v-model="detalleVenta.precioUnitario" mode="decimal" :minFractionDigits="2" class="w-full" />
        </div>
      </template>

      <div>
        <label class="font-semibold block mb-1">Cantidad</label>
        <InputNumber v-model="detalleVenta.cantidad" :min="1" :max="99999" :allow-empty="false" class="w-full" />
        <small class="text-muted">Subtotal: {{ formatearMoneda(Number(detalleVenta.cantidad) * Number(detalleVenta.precioUnitario)) }}</small>
      </div>

      <div class="flex justify-end gap-2">
        <Button type="button" label="Cancelar" icon="pi pi-times" severity="secondary" @click="dialogoVisible = false" />
        <Button type="button" label="Guardar" icon="pi pi-save" @click="guardarCambios" />
      </div>
    </div>
  </Dialog>
</template>

<style scoped>
.aviso-linea {
  display: flex;
  gap: 0.45rem;
  align-items: flex-start;
  margin: 0;
  padding: 0.55rem 0.7rem;
  border: 1px dashed rgba(34, 211, 238, 0.45);
  border-radius: 10px;
  background: rgba(34, 211, 238, 0.1);
  color: #a5f3fc;
  font-size: 0.75rem;
  line-height: 1.4;
}

.dato-fijo {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.45rem 0.65rem;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 10px;
  background: rgba(148, 163, 184, 0.06);
  font-size: 0.85rem;
}

.dato-fijo span {
  color: #93a4c0;
}

.dato-fijo strong {
  color: #e8eefb;
  text-align: right;
}
</style>
