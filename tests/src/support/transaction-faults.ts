import type { PrismaClient } from "@prisma/client";

export async function installIdempotencyCommitFault(prisma: PrismaClient, key: string): Promise<void> {
  await prisma.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS "_test_idempotency_faults" ("key" text PRIMARY KEY)');
  await prisma.$executeRawUnsafe('CREATE SEQUENCE IF NOT EXISTS "_test_idempotency_fault_hits_seq" START WITH 1');
  await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION "_test_fail_idempotency_commit"() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM "_test_idempotency_faults" WHERE "key" = NEW."key") THEN
        PERFORM nextval('"_test_idempotency_fault_hits_seq"');
        RAISE EXCEPTION 'test-injected idempotency commit failure' USING ERRCODE = 'P0001';
      END IF;
      RETURN NEW;
    END
  $$`);
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_fail_idempotency_commit_trigger" ON "IdempotencyRecord"');
  await prisma.$executeRawUnsafe('CREATE TRIGGER "_test_fail_idempotency_commit_trigger" BEFORE UPDATE ON "IdempotencyRecord" FOR EACH ROW EXECUTE FUNCTION "_test_fail_idempotency_commit"()');
  await prisma.$executeRaw`DELETE FROM "_test_idempotency_faults"`;
  await prisma.$executeRaw`ALTER SEQUENCE "_test_idempotency_fault_hits_seq" RESTART WITH 1`;
  await prisma.$executeRaw`INSERT INTO "_test_idempotency_faults" ("key") VALUES (${key})`;
}

export async function idempotencyCommitFaultHits(prisma: PrismaClient): Promise<bigint> {
  const rows = await prisma.$queryRaw<Array<{ last_value: bigint; is_called: boolean }>>`SELECT last_value, is_called FROM "_test_idempotency_fault_hits_seq"`;
  return rows[0]?.is_called ? rows[0].last_value : 0n;
}

export async function removeIdempotencyCommitFault(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_fail_idempotency_commit_trigger" ON "IdempotencyRecord"');
  await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS "_test_fail_idempotency_commit"()');
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "_test_idempotency_faults"');
  await prisma.$executeRawUnsafe('DROP SEQUENCE IF EXISTS "_test_idempotency_fault_hits_seq"');
}

export async function installSerializationConflicts(prisma: PrismaClient, roomTypeId: string, night: Date, failureLimit = 1): Promise<void> {
  await prisma.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS "_test_serialization_faults" ("roomTypeId" uuid NOT NULL, "night" date NOT NULL, "failureLimit" integer NOT NULL, PRIMARY KEY ("roomTypeId", "night"))');
  await prisma.$executeRawUnsafe('CREATE SEQUENCE IF NOT EXISTS "_test_serialization_fault_hits_seq" START WITH 1');
  await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION "_test_raise_serialization_once"() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM "_test_serialization_faults" WHERE "roomTypeId" = NEW."roomTypeId" AND "night" = NEW."night")
        AND nextval('"_test_serialization_fault_hits_seq"') <= (
          SELECT "failureLimit" FROM "_test_serialization_faults" WHERE "roomTypeId" = NEW."roomTypeId" AND "night" = NEW."night"
        ) THEN
        RAISE EXCEPTION 'test-injected serialization conflict' USING ERRCODE = '40001';
      END IF;
      RETURN NEW;
    END
  $$`);
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_serialization_conflict_trigger" ON "InventoryNight"');
  await prisma.$executeRawUnsafe('CREATE TRIGGER "_test_serialization_conflict_trigger" BEFORE UPDATE ON "InventoryNight" FOR EACH ROW EXECUTE FUNCTION "_test_raise_serialization_once"()');
  await prisma.$executeRaw`DELETE FROM "_test_serialization_faults"`;
  await prisma.$executeRaw`ALTER SEQUENCE "_test_serialization_fault_hits_seq" RESTART WITH 1`;
  await prisma.$executeRaw`INSERT INTO "_test_serialization_faults" ("roomTypeId", "night", "failureLimit") VALUES (${roomTypeId}::uuid, ${night}::date, ${failureLimit})`;
}

export async function serializationConflictHits(prisma: PrismaClient): Promise<bigint> {
  const rows = await prisma.$queryRaw<Array<{ last_value: bigint; is_called: boolean }>>`SELECT last_value, is_called FROM "_test_serialization_fault_hits_seq"`;
  return rows[0]?.is_called ? rows[0].last_value : 0n;
}

export async function removeSerializationConflictFault(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_serialization_conflict_trigger" ON "InventoryNight"');
  await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS "_test_raise_serialization_once"()');
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "_test_serialization_faults"');
  await prisma.$executeRawUnsafe('DROP SEQUENCE IF EXISTS "_test_serialization_fault_hits_seq"');
}
