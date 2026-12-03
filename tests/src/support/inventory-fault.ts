import type { PrismaClient } from "@prisma/client";

export async function installInventoryUpdateFault(prisma: PrismaClient, roomTypeId: string, night: Date): Promise<void> {
  await prisma.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS "_test_inventory_faults" ("roomTypeId" uuid NOT NULL, "night" date NOT NULL, PRIMARY KEY ("roomTypeId", "night"))');
  await prisma.$executeRawUnsafe('CREATE SEQUENCE IF NOT EXISTS "_test_inventory_fault_hits_seq" START WITH 1');
  await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION "_test_fail_inventory_update"() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM "_test_inventory_faults" WHERE "roomTypeId" = NEW."roomTypeId" AND "night" = NEW."night") THEN
        PERFORM nextval('"_test_inventory_fault_hits_seq"');
        RAISE EXCEPTION 'test-injected inventory update failure' USING ERRCODE = 'P0001';
      END IF;
      RETURN NEW;
    END
  $$`);
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_fail_inventory_update_trigger" ON "InventoryNight"');
  await prisma.$executeRawUnsafe('CREATE TRIGGER "_test_fail_inventory_update_trigger" BEFORE UPDATE ON "InventoryNight" FOR EACH ROW EXECUTE FUNCTION "_test_fail_inventory_update"()');
  await prisma.$executeRaw`DELETE FROM "_test_inventory_faults"`;
  await prisma.$executeRaw`ALTER SEQUENCE "_test_inventory_fault_hits_seq" RESTART WITH 1`;
  await prisma.$executeRaw`INSERT INTO "_test_inventory_faults" ("roomTypeId", "night") VALUES (${roomTypeId}::uuid, ${night}::date)`;
}

export async function inventoryFaultHits(prisma: PrismaClient): Promise<bigint> {
  const rows = await prisma.$queryRaw<Array<{ last_value: bigint; is_called: boolean }>>`SELECT last_value, is_called FROM "_test_inventory_fault_hits_seq"`;
  return rows[0]?.is_called ? rows[0].last_value : 0n;
}

export async function removeInventoryUpdateFault(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_fail_inventory_update_trigger" ON "InventoryNight"');
  await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS "_test_fail_inventory_update"()');
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "_test_inventory_faults"');
  await prisma.$executeRawUnsafe('DROP SEQUENCE IF EXISTS "_test_inventory_fault_hits_seq"');
}
