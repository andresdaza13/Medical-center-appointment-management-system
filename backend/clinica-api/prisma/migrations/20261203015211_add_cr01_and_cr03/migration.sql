-- AlterEnum
ALTER TYPE "EstadoCita" ADD VALUE 'NO_ASISTIO';

-- AlterTable
ALTER TABLE "ConfiguracionGlobal" ADD COLUMN     "horasAnticipacionCancelacion" INTEGER NOT NULL DEFAULT 48;
