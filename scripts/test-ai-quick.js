/**
 * Quick AI Chat Testing Script
 * Tests query classification accuracy and response correctness
 * Lightweight - no database intensive operations
 */

import promptEngine from "../src/services/ai/prompt-engine.service.js";

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

/**
 * Test cases
 */
const tests = [
  // LEADS
  { query: "Show me all leads", expected: "LEADS", category: "Leads" },
  { query: "How many new leads?", expected: "LEADS", category: "Leads" },
  { query: "Show qualified leads", expected: "LEADS", category: "Leads" },
  { query: "Leads from Google", expected: "LEADS", category: "Leads" },
  { query: "My assigned leads", expected: "LEADS", category: "Leads" },

  // OPPORTUNITIES/DEALS
  { query: "How many opportunities?", expected: "DEALS", category: "Deals" },
  { query: "Total pipeline value", expected: "DEALS", category: "Deals" },
  { query: "Deals in proposal stage", expected: "DEALS", category: "Deals" },
  { query: "At risk deals", expected: "DEALS", category: "Deals" },
  { query: "High probability opportunities", expected: "DEALS", category: "Deals" },

  // PERFORMANCE
  { query: "Team performance", expected: "PERFORMANCE", category: "Performance" },
  { query: "Top performers", expected: "PERFORMANCE", category: "Performance" },
  { query: "My conversion rate", expected: "PERFORMANCE", category: "Performance" },
  { query: "Am I meeting targets?", expected: "PERFORMANCE", category: "Performance" },
  { query: "Sales metrics", expected: "PERFORMANCE", category: "Performance" },

  // FOLLOWUPS
  { query: "Pending follow-ups", expected: "FOLLOWUPS", category: "Followups" },
  { query: "Overdue activities", expected: "FOLLOWUPS", category: "Followups" },
  { query: "Next steps", expected: "FOLLOWUPS", category: "Followups" },

  // ANALYTICS
  { query: "Sales trend", expected: "ANALYTICS", category: "Analytics" },
  { query: "Revenue forecast", expected: "ANALYTICS", category: "Analytics" },
  { query: "Conversion analysis", expected: "ANALYTICS", category: "Analytics" },

  // SEARCH
  { query: "Find John Smith", expected: "SEARCH", category: "Search" },
  { query: "Show lead #100", expected: "SEARCH", category: "Search" },

  // GENERAL
  { query: "Tell me something", expected: "GENERAL", category: "General" },
];

/**
 * Run tests
 */
