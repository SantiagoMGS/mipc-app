'use client';

import { useRef, useState } from 'react';
import { Check, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import {
  useDeleteTaskItem,
  useSaveTaskItems,
  useUploadItemPhoto,
} from '@/hooks/useTasks';
import {
  ItemPhotoButton,
  NewItemPhotoPicker,
} from '@/components/TaskItemPhoto';
import {
  emptyItem,
  parseNumber,
  showNumber,
  subtotalOf,
  trimItem,
  validateItem,
} from '@/lib/taskItems';
import type { CreateTaskItemDto, Task, TaskItem } from '@/types/task';

// Tabla de items del detalle de la tarea: se agregan, corrigen y quitan aquí
// mismo, sin abrir el modal de edición. Cada cambio se guarda al momento.

const money = (value: number) => `$${value.toLocaleString('es-CO')}`;

const inputClass =
  'block w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 placeholder:text-gray-400 dark:placeholder:text-gray-500';

const iconButton =
  'inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

// Mismas columnas que el encabezado de la tabla (ver <th> abajo) para que los
// campos de una fila en edición queden bajo su columna desde sm
const formGrid =
  'grid grid-cols-12 gap-2 items-center sm:gap-0 sm:grid-cols-[minmax(0,1fr)_7rem_10rem_10rem_8rem]';

interface ItemFieldsProps {
  item: CreateTaskItemDto;
  onChange: (changes: Partial<CreateTaskItemDto>) => void;
  onEnter: () => void;
  onEscape?: () => void;
  labels: { name: string; quantity: string; price: string };
  namePlaceholder?: string;
  nameRef?: React.Ref<HTMLInputElement>;
  autoFocus?: boolean;
  disabled?: boolean;
  actions: React.ReactNode;
}

/** Nombre, cantidad, precio, subtotal y botones de una fila editable */
function ItemFields({
  item,
  onChange,
  onEnter,
  onEscape,
  labels,
  namePlaceholder,
  nameRef,
  autoFocus,
  disabled,
  actions,
}: ItemFieldsProps) {
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnter();
    } else if (e.key === 'Escape' && onEscape) {
      e.preventDefault();
      onEscape();
    }
  };

  return (
    <div className={formGrid}>
      <div className="col-span-12 sm:col-span-1 sm:px-2">
        <input
          ref={nameRef}
          type="text"
          aria-label={labels.name}
          placeholder={namePlaceholder}
          value={item.name}
          maxLength={500}
          autoFocus={autoFocus}
          disabled={disabled}
          onChange={(e) => onChange({ name: e.target.value })}
          onKeyDown={onKeyDown}
          className={inputClass}
        />
      </div>
      <div className="col-span-3 sm:col-span-1 sm:px-2">
        <input
          type="number"
          inputMode="numeric"
          aria-label={labels.quantity}
          placeholder="Cant."
          min="1"
          step="1"
          value={showNumber(item.quantity)}
          disabled={disabled}
          onChange={(e) => onChange({ quantity: parseNumber(e.target.value) })}
          onKeyDown={onKeyDown}
          className={`${inputClass} text-right`}
        />
      </div>
      <div className="col-span-4 sm:col-span-1 sm:px-2">
        <input
          type="number"
          inputMode="decimal"
          aria-label={labels.price}
          placeholder="$ 0"
          min="0"
          step="any"
          value={showNumber(item.price)}
          disabled={disabled}
          onChange={(e) => onChange({ price: parseNumber(e.target.value) })}
          onKeyDown={onKeyDown}
          className={`${inputClass} text-right`}
        />
      </div>
      <div className="hidden sm:block sm:px-4 text-right text-sm font-medium text-gray-500 dark:text-gray-400">
        {money(subtotalOf(item))}
      </div>
      <div className="col-span-5 sm:col-span-1 flex justify-end gap-1.5 sm:px-2">
        {actions}
      </div>
    </div>
  );
}

