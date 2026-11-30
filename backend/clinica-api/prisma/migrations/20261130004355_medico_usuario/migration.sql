/*
  Warnings:

  - A unique constraint covering the columns `[usuario]` on the table `Medico` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Medico" ADD COLUMN     "usuario" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Medico_usuario_key" ON "Medico"("usuario");
