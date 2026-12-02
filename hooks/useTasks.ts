import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tasksService } from '@/lib/api';
import { Task, CreateTaskDto, UpdateTaskDto, TaskFilters } from '@/types/task';
import { useToast } from './use-toast';
import { compressImage, UPLOAD_LIMIT_BYTES } from '@/lib/compress-image';

// ==================== QUERY KEYS ====================
export const taskKeys = {
  all: ['tasks'] as const,
  lists: () => [...taskKeys.all, 'list'] as const,
  list: (filters?: TaskFilters) => [...taskKeys.lists(), filters] as const,
  details: () => [...taskKeys.all, 'detail'] as const,
  detail: (id: string) => [...taskKeys.details(), id] as const,
};

// ==================== QUERIES ====================

/**
 * Hook para obtener lista de tareas con filtros
 */
export function useTasks(filters?: TaskFilters) {
  return useQuery({
    queryKey: taskKeys.list(filters),
    queryFn: () => tasksService.getAll(filters),
  });
}

/**
 * Hook para obtener una tarea por ID
 */
export function useTask(id: string) {
  return useQuery({
    queryKey: taskKeys.detail(id),
    queryFn: () => tasksService.getById(id),
    enabled: !!id,
  });
}

// ==================== MUTATIONS ====================

/**
 * Hook para crear una nueva tarea
 */
export function useCreateTask() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (data: CreateTaskDto) => tasksService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
      toast({
        title: 'Éxito',
        description: '¡Tarea creada exitosamente!',
      });
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Error al crear la tarea';
      toast({
        title: 'Error',
        description: Array.isArray(errorMessage)
          ? errorMessage.join(', ')
          : errorMessage,
        variant: 'destructive',
      });
    },
  });
}

/**
 * Hook para actualizar una tarea
 */
export function useUpdateTask() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTaskDto }) =>
      tasksService.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: taskKeys.detail(variables.id),
      });
      toast({
        title: 'Éxito',
        description: '¡Tarea actualizada exitosamente!',
      });
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Error al actualizar la tarea';
      toast({
        title: 'Error',
        description: Array.isArray(errorMessage)
          ? errorMessage.join(', ')
          : errorMessage,
        variant: 'destructive',
      });
    },
  });
}

/**
 * Hook para eliminar una tarea
 */
export function useDeleteTask() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (id: string) => tasksService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
      toast({
        title: 'Éxito',
        description: '¡Tarea eliminada exitosamente!',
      });
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Error al eliminar la tarea';
      toast({
        title: 'Error',
        description: Array.isArray(errorMessage)
          ? errorMessage.join(', ')
          : errorMessage,
        variant: 'destructive',
      });
    },
  });
}

/**
 * Hook para eliminar un item de una tarea
 */
export function useDeleteTaskItem() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ taskId, itemId }: { taskId: string; itemId: string }) =>
      tasksService.deleteItem(taskId, itemId),
    onSuccess: (_, variables) => {
      // Invalidar la tarea específica para refrescar los items
      queryClient.invalidateQueries({
        queryKey: taskKeys.detail(variables.taskId),
      });
      // y el listado, que también trae los items de cada tarea
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
      toast({
        title: 'Éxito',
        description: '¡Item eliminado exitosamente!',
      });
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Error al eliminar el item';
      toast({
        title: 'Error',
        description: Array.isArray(errorMessage)
          ? errorMessage.join(', ')
          : errorMessage,
        variant: 'destructive',
      });
    },
  });
}

/**
 * Hook para agregar y modificar items desde el detalle de la tarea, sin pasar
 * por el modal. No muestra aviso de éxito: la fila nueva o cambiada ya lo dice.
 */
export function useSaveTaskItems() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({
      taskId,
      items,
      updatedItems,
    }: {
      taskId: string;
    } & Pick<UpdateTaskDto, 'items' | 'updatedItems'>) =>
      tasksService.update(taskId, { items, updatedItems }),
    onSuccess: (task, variables) => {
      // La respuesta ya trae la tarea con sus items: se pinta sin otra petición
      queryClient.setQueryData(taskKeys.detail(variables.taskId), task);
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Error al guardar el item';
      toast({
        title: 'Error',
        description: Array.isArray(errorMessage)
          ? errorMessage.join(', ')
          : errorMessage,
        variant: 'destructive',
      });
    },
  });
}

/**
 * Hook para subir (o reemplazar) la foto de un item. Comprime la imagen antes:
 * nginx de producción no acepta peticiones de más de 1 MB.
 */
export function useUploadItemPhoto() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      taskId,
      itemId,
      file,
    }: {
      taskId: string;
      itemId: string;
      file: File;
    }) =>
      tasksService.uploadItemPhoto(taskId, itemId, await preparePhoto(file)),
    onSuccess: (task, variables) => {
      queryClient.setQueryData(taskKeys.detail(variables.taskId), task);
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Error al subir la foto';
      toast({
        title: 'No se pudo subir la foto',
        description: Array.isArray(errorMessage)
          ? errorMessage.join(', ')
          : errorMessage,
        variant: 'destructive',
      });
    },
  });
}

/** Hook para quitar la foto de un item */
export function useDeleteItemPhoto() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: ({ taskId, itemId }: { taskId: string; itemId: string }) =>
      tasksService.deleteItemPhoto(taskId, itemId),
    onSuccess: (task, variables) => {
      queryClient.setQueryData(taskKeys.detail(variables.taskId), task);
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    },
    onError: (error: any) => {
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Error al quitar la foto';
      toast({
        title: 'Error',
        description: Array.isArray(errorMessage)
          ? errorMessage.join(', ')
          : errorMessage,
        variant: 'destructive',
      });
    },
  });
}

/** URL local de la foto de un item (se descarga con la sesión) */
export function useItemPhotoUrl(
  taskId: string,
  itemId: string,
  version: string | null | undefined
) {
  const { data: blob, isError } = useQuery({
    queryKey: ['task-item-photo', itemId, version],
    queryFn: () => tasksService.getItemPhotoBlob(taskId, itemId, version!),
    enabled: !!version,
    staleTime: Infinity,
  });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return { url, isError, type: blob?.type };
}

// Las fotos del celular pesan varios MB: se pasan a JPEG liviano. Si el
// navegador no puede leerla (HEIC en Chrome) se sube tal cual si cabe.
async function preparePhoto(file: File): Promise<File> {
  try {
    return await compressImage(file);
  } catch {
    if (file.size <= UPLOAD_LIMIT_BYTES) return file;
    throw new Error(
      'No se pudo procesar la imagen. Prueba con una foto JPG o PNG.'
    );
  }
}
