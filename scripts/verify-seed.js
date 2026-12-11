/**
 * Verify Seed Data - Check what was created
 */

import prisma from "../src/config/db.js";

async function verifySeedData() {
  try {
    console.log("\n📊 SEED DATA VERIFICATION REPORT\n");
    console.log("════════════════════════════════════════════════════\n");

    const leads = await prisma.lead.count({ where: { companyId: 1 } });
    const opps = await prisma.opportunity.count({ where: { companyId: 1 } });
    const deals = await prisma.deal.count({ where: { companyId: 1 } });
    const customers = await prisma.customer.count({ where: { companyId: 1 } });
    const followups = await prisma.followup.count({ where: { companyId: 1 } });
    const conversations = await prisma.aiConversation.count({ where: { companyId: 1 } });
    const kpis = await prisma.kpiTarget.count({ where: { companyId: 1 } });
    const users = await prisma.user.count({ where: { companyId: 1 } });
    
    console.log("✅ DATA COUNTS:");
    console.log(`   Leads:              ${leads}`);
    console.log(`   Opportunities:      ${opps}`);
    console.log(`   Deals:              ${deals}`);
    console.log(`   Customers:          ${customers}`);
    console.log(`   Followups:          ${followups}`);
    console.log(`   AI Conversations:   ${conversations}`);
    console.log(`   KPI Targets:        ${kpis}`);
    console.log(`   Users:              ${users}`);

    console.log("\n📈 CONVERSION METRICS:");
    const leadToOpp = ((opps / leads) * 100).toFixed(1);
    const oppToDeal = ((deals / opps) * 100).toFixed(1);
    const leadToDeal = ((deals / leads) * 100).toFixed(1);
    const dealToCustomer = ((customers / deals) * 100).toFixed(1);
    
    console.log(`   Lead → Opportunity:  ${leadToOpp}%`);
    console.log(`   Opportunity → Deal:  ${oppToDeal}%`);
    console.log(`   Lead → Deal:         ${leadToDeal}%`);
    console.log(`   Deal → Customer:     ${dealToCustomer}%`);

    console.log("\n🎯 SAMPLE DATA:");
    
    const firstLead = await prisma.lead.findFirst({
      where: { companyId: 1 },
      include: { assignedTo: true, source: true },
    });
    if (firstLead) {
      console.log(`   Sample Lead: ${firstLead.name}`);
      console.log(`   - Email: ${firstLead.email}`);
      console.log(`   - Budget: ₹${firstLead.budget || 'N/A'}`);
      console.log(`   - Assigned to: ${firstLead.assignedTo?.name || 'Unassigned'}`);
    }

    const firstOpp = await prisma.opportunity.findFirst({
      where: { companyId: 1 },
      include: { lead: true, owner: true },
    });
    if (firstOpp) {
      console.log(`\n   Sample Opportunity: ${firstOpp.opportunityName}`);
      console.log(`   - Lead: ${firstOpp.lead.name}`);
      console.log(`   - Expected Revenue: ₹${firstOpp.expectedRevenue}`);
      console.log(`   - Owner: ${firstOpp.owner.name}`);
    }

    const firstDeal = await prisma.deal.findFirst({
      where: { companyId: 1 },
      include: { lead: true, closedBy: true },
    });
    if (firstDeal) {
      console.log(`\n   Sample Deal: ${firstDeal.dealNumber}`);
      console.log(`   - Lead: ${firstDeal.lead.name}`);
      console.log(`   - Final Amount: ₹${firstDeal.finalAmount}`);
      console.log(`   - Outcome: ${firstDeal.outcome}`);
      console.log(`   - Closed By: ${firstDeal.closedBy.name}`);
    }

    console.log("\n════════════════════════════════════════════════════");
    console.log("✅ SEED DATA VERIFICATION COMPLETE!\n");

  } catch (error) {
    console.error("\n❌ Error verifying seed data:");
    console.error(error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

verifySeedData();
