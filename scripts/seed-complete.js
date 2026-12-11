/**
 * Complete CRM Seed Data Generator v2
 * Generates 1 year of realistic test data for the entire system
 * 
 * Features:
 * - 300 leads (25/month × 12 months)
 * - 120 opportunities (40% conversion rate)
 * - 48 deals (40% of opportunities)
 * - 48 customers (1:1 with deals)
 * - AI Chat conversations
 * - Followups for leads
 * - KPI targets and analytics
 * 
 * Usage: node scripts/seed-complete.js
 */

import prisma from "../src/config/db.js";
import { faker } from "@faker-js/faker";

const MONTHS = 12;
const LEADS_PER_MONTH = 25;
const OPPORTUNITY_CONVERSION_RATE = 0.40; // 40% of leads
const DEAL_CONVERSION_RATE = 0.40; // 40% of opportunities
const CONVERSATIONS_PER_USER = 8;

// Global cache
let COMPANY_ID = 1;
let BRANCH_ID = 1;
let USERS = [];
let TEAMS = [];
let LEAD_SOURCES = [];
let LEAD_STATUSES = [];
let STAGES = [];
let PIPELINES = [];
let PIPELINE_ID = 1;
let OPPORTUNITY_STAGES = [];
let CREATED_LEADS = [];
let CREATED_OPPORTUNITIES = [];

/**
 * Initialize base data from database
 */
async function initializeBaseData() {
  console.log("📋 Loading base data from database...");

  const company = await prisma.company.findFirst();
  if (!company) throw new Error("❌ No company found in database. Run setup-seed.js first.");
  COMPANY_ID = company.id;

  const branch = await prisma.branch.findFirst({
    where: { companyId: COMPANY_ID },
  });
  if (!branch) throw new Error("❌ No branch found for company");
  BRANCH_ID = branch.id;

  USERS = await prisma.user.findMany({
    where: { companyId: COMPANY_ID },
    orderBy: { id: "asc" },
  });

  TEAMS = await prisma.team.findMany({
    where: { companyId: COMPANY_ID },
  });

  LEAD_SOURCES = await prisma.leadSource.findMany({
    where: { companyId: COMPANY_ID },
  });

  LEAD_STATUSES = await prisma.leadStatus.findMany({
    where: { companyId: COMPANY_ID },
  });

  STAGES = await prisma.stage.findMany();

  PIPELINES = await prisma.pipeline.findMany({
    where: { companyId: COMPANY_ID },
  });
  if (PIPELINES.length > 0) {
    PIPELINE_ID = PIPELINES[0].id;
  }

  OPPORTUNITY_STAGES = await prisma.opportunityStage.findMany({
    where: { companyId: COMPANY_ID },
  });

  if (USERS.length === 0) throw new Error("❌ No users found. Run setup-seed.js first.");
  if (LEAD_SOURCES.length === 0) throw new Error("❌ No lead sources found");
  if (LEAD_STATUSES.length === 0) throw new Error("❌ No lead statuses found");
  if (STAGES.length === 0) throw new Error("❌ No stages found");
  if (OPPORTUNITY_STAGES.length === 0) throw new Error("❌ No opportunity stages found");

  console.log(`✅ Loaded base data:`);
  console.log(`   Company ID: ${COMPANY_ID}`);
  console.log(`   Branch ID: ${BRANCH_ID}`);
  console.log(`   Users: ${USERS.length}`);
  console.log(`   Teams: ${TEAMS.length}`);
  console.log(`   Lead Sources: ${LEAD_SOURCES.length}`);
  console.log(`   Lead Statuses: ${LEAD_STATUSES.length}`);
  console.log(`   Stages: ${STAGES.length}`);
  console.log(`   Opportunity Stages: ${OPPORTUNITY_STAGES.length}\n`);
}

/**
 * Generate leads for 12 months
 */
