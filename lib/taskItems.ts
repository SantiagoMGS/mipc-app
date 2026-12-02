import type { CreateTaskItemDto } from '@/types/task';

// Reglas de los items de una tarea, compartidas por el modal de la tarea y la
// tabla editable del detalle.

// Un campo numérico vacío queda en NaN para poder borrarlo y escribir otro
// valor; la validación lo rechaza al agregar o al guardar.
export const parseNumber = (value: string) =>
  value === '' ? NaN : Number(value);
export const showNumber = (value: number) => (Number.isNaN(value) ? '' : value);

export const emptyItem = (): CreateTaskItemDto => ({
  name: '',
  quantity: 1,
  price: NaN,
});

export function validateItem(item: CreateTaskItemDto): string | null {
  if (!item.name.trim()) return 'El nombre del item es requerido';
  if (!Number.isInteger(item.quantity) || item.quantity < 1) {
    return 'La cantidad debe ser un número entero de al menos 1';
  }
  if (Number.isNaN(item.price)) {
    return 'El precio es requerido (0 si no tiene costo)';
  }
  if (item.price < 0) return 'El precio no puede ser negativo';
  return null;
}

export const trimItem = (item: CreateTaskItemDto): CreateTaskItemDto => ({
  name: item.name.trim(),
  quantity: item.quantity,
  price: item.price,
});

export const subtotalOf = (item: CreateTaskItemDto) =>
  (item.quantity || 0) * (item.price || 0);
