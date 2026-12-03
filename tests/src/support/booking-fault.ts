import type { PrismaClient } from "@prisma/client";

export async function installBookingUpdateFault(prisma: PrismaClient, bookingId: string): Promise<void> {
  await prisma.$executeRawUnsafe('CREATE TABLE IF NOT EXISTS "_test_booking_faults" ("bookingId" uuid PRIMARY KEY)');
  await prisma.$executeRawUnsafe('CREATE SEQUENCE IF NOT EXISTS "_test_booking_fault_hits_seq" START WITH 1');
  await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION "_test_fail_booking_update"() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM "_test_booking_faults" WHERE "bookingId" = NEW."id") AND NEW."status" = 'CANCELLED' THEN
        PERFORM nextval('"_test_booking_fault_hits_seq"');
        RAISE EXCEPTION 'test-injected booking update failure' USING ERRCODE = 'P0001';
      END IF;
      RETURN NEW;
    END
  $$`);
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_fail_booking_update_trigger" ON "Booking"');
  await prisma.$executeRawUnsafe('CREATE TRIGGER "_test_fail_booking_update_trigger" BEFORE UPDATE ON "Booking" FOR EACH ROW EXECUTE FUNCTION "_test_fail_booking_update"()');
  await prisma.$executeRaw`DELETE FROM "_test_booking_faults"`;
  await prisma.$executeRaw`ALTER SEQUENCE "_test_booking_fault_hits_seq" RESTART WITH 1`;
  await prisma.$executeRaw`INSERT INTO "_test_booking_faults" ("bookingId") VALUES (${bookingId}::uuid)`;
}

export async function bookingFaultHits(prisma: PrismaClient): Promise<bigint> {
  const rows = await prisma.$queryRaw<Array<{ last_value: bigint; is_called: boolean }>>`SELECT last_value, is_called FROM "_test_booking_fault_hits_seq"`;
  return rows[0]?.is_called ? rows[0].last_value : 0n;
}

export async function removeBookingUpdateFault(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "_test_fail_booking_update_trigger" ON "Booking"');
  await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS "_test_fail_booking_update"()');
  await prisma.$executeRawUnsafe('DROP TABLE IF EXISTS "_test_booking_faults"');
  await prisma.$executeRawUnsafe('DROP SEQUENCE IF EXISTS "_test_booking_fault_hits_seq"');
}