async function generateLeads() {
  console.log("🎯 Generating leads for 12 months...");
  const baseDate = new Date("2024-01-01");
  let totalLeads = 0;

  for (let month = 0; month < MONTHS; month++) {
    for (let i = 0; i < LEADS_PER_MONTH; i++) {
      const leadDate = new Date(baseDate);
      leadDate.setMonth(leadDate.getMonth() + month);
      leadDate.setDate(Math.random() * 28 + 1); // Random day in month

      const randomUser = USERS[Math.floor(Math.random() * USERS.length)];
      const randomSource = LEAD_SOURCES[Math.floor(Math.random() * LEAD_SOURCES.length)];
      const randomStatus = LEAD_STATUSES[Math.floor(Math.random() * LEAD_STATUSES.length)];
      const randomStage = STAGES[Math.floor(Math.random() * STAGES.length)];

      const lead = await prisma.lead.create({
        data: {
          companyId: COMPANY_ID,
          branchId: BRANCH_ID,
          pipelineId: PIPELINE_ID,
          stageId: randomStage.id,
          sourceId: randomSource.id,
          statusId: randomStatus.id,
          assignedToId: randomUser.id,
          teamId: TEAMS.length > 0 ? TEAMS[Math.floor(Math.random() * TEAMS.length)].id : null,
          name: faker.person.fullName(),
          email: faker.internet.email(),
          mobile: faker.phone.number("+91##########"),
          alternateMobile: faker.phone.number("+91##########"),
          city: faker.location.city(),
          state: faker.location.state(),
          country: "India",
          budget: faker.number.int({ min: 100000, max: 5000000 }),
          priority: ["LOW", "MEDIUM", "HIGH"][Math.floor(Math.random() * 3)],
          notes: faker.lorem.paragraph(),
          isQualified: Math.random() > 0.6, // 40% qualified
          qualificationStatus: Math.random() > 0.6 ? "QUALIFIED" : "UNQUALIFIED",
          qualificationScore: Math.floor(Math.random() * 100),
          createdById: randomUser.id,
          createdAt: leadDate,
          date: leadDate,
        },
      });

      CREATED_LEADS.push(lead);
      totalLeads++;

      if ((totalLeads) % 50 === 0) {
        console.log(`   ✓ Created ${totalLeads} leads...`);
      }
    }
  }

  console.log(`✅ Created ${totalLeads} leads total\n`);
}

/**
 * Generate opportunities from qualified leads
 */
async function generateOpportunities() {
  console.log("💼 Generating opportunities from qualified leads...");
  let totalOpportunities = 0;

  // Calculate how many opportunities to create (40% of leads)
  const opportunityCount = Math.floor(CREATED_LEADS.length * OPPORTUNITY_CONVERSION_RATE);
  const qualifiedLeads = CREATED_LEADS.filter(l => l.isQualified);

  for (let i = 0; i < opportunityCount && i < qualifiedLeads.length; i++) {
    const lead = qualifiedLeads[i];
    const randomStage = OPPORTUNITY_STAGES[Math.floor(Math.random() * OPPORTUNITY_STAGES.length)];
    const randomUser = USERS[Math.floor(Math.random() * USERS.length)];

    // Create opportunity
    const opportunity = await prisma.opportunity.create({
      data: {
        companyId: COMPANY_ID,
        branchId: BRANCH_ID,
        leadId: lead.id,
        stageId: randomStage.id,
        opportunityName: `${lead.name} - ${faker.commerce.department()}`,
        notes: faker.lorem.sentence(),
        expectedRevenue: faker.number.int({ min: 500000, max: 10000000 }),
        probabilityPercentage: Math.random() * 100,
        closingDate: new Date(lead.createdAt.getTime() + Math.random() * 90 * 24 * 60 * 60 * 1000),
        ownerId: randomUser.id,
        createdById: randomUser.id,
      },
    });

    CREATED_OPPORTUNITIES.push(opportunity);
    totalOpportunities++;

    if (totalOpportunities % 20 === 0) {
      console.log(`   ✓ Created ${totalOpportunities} opportunities...`);
    }
  }

  console.log(`✅ Created ${totalOpportunities} opportunities total\n`);
}

/**
 * Generate deals from opportunities
 */
