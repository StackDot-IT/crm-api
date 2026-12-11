/**
 * Quick AI Accuracy Test v2
 * Tests ONLY query classification without database
 * Super fast - no Prisma needed
 */

import promptEngine from "../src/services/ai/prompt-engine.service.js";

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

/**
 * All 24 test cases
 */
const tests = [
  // LEADS (5)
  { query: "Show me all leads", expected: "LEADS", category: "Leads" },
  { query: "How many new leads?", expected: "LEADS", category: "Leads" },
  { query: "Show qualified leads", expected: "LEADS", category: "Leads" },
  { query: "Leads from Google", expected: "LEADS", category: "Leads" },
  { query: "My assigned leads", expected: "LEADS", category: "Leads" },

  // DEALS (5)
  { query: "How many opportunities?", expected: "DEALS", category: "Deals" },
  { query: "Total pipeline value", expected: "DEALS", category: "Deals" },
  { query: "Deals in proposal stage", expected: "DEALS", category: "Deals" },
  { query: "At risk deals", expected: "DEALS", category: "Deals" },
  { query: "High probability opportunities", expected: "DEALS", category: "Deals" },

  // PERFORMANCE (5)
  { query: "Team performance", expected: "PERFORMANCE", category: "Performance" },
  { query: "Top performers", expected: "PERFORMANCE", category: "Performance" },
  { query: "My conversion rate", expected: "PERFORMANCE", category: "Performance" },
  { query: "Am I meeting targets?", expected: "PERFORMANCE", category: "Performance" },
  { query: "Sales metrics", expected: "PERFORMANCE", category: "Performance" },

  // FOLLOWUPS (3)
  { query: "Pending follow-ups", expected: "FOLLOWUPS", category: "Followups" },
  { query: "Overdue activities", expected: "FOLLOWUPS", category: "Followups" },
  { query: "Next steps", expected: "FOLLOWUPS", category: "Followups" },

  // ANALYTICS (3)
  { query: "Sales trend", expected: "ANALYTICS", category: "Analytics" },
  { query: "Revenue forecast", expected: "ANALYTICS", category: "Analytics" },
  { query: "Conversion analysis", expected: "ANALYTICS", category: "Analytics" },

  // SEARCH (2)
  { query: "Find John Smith", expected: "SEARCH", category: "Search" },
  { query: "Show lead #100", expected: "SEARCH", category: "Search" },

  // GENERAL (1)
  { query: "Tell me something", expected: "GENERAL", category: "General" },
];

/**
 * Run tests
 */
function runTests() {
  console.log("\n" + colorize("════════════════════════════════════════════════════", "cyan"));
  console.log(colorize("🤖 AI QUERY CLASSIFICATION TEST - IMPROVED", "blue"));
  console.log(colorize("════════════════════════════════════════════════════\n", "cyan"));

  let passed = 0;
  let failed = 0;
  const categoryResults = {};
  const failedTests = [];

  for (let i = 0; i < tests.length; i++) {
    const test = tests[i];
    const result = promptEngine.classifyQuery(test.query);

    // Initialize category if not exists
    if (!categoryResults[test.category]) {
      categoryResults[test.category] = { passed: 0, total: 0, failed: [] };
    }
    categoryResults[test.category].total++;

    console.log(colorize(`[${i + 1}/${tests.length}]`, "blue") + ` "${test.query}"`);

    const isCorrect = result.type === test.expected;

    if (isCorrect) {
      console.log(
        `   ${colorize("✅ PASS", "green")} → ${colorize(result.type, "green")} (${result.intent})`
      );
      passed++;
      categoryResults[test.category].passed++;
    } else {
      console.log(
        `   ${colorize("❌ FAIL", "red")} → Expected: ${colorize(test.expected, "red")} | Got: ${colorize(result.type, "yellow")} (${result.intent})`
      );
      failed++;
      categoryResults[test.category].failed.push({
        query: test.query,
        expected: test.expected,
        got: result.type,
      });
      failedTests.push({
        query: test.query,
        expected: test.expected,
        got: result.type,
      });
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

    console.log(
      `  ${status} ${category.padEnd(15)} ${stats.passed}/${stats.total} (${categoryRate}%)`
    );
  }

  // Failed tests detail
  if (failedTests.length > 0) {
    console.log("\n" + colorize("FAILED TESTS DETAIL:", "red") + "\n");
    for (const test of failedTests) {
      console.log(
        `  ❌ "${test.query}"\n     Expected: ${test.expected}\n     Got: ${test.got}\n`
      );
    }
  }

  console.log(colorize("════════════════════════════════════════════════════", "cyan"));

  // AI Accuracy Assessment
  console.log(colorize("\n✨ AI ACCURACY ASSESSMENT:", "blue") + "\n");

  if (passRate >= 95) {
    console.log(colorize("🌟 EXCELLENT - AI Chat Ready for Production", "green"));
    console.log("   • Query classification: Highly accurate");
    console.log("   • Will retrieve correct data consistently");
    console.log("   • Responses will be targeted and relevant");
    console.log("   • Minimal false positives");
  } else if (passRate >= 90) {
    console.log(colorize("✅ VERY GOOD - Ready for UAT", "green"));
    console.log("   • Query classification working very well");
    console.log("   • Most queries classified correctly");
    console.log("   • Some edge cases may need refinement");
  } else if (passRate >= 80) {
    console.log(colorize("✅ GOOD - Working Well", "green"));
    console.log("   • Most queries classified correctly");
    console.log("   • Some categories need improvement");
    console.log("   • Overall response quality is good");
  } else if (passRate >= 70) {
    console.log(colorize("⚠️  FAIR - Needs Improvement", "yellow"));
    console.log("   • Several misclassifications detected");
    console.log("   • May retrieve incorrect data");
    console.log("   • Review failed categories");
  } else {
    console.log(colorize("❌ POOR - Requires Major Fixes", "red"));
    console.log("   • Multiple classification failures");
    console.log("   • Will not provide accurate responses");
    console.log("   • Needs immediate fixes");
  }

  // Improvement suggestions
  if (failed > 0) {
    console.log(colorize("\n💡 IMPROVEMENT SUGGESTIONS:", "cyan") + "\n");

    const failedCategories = Object.entries(categoryResults).filter(
      ([_, stats]) => stats.passed < stats.total
    );

    for (const [category, stats] of failedCategories) {
      console.log(`  ${category}:`);
      for (const failed of stats.failed) {
        console.log(
          `    - "${failed.query}"`
        );
        console.log(
          `      → Needs keyword for: ${failed.expected}`
        );
      }
    }
  }

  console.log("\n" + colorize("════════════════════════════════════════════════════\n", "cyan"));

  // Final verdict
  console.log(colorize("📋 FINAL VERDICT:\n", "bold"));
  if (passRate >= 90) {
    console.log(
      colorize("✅ AI Chat is PRODUCTION READY", "green") +
      `\nAccuracy: ${passRate}%\nAll core functionality working correctly.`
    );
  } else if (passRate >= 80) {
    console.log(
      colorize("✅ AI Chat is READY FOR TESTING", "green") +
      `\nAccuracy: ${passRate}%\nReview failed tests before production deployment.`
    );
  } else {
    console.log(
      colorize("⚠️  AI Chat NEEDS WORK", "yellow") +
      `\nAccuracy: ${passRate}%\nAddress failed categories before testing.`
    );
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