export default function TaskItemsTable({ task }: { task: Task }) {
  const items = task.taskItems ?? [];
  const saveItems = useSaveTaskItems();
  const uploadPhoto = useUploadItemPhoto();
  const [newPhoto, setNewPhoto] = useState<File | null>(null);
  const deleteItem = useDeleteTaskItem();

  const [newItem, setNewItem] = useState<CreateTaskItemDto>(emptyItem);
  const [newError, setNewError] = useState<string | null>(null);
  const newNameRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState<{
    id: string;
    draft: CreateTaskItemDto;
  } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<TaskItem | null>(null);

  const total = items.reduce((sum, item) => sum + subtotalOf(item), 0);
  const isAdding = saveItems.isPending && !editing;
  const isSavingEdit = saveItems.isPending && !!editing;

  const handleAdd = async () => {
    if (saveItems.isPending) return;
    const error = validateItem(newItem);
    setNewError(error);
    if (error) return;
    const submitted = newItem;
    const submittedPhoto = newPhoto;
    const existingIds = new Set(items.map((item) => item.id));
    try {
      const saved = await saveItems.mutateAsync({
        taskId: task.id,
        items: [trimItem(submitted)],
      });
      // Si ya empezó a escribir el siguiente mientras guardaba, no se borra
      setNewItem((current) => (current === submitted ? emptyItem() : current));
      setNewPhoto((current) => (current === submittedPhoto ? null : current));
      // La foto se sube cuando el item ya existe; mientras, su fila muestra
      // que está subiendo
      const created = saved.taskItems?.find(
        (item) => !existingIds.has(item.id)
      );
      if (submittedPhoto && created) {
        uploadPhoto.mutate({
          taskId: task.id,
          itemId: created.id,
          file: submittedPhoto,
        });
      }
      // Listo para escribir el siguiente
      newNameRef.current?.focus();
    } catch {
      // El hook ya avisa del error; los datos se quedan para reintentar
    }
  };

  const startEdit = (item: TaskItem) => {
    setEditing({
      id: item.id,
      draft: { name: item.name, quantity: item.quantity, price: item.price },
    });
    setEditError(null);
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editing || saveItems.isPending) return;
    const error = validateItem(editing.draft);
    setEditError(error);
    if (error) return;
    const draft = trimItem(editing.draft);
    const original = items.find((item) => item.id === editing.id);
    const unchanged =
      original &&
      original.name === draft.name &&
      original.quantity === draft.quantity &&
      original.price === draft.price;
    if (unchanged) {
      cancelEdit();
      return;
    }
    try {
      await saveItems.mutateAsync({
        taskId: task.id,
        updatedItems: [{ id: editing.id, ...draft }],
      });
      cancelEdit();
    } catch {
      // El hook ya avisa del error; la fila sigue abierta para corregir
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteItem.mutateAsync({ taskId: task.id, itemId: toDelete.id });
      if (editing?.id === toDelete.id) cancelEdit();
    } finally {
      setToDelete(null);
    }
  };

  const errorText = (message: string | null) =>
    message && (
      <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
        {message}
      </p>
    );

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full sm:table-fixed">
          <thead className="bg-gray-50 dark:bg-gray-900/50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Nombre
              </th>
              <th className="hidden sm:table-cell sm:w-28 px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Cantidad
              </th>
              <th className="hidden sm:table-cell sm:w-40 px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Precio Unitario
              </th>
              <th className="sm:w-40 px-2 sm:px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                Subtotal
              </th>
              <th className="w-[6.5rem] sm:w-32 px-1 sm:px-2 py-3">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {items.map((item) =>
              editing?.id === item.id ? (
                <tr
                  key={item.id}
                  className="bg-primary-50/50 dark:bg-gray-900/30"
                >
                  <td colSpan={5} className="px-2 py-2">
                    <ItemFields
                      item={editing.draft}
                      onChange={(changes) =>
                        setEditing({
                          ...editing,
                          draft: { ...editing.draft, ...changes },
                        })
                      }
                      onEnter={handleSaveEdit}
                      onEscape={cancelEdit}
                      labels={{
                        name: 'Nombre del item en edición',
                        quantity: 'Cantidad del item en edición',
                        price: 'Precio del item en edición',
                      }}
                      autoFocus
                      disabled={isSavingEdit}
                      actions={
                        <>
                          <button
                            type="button"
                            onClick={handleSaveEdit}
                            disabled={isSavingEdit}
                            aria-label="Aceptar cambios del item"
                            title="Aceptar (Enter)"
                            className={`${iconButton} text-white bg-primary-500 hover:bg-primary-600`}
                          >
                            {isSavingEdit ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={isSavingEdit}
                            aria-label="Descartar cambios del item"
                            title="Descartar (Esc)"
                            className={`${iconButton} text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </>
                      }
                    />
                    {errorText(editError)}
                  </td>
                </tr>
              ) : (
                <tr key={item.id} className="group">
                  <td className="pl-3 pr-2 sm:px-4 py-3 text-sm text-gray-800 dark:text-gray-200 break-words">
                    {item.name}
                    <span className="block sm:hidden text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {item.quantity} × {money(item.price)}
                    </span>
                  </td>
                  <td className="hidden sm:table-cell px-4 py-3 text-sm text-gray-800 dark:text-gray-200 text-right">
                    {item.quantity}
                  </td>
                  <td className="hidden sm:table-cell px-4 py-3 text-sm text-gray-800 dark:text-gray-200 text-right">
                    {money(item.price)}
                  </td>
                  <td className="px-2 sm:px-4 py-3 text-sm font-medium text-gray-800 dark:text-gray-200 text-right whitespace-nowrap">
                    {money(item.quantity * item.price)}
                  </td>
                  <td className="px-1 sm:px-2 py-2">
                    <div className="flex justify-end sm:gap-1">
                      <ItemPhotoButton
                        task={task}
                        item={item}
                        uploading={
                          uploadPhoto.isPending &&
                          uploadPhoto.variables?.itemId === item.id
                        }
                      />
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label={`Editar ${item.name}`}
                        title="Editar item"
                        className={`${iconButton} text-gray-400 dark:text-gray-500 group-hover:text-gray-500 dark:group-hover:text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDelete(item)}
                        aria-label={`Quitar ${item.name}`}
                        title="Quitar item"
                        className={`${iconButton} text-gray-400 dark:text-gray-500 group-hover:text-gray-500 dark:group-hover:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            )}

            {items.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400"
                >
                  Esta tarea aún no tiene items. Agrega el primero aquí abajo.
                </td>
              </tr>
            )}

            {/* Fila para agregar: siempre a la mano, Enter guarda */}
            <tr>
              <td colSpan={5} className="px-2 py-3">
                <ItemFields
                  item={newItem}
                  onChange={(changes) => {
                    setNewItem({ ...newItem, ...changes });
                    if (newError) setNewError(null);
                  }}
                  onEnter={handleAdd}
                  labels={{
                    name: 'Nombre del item nuevo',
                    quantity: 'Cantidad del item nuevo',
                    price: 'Precio del item nuevo',
                  }}
                  namePlaceholder="Escribe un item nuevo…"
                  nameRef={newNameRef}
                  // Los campos siguen activos mientras guarda: así el foco vuelve
                  // al nombre apenas termina, para escribir el siguiente
                  actions={
                    <>
                      <NewItemPhotoPicker
                        file={newPhoto}
                        onChange={setNewPhoto}
                      />
                      <button
                        type="button"
                        onClick={handleAdd}
                        disabled={isAdding}
                        className="inline-flex items-center justify-center gap-1.5 h-9 px-3 flex-1 sm:flex-none rounded-lg text-sm font-medium text-white bg-primary-500 hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isAdding ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        Añadir
                      </button>
                    </>
                  }
                />
                {errorText(newError)}
              </td>
            </tr>
          </tbody>
          <tfoot className="bg-gray-50 dark:bg-gray-900/50">
            <tr>
              <td
                colSpan={3}
                className="hidden sm:table-cell px-4 py-3 text-sm font-semibold text-gray-800 dark:text-gray-200 text-right"
              >
                Total:
              </td>
              <td className="sm:hidden px-4 py-3 text-sm font-semibold text-gray-800 dark:text-gray-200 text-right">
                Total:
              </td>
              <td className="px-2 sm:px-4 py-3 text-sm font-bold text-gray-800 dark:text-gray-200 text-right whitespace-nowrap">
                {money(total)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <ConfirmDialog
        isOpen={!!toDelete}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Quitar item"
        message={`¿Quitar "${toDelete?.name ?? ''}" de esta tarea?`}
        confirmText="Quitar"
        cancelText="Cancelar"
        type="danger"
        isConfirmDisabled={deleteItem.isPending}
      />
    </>
  );
}