async function generateDeals() {
  console.log("🎁 Generating deals from opportunities...");
  let totalDeals = 0;

  // Calculate deal count (40% of opportunities)
  const dealCount = Math.floor(CREATED_OPPORTUNITIES.length * DEAL_CONVERSION_RATE);

  for (let i = 0; i < dealCount; i++) {
    const opportunity = CREATED_OPPORTUNITIES[i];
    const randomUser = USERS[Math.floor(Math.random() * USERS.length)];
    const closingDate = new Date(opportunity.closingDate);

    try {
      const dealNumber = `DEAL-${Date.now()}-${i}`;
      const deal = await prisma.deal.create({
        data: {
          companyId: COMPANY_ID,
          branchId: BRANCH_ID,
          opportunityId: opportunity.id,
          leadId: opportunity.leadId,
          dealNumber: dealNumber,
          outcome: ["WON", "LOST", "PENDING"][Math.floor(Math.random() * 3)],
          closingDate: closingDate,
          finalAmount: opportunity.expectedRevenue,
          closedById: randomUser.id,
          createdById: randomUser.id,
        },
      });

      totalDeals++;

      if (totalDeals % 10 === 0) {
        console.log(`   ✓ Created ${totalDeals} deals...`);
      }
    } catch (err) {
      // Skip if deal already exists for opportunity (unique constraint)
      if (err.code === "P2002") {
        console.log(`   ⚠ Skipped opportunity ${opportunity.id} (deal already exists)`);
      } else {
        throw err;
      }
    }
  }

  console.log(`✅ Created ${totalDeals} deals total\n`);
}

/**
 * Generate customers from deals
 */
async function generateCustomers() {
  console.log("👥 Generating customers from deals...");
  let totalCustomers = 0;

  const deals = await prisma.deal.findMany({
    where: { companyId: COMPANY_ID },
    include: { lead: true, opportunity: true },
  });

  for (const deal of deals) {
    const randomUser = USERS[Math.floor(Math.random() * USERS.length)];

    try {
      const customer = await prisma.customer.create({
        data: {
          companyId: COMPANY_ID,
          branchId: BRANCH_ID,
          dealId: deal.id,
          leadId: deal.leadId,
          opportunityId: deal.opportunity.id,
          customerCode: `CUST-${Date.now()}-${deal.id}`,
          customerName: deal.lead.name,
          email: deal.lead.email || faker.internet.email(),
          contactNumber: deal.lead.mobile || faker.phone.number("+91##########"),
          totalRevenue: deal.finalAmount,
          assignedOwnerId: randomUser.id,
          status: deal.outcome === "WON" ? "ACTIVE" : "INACTIVE",
          createdById: randomUser.id,
        },
      });

      totalCustomers++;

      if (totalCustomers % 10 === 0) {
        console.log(`   ✓ Created ${totalCustomers} customers...`);
      }
    } catch (err) {
      // Skip if customer already exists for deal
      if (err.code === "P2002") {
        console.log(`   ⚠ Skipped deal ${deal.id} (customer already exists)`);
      } else {
        throw err;
      }
    }
  }

  console.log(`✅ Created ${totalCustomers} customers total\n`);
}

/**
 * Generate followups for leads
 */
async function generateFollowups() {
  console.log("📞 Generating followups for leads...");
  let totalFollowups = 0;

  for (const lead of CREATED_LEADS) {
    // 2-4 followups per lead
    const followupCount = Math.floor(Math.random() * 3) + 2;

    for (let i = 0; i < followupCount; i++) {
      const randomUser = USERS[Math.floor(Math.random() * USERS.length)];
      const daysFromLead = Math.random() * 60 + 1;
      const followupDate = new Date(lead.createdAt);
      followupDate.setDate(followupDate.getDate() + daysFromLead);

      try {
        const followup = await prisma.followup.create({
          data: {
            companyId: COMPANY_ID,
            branchId: BRANCH_ID,
            leadId: lead.id,
            assignedToId: randomUser.id,
            followupType: ["CALL", "EMAIL", "MEETING", "SMS"][Math.floor(Math.random() * 4)],
            notes: faker.lorem.paragraph(),
            status: Math.random() > 0.5 ? "COMPLETED" : "PENDING",
            scheduledAt: followupDate,
            completedAt: Math.random() > 0.5 ? followupDate : null,
            completedById: Math.random() > 0.5 ? randomUser.id : null,
            createdById: randomUser.id,
          },
        });

        totalFollowups++;
      } catch (err) {
        console.log(`   ⚠ Skipped followup for lead ${lead.id}`);
      }
    }

    if ((totalFollowups) % 100 === 0) {
      console.log(`   ✓ Created ${totalFollowups} followups...`);
    }
  }

  console.log(`✅ Created ${totalFollowups} followups total\n`);
}

