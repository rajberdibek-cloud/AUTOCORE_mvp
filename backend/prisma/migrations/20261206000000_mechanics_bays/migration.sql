-- CreateEnum
CREATE TYPE "BodyType" AS ENUM ('SEDAN', 'HATCHBACK', 'CROSSOVER', 'SUV', 'MINIVAN', 'PICKUP');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "specialties" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "workDays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5, 6]::INTEGER[];

-- AlterTable
ALTER TABLE "cars" ADD COLUMN     "bodyType" "BodyType";

-- AlterTable
ALTER TABLE "services" ADD COLUMN     "specialty" TEXT NOT NULL DEFAULT 'GENERAL';

-- AlterTable
ALTER TABLE "work_orders" ADD COLUMN     "bay" INTEGER;
