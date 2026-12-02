'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTask, useUpdateTask, useDeleteTask } from '@/hooks/useTasks';
import TaskFormModal from '@/components/TaskFormModal';
import TaskItemsTable from '@/components/TaskItemsTable';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { downloadTaskExcel, downloadTaskPdf } from '@/lib/exportTask';
import {
  ArrowLeft,
  Edit,
  Trash2,
  Calendar,
  FileText,
  AlertCircle,
  CheckCircle,
  Circle,
  DollarSign,
  Package,
  FileSpreadsheet,
  FileDown,
  Loader2,
} from 'lucide-react';

export default function DetalleTaskPage() {
  const router = useRouter();
  const params = useParams();
  const taskId = params.id as string;

  // Queries
  const { data: task, isLoading, error } = useTask(taskId);
  const updateMutation = useUpdateTask();
  const deleteMutation = useDeleteTask();

  // Estados
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async (format: 'excel' | 'pdf') => {
    if (!task || exporting) return;
    setExporting(format);
    setExportError(null);
    try {
      if (format === 'excel') await downloadTaskExcel(task);
      else await downloadTaskPdf(task);
    } catch (err) {
      console.error(`Error al generar el ${format}:`, err);
      setExportError(
        `No se pudo generar el ${format === 'excel' ? 'Excel' : 'PDF'}. Intenta de nuevo.`
      );
    } finally {
      setExporting(null);
    }
  };

  const handleEdit = () => {
    setIsModalOpen(true);
  };

  const handleDelete = () => {
    setIsConfirmDialogOpen(true);
  };

  const confirmDelete = async () => {
    await deleteMutation.mutateAsync(taskId);
    setIsConfirmDialogOpen(false);
    router.push('/dashboard/tareas');
  };

  const handleSubmit = async (data: any) => {
    await updateMutation.mutateAsync({ id: taskId, data });
  };

  const handleBack = () => {
    router.push('/dashboard/tareas');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">
            Cargando tarea...
          </p>
        </div>
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="space-y-6">
        <Button
          variant="ghost"
          onClick={handleBack}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="w-5 h-5" />
          Volver a Tareas
        </Button>
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6 flex items-start gap-3">
          <AlertCircle className="w-6 h-6 text-red-500 dark:text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-red-800 dark:text-red-300 mb-1">
              Error al cargar la tarea
            </h3>
            <p className="text-sm text-red-700 dark:text-red-300">
              {error?.message || 'No se pudo cargar la información de la tarea'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <Button
          variant="ghost"
          onClick={handleBack}
          className="flex items-center gap-2"
          aria-label="Volver a Tareas"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="hidden sm:inline">Volver a Tareas</span>
        </Button>
        <div className="flex flex-wrap justify-end gap-2 sm:gap-3">
          <Button
            variant="outline"
            onClick={() => handleExport('excel')}
            disabled={exporting !== null}
            className="flex items-center gap-2"
            aria-label="Descargar en Excel"
          >
            {exporting === 'excel' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            Excel
          </Button>
          <Button
            variant="outline"
            onClick={() => handleExport('pdf')}
            disabled={exporting !== null}
            className="flex items-center gap-2"
            aria-label="Descargar en PDF"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            PDF
          </Button>
          <Button
            variant="outline"
            onClick={handleEdit}
            className="flex items-center gap-2"
          >
            <Edit className="w-4 h-4" />
            Editar
          </Button>
          <Button
            variant="outline"
            onClick={handleDelete}
            className="flex items-center gap-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            <Trash2 className="w-4 h-4" />
            Eliminar
          </Button>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 flex items-center gap-2 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {exportError}
        </div>
      )}

      {/* Información Principal */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-800 dark:text-white">
              {task.customer}
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              Tarea #{task.id.slice(0, 8)}
            </p>
          </div>
          <div className="flex flex-row flex-wrap gap-2 sm:flex-col">
            {task.isDone ? (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300">
                <CheckCircle className="w-4 h-4" />
                Completada
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300">
                <Circle className="w-4 h-4" />
                Pendiente
              </span>
            )}
            {task.hasInvoice ? (
              <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300">
                Con Factura
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300">
                Sin Factura
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Descripción */}
          <div className="md:col-span-2">
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <Label className="text-gray-700 dark:text-gray-300 font-semibold">
                  Descripción
                </Label>
                <p className="text-gray-600 dark:text-gray-400 mt-2 whitespace-pre-wrap">
                  {task.description}
                </p>
              </div>
            </div>
          </div>

          {/* Fecha de Creación */}
          <div>
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <Label className="text-gray-700 dark:text-gray-300 font-semibold">
                  Fecha de Creación
                </Label>
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  {new Date(task.createdAt).toLocaleString('es-CO', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* Última Actualización */}
          <div>
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <Label className="text-gray-700 dark:text-gray-300 font-semibold">
                  Última Actualización
                </Label>
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  {new Date(task.updatedAt).toLocaleString('es-CO', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                  })}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Items de la Tarea */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Package className="w-5 h-5 text-gray-700 dark:text-gray-300" />
          <h2 className="text-xl font-bold text-gray-800 dark:text-white">
            Items
          </h2>
        </div>

        <TaskItemsTable task={task} />
      </div>

      {/* Modal de Edición */}
      <TaskFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSubmit}
        task={task}
        title="Editar Tarea"
        showItems={false}
      />

      {/* Diálogo de Confirmación de Eliminación */}
      <ConfirmDialog
        isOpen={isConfirmDialogOpen}
        onCancel={() => setIsConfirmDialogOpen(false)}
        onConfirm={confirmDelete}
        title="Eliminar Tarea"
        message="¿Estás seguro de que deseas eliminar esta tarea? Esta acción no se puede deshacer y se eliminarán también todos los items asociados."
        confirmText="Eliminar"
        cancelText="Cancelar"
        type="danger"
      />
    </div>
  );
}