/**
 * Generate AI Chat conversations
 */
async function generateAiConversations() {
  console.log("🤖 Generating AI Chat conversations...");
  let totalConversations = 0;

  for (const user of USERS) {
    const conversationCount = CONVERSATIONS_PER_USER;

    for (let i = 0; i < conversationCount; i++) {
      try {
        const conversation = await prisma.aiConversation.create({
          data: {
            companyId: COMPANY_ID,
            branchId: BRANCH_ID,
            userId: user.id,
            title: faker.lorem.sentence(5),
            messageCount: 0,
            createdAt: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000),
          },
        });

        totalConversations++;

        // Add some messages to conversation
        const messageCount = Math.floor(Math.random() * 3) + 2;
        for (let j = 0; j < messageCount; j++) {
          await prisma.aiMessage.create({
            data: {
              conversationId: conversation.id,
              role: j % 2 === 0 ? "USER" : "ASSISTANT",
              content: faker.lorem.paragraph(),
            },
          });
        }

        // Update message count
        await prisma.aiConversation.update({
          where: { id: conversation.id },
          data: { messageCount: messageCount },
        });
      } catch (err) {
        // Skip conversation errors
        console.log(`   ⚠ Skipped conversation for user ${user.id}`);
      }
    }
  }

  console.log(`✅ Created ${totalConversations} AI conversations with messages\n`);
}

/**
 * Generate KPI targets
 */
async function generateKpiTargets() {
  console.log("📊 Generating KPI targets...");
  let totalKpis = 0;

  const kpiMetrics = [
    { name: "Total Leads", kpiType: "LEADS", target: 300 },
    { name: "Qualified Leads", kpiType: "QUALIFIED_LEADS", target: 120 },
    { name: "Opportunities", kpiType: "OPPORTUNITIES", target: 120 },
    { name: "Deals", kpiType: "DEALS", target: 48 },
    { name: "Revenue", kpiType: "REVENUE", target: 50000000 },
    { name: "Conversion Rate", kpiType: "CONVERSION_RATE", target: 40 },
  ];

  for (const user of USERS) {
    for (const kpi of kpiMetrics) {
      try {
        await prisma.kpiTarget.create({
          data: {
            companyId: COMPANY_ID,
            branchId: BRANCH_ID,
            employeeId: user.id,
            scopeType: "INDIVIDUAL",
            kpiType: kpi.kpiType,
            targetValue: kpi.target,
            duration: "MONTHLY",
            startDate: new Date("2024-01-01"),
            endDate: new Date("2024-12-31"),
            createdById: user.id,
          },
        });

        totalKpis++;
      } catch (err) {
        // Skip duplicate KPI targets
      }
    }
  }

  console.log(`✅ Created ${totalKpis} KPI targets\n`);
}

/**
 * Main execution
 */
async function main() {
  try {
    console.log("\n════════════════════════════════════════════════════");
    console.log("🚀 CRM SEED DATA GENERATOR v2 - Complete");
    console.log("════════════════════════════════════════════════════\n");

    await initializeBaseData();
    await generateLeads();
    await generateOpportunities();
    await generateDeals();
    await generateCustomers();
    await generateFollowups();
    await generateAiConversations();
    await generateKpiTargets();

    // Print summary
    console.log("════════════════════════════════════════════════════");
    console.log("✅ SEED DATA GENERATION COMPLETE!");
    console.log("════════════════════════════════════════════════════");
    console.log(`📊 Summary:`);
    console.log(`   • Leads: ${CREATED_LEADS.length}`);
    console.log(`   • Opportunities: ${CREATED_OPPORTUNITIES.length}`);
    console.log(`   • Company: ${COMPANY_ID}`);
    console.log(`   • Branch: ${BRANCH_ID}`);
    console.log(`\n💡 Next steps:`);
    console.log(`   1. Start backend: npm run dev`);
    console.log(`   2. Start frontend: npm run dev (in crm-web)`);
    console.log(`   3. Login and explore data`);
    console.log(`   4. Test all system modules with realistic data`);
    console.log("════════════════════════════════════════════════════\n");

  } catch (error) {
    console.error("\n❌ Error generating seed data:");
    console.error(error.message);
    if (error.meta) {
      console.error("Details:", error.meta);
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