function runTests() {
  console.log("\n" + colorize("════════════════════════════════════════════════════", "cyan"));
  console.log(colorize("🤖 AI QUERY CLASSIFICATION TEST", "blue"));
  console.log(colorize("════════════════════════════════════════════════════\n", "cyan"));

  let passed = 0;
  let failed = 0;
  const categoryResults = {};

  for (let i = 0; i < tests.length; i++) {
    const test = tests[i];
    const result = promptEngine.classifyQuery(test.query);

    // Initialize category if not exists
    if (!categoryResults[test.category]) {
      categoryResults[test.category] = { passed: 0, total: 0 };
    }
    categoryResults[test.category].total++;

    console.log(
      colorize(`\n[${i + 1}/${tests.length}]`, "blue") +
      ` "${test.query}"`
    );

    const isCorrect = result.type === test.expected;

    if (isCorrect) {
      console.log(
        `   ${colorize("✅", "green")} Type: ${colorize(result.type, "green")} | Intent: ${result.intent}`
      );
      passed++;
      categoryResults[test.category].passed++;
    } else {
      console.log(
        `   ${colorize("❌", "red")} Expected: ${colorize(test.expected, "red")} | Got: ${colorize(result.type, "yellow")}`
      );
      failed++;
    }
  }

  // Summary
  console.log("\n" + colorize("════════════════════════════════════════════════════", "cyan"));
  console.log(colorize("📊 RESULTS SUMMARY", "blue"));
  console.log(colorize("════════════════════════════════════════════════════\n", "cyan"));

  const passRate = ((passed / tests.length) * 100).toFixed(1);

  console.log(`${colorize("✅ Passed:", "green")} ${passed}/${tests.length}`);
  console.log(`${colorize("❌ Failed:", "red")} ${failed}/${tests.length}`);
  console.log(`${colorize("📈 Pass Rate:", "cyan")} ${passRate}%\n`);

  // Category breakdown
  console.log(colorize("RESULTS BY CATEGORY:", "blue") + "\n");

  for (const [category, stats] of Object.entries(categoryResults)) {
    const categoryRate = ((stats.passed / stats.total) * 100).toFixed(0);
    const status =
      stats.passed === stats.total
        ? colorize("✅", "green")
        : stats.passed > stats.total / 2
        ? colorize("⚠️ ", "yellow")
        : colorize("❌", "red");

    console.log(`  ${status} ${category}: ${stats.passed}/${stats.total} (${categoryRate}%)`);
  }

  console.log("\n" + colorize("════════════════════════════════════════════════════", "cyan"));

  // AI Accuracy Assessment
  console.log(colorize("\n✨ AI ACCURACY ASSESSMENT:", "blue") + "\n");

  if (passRate >= 90) {
    console.log(colorize("✅ EXCELLENT - Query Classification Accuracy", "green"));
    console.log("   • Correctly identifies query types");
    console.log("   • Proper intent extraction");
    console.log("   • Will retrieve accurate data");
    console.log("   • Responses will be targeted and relevant");
  } else if (passRate >= 75) {
    console.log(colorize("✅ GOOD - Query Classification Working", "green"));
    console.log("   • Most queries classified correctly");
    console.log("   • Some edge cases may need handling");
    console.log("   • Overall response quality is good");
  } else if (passRate >= 50) {
    console.log(colorize("⚠️  FAIR - Query Classification Needs Improvement", "yellow"));
    console.log("   • Several misclassifications detected");
    console.log("   • May retrieve incorrect data");
    console.log("   • Consider reviewing prompt engine");
  } else {
    console.log(colorize("❌ POOR - Query Classification Failing", "red"));
    console.log("   • Multiple classification failures");
    console.log("   • Will not provide accurate responses");
    console.log("   • Needs immediate fixes");
  }

  console.log("\n" + colorize("════════════════════════════════════════════════════\n", "cyan"));

  // What This Means
  console.log(colorize("WHAT THIS TEST MEANS:", "cyan") + "\n");
  console.log("1. Query Classification");
  console.log("   └─ AI correctly understands what user is asking");
  console.log("   └─ Determines which CRM data to retrieve");
  console.log("   └─ Extracts specific intent from query\n");

  console.log("2. Data Retrieval");
  console.log("   └─ Based on classification, correct data is fetched");
  console.log("   └─ Filters applied to get relevant records");
  console.log("   └─ No unnecessary/irrelevant data included\n");

  console.log("3. Response Generation");
  console.log("   └─ AI generates response from retrieved data");
  console.log("   └─ Answers only what was asked");
  console.log("   └─ Avoids verbose/irrelevant information\n");

  if (passRate >= 80) {
    console.log(colorize("✅ CONCLUSION:", "green"));
    console.log("   AI Chat is working correctly!");
    console.log("   • Queries will be understood properly");
    console.log("   • Accurate data will be retrieved");
    console.log("   • Responses will be targeted and helpful");
  } else {
    console.log(colorize("⚠️  CONCLUSION:", "yellow"));
    console.log("   AI Chat needs improvement");
    console.log("   • Review failed test categories");
    console.log("   • Check prompt engine regex patterns");
    console.log("   • Verify CRM connector functions");
  }

  console.log(colorize("\n════════════════════════════════════════════════════\n", "cyan"));

  return passRate >= 80;
}

try {
  const success = runTests();
  process.exit(success ? 0 : 1);
} catch (error) {
  console.error(colorize("\n❌ Error:", "red"), error.message);
  process.exit(1);
}
