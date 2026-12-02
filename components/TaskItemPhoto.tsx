'use client';

import { forwardRef, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  ImageIcon,
  Images,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  useDeleteItemPhoto,
  useItemPhotoUrl,
  useUploadItemPhoto,
} from '@/hooks/useTasks';
import type { Task, TaskItem } from '@/types/task';

// Fotos de los items de una tarea (recibos, productos…). Una por item.

interface PhotoInputProps {
  /** true: en el celular abre directo la cámara trasera */
  camera?: boolean;
  label: string;
  onFile: (file: File) => void;
}

/** Selector de imagen oculto; se abre con ref.current.click() */
export const PhotoInput = forwardRef<HTMLInputElement, PhotoInputProps>(
  function PhotoInput({ camera, label, onFile }, ref) {
    return (
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture={camera ? 'environment' : undefined}
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Se limpia para poder elegir otra vez la misma foto
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    );
  }
);

const thumbButton =
  'relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg overflow-hidden transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * En la fila de un item: cámara si no tiene foto (en el celular la abre de
 * una vez), miniatura si ya tiene; la miniatura abre la foto en grande.
 */
export function ItemPhotoButton({
  task,
  item,
  uploading,
}: {
  task: Task;
  item: TaskItem;
  /** La foto se está subiendo desde otro lado (al agregar el item) */
  uploading?: boolean;
}) {
  const upload = useUploadItemPhoto();
  const cameraRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const { url, type } = useItemPhotoUrl(task.id, item.id, item.photoUploadedAt);

  const onFile = (file: File) =>
    upload.mutate({ taskId: task.id, itemId: item.id, file });

  if (upload.isPending || uploading) {
    return (
      <span
        className={`${thumbButton} text-primary-500`}
        role="status"
        aria-label={`Subiendo la foto de ${item.name}`}
      >
        <Loader2 className="w-4 h-4 animate-spin" />
      </span>
    );
  }

  if (!item.photoUploadedAt) {
    return (
      <>
        <PhotoInput
          ref={cameraRef}
          camera
          label={`Archivo de la foto de ${item.name}`}
          onFile={onFile}
        />
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          aria-label={`Tomar foto de ${item.name}`}
          title="Tomar foto"
          className={`${thumbButton} text-gray-400 dark:text-gray-500 group-hover:text-gray-500 dark:group-hover:text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700`}
        >
          <Camera className="w-4 h-4" />
        </button>
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Ver foto de ${item.name}`}
        title="Ver foto"
        className={`${thumbButton} border border-gray-200 dark:border-gray-600 hover:ring-2 hover:ring-primary-500 bg-gray-100 dark:bg-gray-700`}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="w-full h-full object-cover" />
        ) : (
          <ImageIcon className="w-4 h-4 text-gray-400" />
        )}
      </button>
      <ItemPhotoDialog
        open={open}
        onOpenChange={setOpen}
        task={task}
        item={item}
        url={url}
        type={type}
      />
    </>
  );
}

interface ItemPhotoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task;
  item: TaskItem;
  url: string | null;
  type?: string;
}

/** Foto en grande, con opciones para reemplazarla, descargarla o quitarla */
function ItemPhotoDialog({
  open,
  onOpenChange,
  task,
  item,
  url,
  type,
}: ItemPhotoDialogProps) {
  const upload = useUploadItemPhoto();
  const remove = useDeleteItemPhoto();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const busy = upload.isPending || remove.isPending;

  const onFile = (file: File) =>
    upload.mutate({ taskId: task.id, itemId: item.id, file });

  const handleRemove = async () => {
    try {
      await remove.mutateAsync({ taskId: task.id, itemId: item.id });
      onOpenChange(false);
    } catch {
      // El hook ya avisa del error
    }
  };

  const changeOpen = (next: boolean) => {
    if (!next) setConfirmRemove(false);
    onOpenChange(next);
  };

  const extension =
    { 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic' }[
      type ?? ''
    ] ?? '.jpg';
  const fileName = `foto-${
    item.name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'item'
  }${extension}`;

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="max-w-3xl w-[calc(100vw-2rem)] p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="pr-6 break-words">{item.name}</DialogTitle>
          <DialogDescription>Foto del item</DialogDescription>
        </DialogHeader>

        <div className="relative flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-900 min-h-[12rem]">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt={`Foto de ${item.name}`}
              className="max-h-[65vh] w-auto max-w-full object-contain rounded-lg"
            />
          ) : (
            <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
          )}
          {upload.isPending && (
            <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-white/60 dark:bg-gray-900/60">
              <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
            </div>
          )}
        </div>

        <PhotoInput
          ref={cameraRef}
          camera
          label="Archivo de la foto nueva"
          onFile={onFile}
        />
        <PhotoInput
          ref={galleryRef}
          label="Archivo de la galería"
          onFile={onFile}
        />

        {confirmRemove ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
            <p className="text-sm text-gray-700 dark:text-gray-300 sm:mr-auto">
              ¿Quitar la foto de este item?
            </p>
            <Button
              variant="outline"
              onClick={() => setConfirmRemove(false)}
              disabled={busy}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleRemove}
              disabled={busy}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {remove.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Sí, quitar
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => cameraRef.current?.click()}
              disabled={busy}
              className="flex items-center gap-2 sm:hidden"
            >
              <Camera className="w-4 h-4" />
              Tomar otra
            </Button>
            <Button
              variant="outline"
              onClick={() => galleryRef.current?.click()}
              disabled={busy}
              className="flex items-center gap-2"
            >
              <Images className="w-4 h-4" />
              <span className="sm:hidden">Galería</span>
              <span className="hidden sm:inline">Cambiar foto</span>
            </Button>
            {url && (
              <Button
                variant="outline"
                asChild
                className="flex items-center gap-2"
              >
                <a href={url} download={fileName}>
                  <Download className="w-4 h-4" />
                  Descargar
                </a>
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setConfirmRemove(true)}
              disabled={busy}
              className="flex items-center gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
            >
              <Trash2 className="w-4 h-4" />
              Quitar foto
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Foto para el item que se está escribiendo: se toma antes de agregarlo y se
 * sube apenas el item queda guardado.
 */
export function NewItemPhotoPicker({
  file,
  onChange,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <>
      <PhotoInput
        ref={cameraRef}
        camera
        label="Archivo de la foto del item nuevo"
        onFile={onChange}
      />
      {file ? (
        <span className="relative inline-flex flex-shrink-0">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            aria-label="Tomar otra foto para el item nuevo"
            title="Tomar otra foto"
            className="w-9 h-9 rounded-lg overflow-hidden border border-primary-500 bg-gray-100 dark:bg-gray-700"
          >
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt=""
                className="w-full h-full object-cover"
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Quitar la foto del item nuevo"
            title="Quitar foto"
            className="absolute -top-1.5 -right-1.5 w-5 h-5 inline-flex items-center justify-center rounded-full bg-gray-700 text-white shadow hover:bg-red-600"
          >
            <X className="w-3 h-3" />
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => cameraRef.current?.click()}
          aria-label="Tomar foto del item nuevo"
          title="Tomar foto"
          className="inline-flex flex-shrink-0 items-center justify-center w-9 h-9 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <Camera className="w-4 h-4" />
        </button>
      )}
    </>
  );
}
