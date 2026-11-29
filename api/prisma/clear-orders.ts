import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function clearOrders() {
  console.log('🔄 Starting order cleanup: clearing ONLY order-related data...');

  try {
    const existingOrdersCount = await prisma.order.count();
    console.log(`📊 Found ${existingOrdersCount} orders currently in database.`);

    if (existingOrdersCount === 0) {
      console.log('ℹ️ No orders found in the database. Cleaning any orphaned child records if present...');
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Order Item Personalization
      const deletedOrderItemPersonalization = await tx.orderItemPersonalization.deleteMany({});
      console.log(`  - Deleted ${deletedOrderItemPersonalization.count} OrderItemPersonalization records`);

      // 2. Order Item Variants
      const deletedOrderItemVariants = await tx.orderItemVariant.deleteMany({});
      console.log(`  - Deleted ${deletedOrderItemVariants.count} OrderItemVariant records`);

      // 3. Job Issues
      const deletedJobIssues = await tx.jobIssue.deleteMany({});
      console.log(`  - Deleted ${deletedJobIssues.count} JobIssue records`);

      // 4. QC Checklists
      const deletedQCChecklists = await tx.qCChecklist.deleteMany({});
      console.log(`  - Deleted ${deletedQCChecklists.count} QCChecklist records`);

      // 5. Job Cards
      const deletedJobCards = await tx.jobCard.deleteMany({});
      console.log(`  - Deleted ${deletedJobCards.count} JobCard records`);

      // 6. Artwork Versions
      const deletedArtworkVersions = await tx.artworkVersion.deleteMany({});
      console.log(`  - Deleted ${deletedArtworkVersions.count} ArtworkVersion records`);

      // 7. Order Items
      const deletedOrderItems = await tx.orderItem.deleteMany({});
      console.log(`  - Deleted ${deletedOrderItems.count} OrderItem records`);

      // 8. Packages
      const deletedPackages = await tx.package.deleteMany({});
      console.log(`  - Deleted ${deletedPackages.count} Package records`);

      // 9. Shipments
      const deletedShipments = await tx.shipment.deleteMany({});
      console.log(`  - Deleted ${deletedShipments.count} Shipment records`);

      // 10. Payments
      const deletedPayments = await tx.payment.deleteMany({});
      console.log(`  - Deleted ${deletedPayments.count} Payment records`);

      // 11. Invoices
      const deletedInvoices = await tx.invoice.deleteMany({});
      console.log(`  - Deleted ${deletedInvoices.count} Invoice records`);

      // 12. Order Status History
      const deletedStatusHistory = await tx.orderStatusHistory.deleteMany({});
      console.log(`  - Deleted ${deletedStatusHistory.count} OrderStatusHistory records`);

      // 13. Order Assignments
      const deletedAssignments = await tx.orderAssignment.deleteMany({});
      console.log(`  - Deleted ${deletedAssignments.count} OrderAssignment records`);

      // 14. Operational Notes
      const deletedNotes = await tx.operationalNote.deleteMany({});
      console.log(`  - Deleted ${deletedNotes.count} OperationalNote records`);

      // 15. SLA Records
      const deletedSla = await tx.slaRecord.deleteMany({});
      console.log(`  - Deleted ${deletedSla.count} SlaRecord records`);

      // 16. Shipping Calculation Snapshots linked to orders
      const deletedShippingSnapshots = await tx.shippingCalculationSnapshot.deleteMany({
        where: { orderId: { not: null } },
      });
      console.log(`  - Deleted ${deletedShippingSnapshots.count} ShippingCalculationSnapshot records`);

      // 17. Audit Logs related to orders
      const deletedAuditLogs = await tx.auditLog.deleteMany({
        where: {
          OR: [
            { orderId: { not: null } },
            { entity: 'Order' },
            { entity: 'JobCard' },
            { entity: 'QCChecklist' },
            { entity: 'Payment' },
          ],
        },
      });
      console.log(`  - Deleted ${deletedAuditLogs.count} Order-related AuditLog records`);

      // 18. Orders
      const deletedOrders = await tx.order.deleteMany({});
      console.log(`  - Deleted ${deletedOrders.count} Order records`);

      return {
        orders: deletedOrders.count,
        orderItems: deletedOrderItems.count,
        jobCards: deletedJobCards.count,
        payments: deletedPayments.count,
        invoices: deletedInvoices.count,
      };
    });

    console.log('\n✅ Successfully cleared all order data!');
    console.log(`Summary: ${result.orders} orders and associated records cleared.`);

    // Quick verification
    const remainingOrders = await prisma.order.count();
    const remainingUsers = await prisma.user.count();
    const remainingProducts = await prisma.product.count();
    const remainingCategories = await prisma.productCategory.count();

    console.log('\n🔍 Database Integrity Check:');
    console.log(`  - Orders: ${remainingOrders} (expected 0)`);
    console.log(`  - Users: ${remainingUsers} (intact)`);
    console.log(`  - Products: ${remainingProducts} (intact)`);
    console.log(`  - Categories: ${remainingCategories} (intact)`);

  } catch (error) {
    console.error('❌ Failed to clear orders:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

clearOrders();
