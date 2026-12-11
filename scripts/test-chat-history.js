/**
 * Chat History Testing Script
 * Verifies that AI Chat conversations are properly stored and retrieved
 * Tests:
 * 1. Messages are stored in database
 * 2. Conversation history is preserved
 * 3. Message count is accurate
 * 4. Messages can be retrieved in correct order
 * 5. Multiple conversations work independently
 */

import prisma from "../src/config/db.js";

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
 * Test chat history functionality
 */
async function testChatHistory() {
  console.log("\n" + colorize("════════════════════════════════════════════════════", "cyan"));
  console.log(colorize("💬 AI CHAT HISTORY TESTING", "blue"));
  console.log(colorize("════════════════════════════════════════════════════\n", "cyan"));

  let passed = 0;
  let failed = 0;
  const results = [];

  try {
    // Test 1: Get a test user
    console.log(colorize("Test 1: Verifying test user exists", "blue"));
    const user = await prisma.user.findFirst({
      where: { companyId: 1 },
    });

    if (!user) {
      console.log(colorize("❌ FAILED", "red") + " - No test user found");
      failed++;
      results.push({ test: "Test User", status: "FAILED", reason: "No user found" });
    } else {
      console.log(colorize("✅ PASSED", "green") + ` - User found: ${user.name}\n`);
      passed++;
      results.push({ test: "Test User", status: "PASSED", details: user.name });
    }

    const company = await prisma.company.findFirst({ where: { id: 1 } });
    const branch = await prisma.branch.findFirst({ where: { companyId: 1 } });

    // Test 2: Create a new conversation
    console.log(colorize("Test 2: Creating new conversation", "blue"));
    const conversation = await prisma.aiConversation.create({
      data: {
        userId: user.id,
        companyId: company.id,
        branchId: branch?.id,
        title: "Test Conversation - " + new Date().toISOString(),
      },
    });

    if (!conversation || !conversation.id) {
      console.log(colorize("❌ FAILED", "red") + " - Could not create conversation");
      failed++;
      results.push({ test: "Create Conversation", status: "FAILED" });
    } else {
      console.log(colorize("✅ PASSED", "green") + ` - Created: ${conversation.id}\n`);
      passed++;
      results.push({ test: "Create Conversation", status: "PASSED", conversationId: conversation.id });
    }

    // Test 3: Store user message
    console.log(colorize("Test 3: Storing user message", "blue"));
    const userMessage = "What is my sales performance?";
    const userMsg = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: userMessage,
        tokens: Math.ceil(userMessage.length / 4),
      },
    });

    if (!userMsg || !userMsg.id) {
      console.log(colorize("❌ FAILED", "red") + " - Could not store user message");
      failed++;
      results.push({ test: "Store User Message", status: "FAILED" });
    } else {
      console.log(colorize("✅ PASSED", "green") + ` - Message stored: ${userMsg.id}\n`);
      passed++;
      results.push({ test: "Store User Message", status: "PASSED", messageId: userMsg.id });
    }

    // Test 4: Store AI response
    console.log(colorize("Test 4: Storing AI response", "blue"));
    const aiResponse =
      "Your sales performance this month: 42.5% conversion rate (45 leads → 19 opportunities). Target: 40%. Status: ✅ Meeting target";
    const aiMsg = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: aiResponse,
        tokens: Math.ceil(aiResponse.length / 4),
        ragContext: JSON.stringify({ type: "PERFORMANCE", intent: "individual" }),
      },
    });

    if (!aiMsg || !aiMsg.id) {
      console.log(colorize("❌ FAILED", "red") + " - Could not store AI message");
      failed++;
      results.push({ test: "Store AI Message", status: "FAILED" });
    } else {
      console.log(colorize("✅ PASSED", "green") + ` - Response stored: ${aiMsg.id}\n`);
      passed++;
      results.push({ test: "Store AI Message", status: "PASSED", messageId: aiMsg.id });
    }

    // Test 5: Update conversation message count
    console.log(colorize("Test 5: Updating message count", "blue"));
    const messageCount = await prisma.aiMessage.count({
      where: { conversationId: conversation.id },
    });

    const updatedConv = await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: {
        messageCount: messageCount,
        updatedAt: new Date(),
      },
    });

    if (updatedConv.messageCount !== 2) {
      console.log(colorize("❌ FAILED", "red") + ` - Message count incorrect: ${updatedConv.messageCount}`);
      failed++;
      results.push({
        test: "Update Message Count",
        status: "FAILED",
        expected: 2,
        actual: updatedConv.messageCount,
      });
    } else {
      console.log(colorize("✅ PASSED", "green") + ` - Message count: ${updatedConv.messageCount}\n`);
      passed++;
      results.push({
        test: "Update Message Count",
        status: "PASSED",
        messageCount: updatedConv.messageCount,
      });
    }

    // Test 6: Retrieve conversation with messages
    console.log(colorize("Test 6: Retrieving conversation with messages", "blue"));
    const retrievedConv = await prisma.aiConversation.findUnique({
      where: { id: conversation.id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!retrievedConv || retrievedConv.messages.length !== 2) {
      console.log(
        colorize("❌ FAILED", "red") + ` - Retrieved wrong number of messages: ${retrievedConv?.messages.length}`
      );
      failed++;
      results.push({
        test: "Retrieve Conversation",
        status: "FAILED",
        expected: 2,
        actual: retrievedConv?.messages.length,
      });
    } else {
      console.log(colorize("✅ PASSED", "green") + ` - Retrieved ${retrievedConv.messages.length} messages\n`);
      passed++;
      results.push({
        test: "Retrieve Conversation",
        status: "PASSED",
        messageCount: retrievedConv.messages.length,
      });
    }

    // Test 7: Verify message order
    console.log(colorize("Test 7: Verifying message order", "blue"));
    if (
      retrievedConv.messages[0].role === "user" &&
      retrievedConv.messages[0].content === userMessage &&
      retrievedConv.messages[1].role === "assistant" &&
      retrievedConv.messages[1].content === aiResponse
    ) {
      console.log(colorize("✅ PASSED", "green") + " - Messages in correct order\n");
      passed++;
      results.push({ test: "Message Order", status: "PASSED" });
    } else {
      console.log(colorize("❌ FAILED", "red") + " - Messages out of order\n");
      failed++;
      results.push({ test: "Message Order", status: "FAILED" });
    }

    // Test 8: Add more messages and verify
    console.log(colorize("Test 8: Adding more messages to conversation", "blue"));
    const userMsg2 = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "user",
        content: "What about last month?",
        tokens: 25,
      },
    });

    const aiMsg2 = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "assistant",
        content: "Last month: 38% conversion rate. This month is better!",
        tokens: 25,
      },
    });

    const newMessageCount = await prisma.aiMessage.count({
      where: { conversationId: conversation.id },
    });

    if (newMessageCount === 4) {
      console.log(colorize("✅ PASSED", "green") + ` - Now have ${newMessageCount} messages\n`);
      passed++;
      results.push({ test: "Add More Messages", status: "PASSED", messageCount: newMessageCount });
    } else {
      console.log(colorize("❌ FAILED", "red") + ` - Expected 4 messages, got ${newMessageCount}\n`);
      failed++;
      results.push({
        test: "Add More Messages",
        status: "FAILED",
        expected: 4,
        actual: newMessageCount,
      });
    }

    // Test 9: Retrieve full conversation history
    console.log(colorize("Test 9: Retrieving full conversation history", "blue"));
    const fullConv = await prisma.aiConversation.findUnique({
      where: { id: conversation.id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (fullConv.messages.length === 4) {
      console.log(colorize("✅ PASSED", "green") + ` - Full history retrieved: ${fullConv.messages.length} messages\n`);
      console.log("   Message sequence:");
      fullConv.messages.forEach((msg, i) => {
        const role = msg.role === "user" ? "👤 User" : "🤖 AI";
        const preview = msg.content.substring(0, 50) + (msg.content.length > 50 ? "..." : "");
        console.log(`   ${i + 1}. ${role}: ${preview}`);
      });
      console.log("");
      passed++;
      results.push({ test: "Full History", status: "PASSED", messageCount: fullConv.messages.length });
    } else {
      console.log(colorize("❌ FAILED", "red") + ` - Wrong message count: ${fullConv.messages.length}\n`);
      failed++;
      results.push({
        test: "Full History",
        status: "FAILED",
        expected: 4,
        actual: fullConv.messages.length,
      });
    }

    // Test 10: Create second conversation (verify independence)
    console.log(colorize("Test 10: Testing multiple conversations", "blue"));
    const conversation2 = await prisma.aiConversation.create({
      data: {
        userId: user.id,
        companyId: company.id,
        branchId: branch?.id,
        title: "Second Conversation - " + new Date().toISOString(),
      },
    });

    const msg2_1 = await prisma.aiMessage.create({
      data: {
        conversationId: conversation2.id,
        role: "user",
        content: "What are my top leads?",
        tokens: 20,
      },
    });

    const msgCount1 = await prisma.aiMessage.count({ where: { conversationId: conversation.id } });
    const msgCount2 = await prisma.aiMessage.count({ where: { conversationId: conversation2.id } });

    if (msgCount1 === 4 && msgCount2 === 1) {
      console.log(colorize("✅ PASSED", "green") + ` - Conv1: ${msgCount1} msgs, Conv2: ${msgCount2} msg (independent)\n`);
      passed++;
      results.push({
        test: "Multiple Conversations",
        status: "PASSED",
        conv1: msgCount1,
        conv2: msgCount2,
      });
    } else {
      console.log(
        colorize("❌ FAILED", "red") + ` - Conv1: ${msgCount1}, Conv2: ${msgCount2} (should be 4 and 1)\n`
      );
      failed++;
      results.push({
        test: "Multiple Conversations",
        status: "FAILED",
        conv1: msgCount1,
        conv2: msgCount2,
      });
    }

    // Test 11: Retrieve user's conversations
    console.log(colorize("Test 11: Retrieving user's conversations", "blue"));
    const userConversations = await prisma.aiConversation.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    if (userConversations.length >= 2) {
      console.log(colorize("✅ PASSED", "green") + ` - Found ${userConversations.length} conversations\n`);
      passed++;
      results.push({ test: "User Conversations", status: "PASSED", count: userConversations.length });
    } else {
      console.log(colorize("❌ FAILED", "red") + ` - Expected ≥2 conversations, got ${userConversations.length}\n`);
      failed++;
      results.push({
        test: "User Conversations",
        status: "FAILED",
        expected: "≥2",
        actual: userConversations.length,
      });
    }

    // Test 12: Message persistence check
    console.log(colorize("Test 12: Checking message persistence", "blue"));
    const persistMsg = await prisma.aiMessage.findUnique({
      where: { id: userMsg.id },
    });

    if (persistMsg && persistMsg.content === userMessage) {
      console.log(colorize("✅ PASSED", "green") + " - Message persisted correctly\n");
      passed++;
      results.push({ test: "Message Persistence", status: "PASSED" });
    } else {
      console.log(colorize("❌ FAILED", "red") + " - Message not persisted correctly\n");
      failed++;
      results.push({ test: "Message Persistence", status: "FAILED" });
    }

    // Summary
    console.log(colorize("════════════════════════════════════════════════════", "cyan"));
    console.log(colorize("📊 TEST RESULTS SUMMARY", "blue"));
    console.log(colorize("════════════════════════════════════════════════════\n", "cyan"));

    console.log(`${colorize("✅ Passed:", "green")} ${passed}`);
    console.log(`${colorize("❌ Failed:", "red")} ${failed}`);
    console.log(`${colorize("📈 Pass Rate:", "cyan")} ${((passed / (passed + failed)) * 100).toFixed(1)}%\n`);

    // Detailed results
    console.log(colorize("DETAILED RESULTS:\n", "blue"));
    for (const result of results) {
      const status = result.status === "PASSED" ? colorize("✅ PASS", "green") : colorize("❌ FAIL", "red");
      console.log(`${status} - ${result.test}`);
      if (result.reason) console.log(`       Reason: ${result.reason}`);
      if (result.messageCount) console.log(`       Messages: ${result.messageCount}`);
      if (result.conversationId) console.log(`       ID: ${result.conversationId}`);
    }

    console.log("\n" + colorize("════════════════════════════════════════════════════", "cyan"));

    // Final verdict
    if (failed === 0) {
      console.log(colorize("\n✅ ALL TESTS PASSED - CHAT HISTORY WORKING PERFECTLY!", "green"));
      console.log("   • Messages are stored correctly");
      console.log("   • Conversation history is preserved");
      console.log("   • Message order is maintained");
      console.log("   • Multiple conversations work independently");
      console.log("   • Message persistence verified");
    } else {
      console.log(colorize(`\n⚠️  ${failed} TEST(S) FAILED`, "yellow"));
      console.log("   • Review failed tests above");
      console.log("   • Check database configuration");
      console.log("   • Verify Prisma migrations");
    }

    console.log(colorize("\n════════════════════════════════════════════════════\n", "cyan"));

    return failed === 0;
  } catch (error) {
    console.error(colorize("\n❌ Test Error:", "red"), error.message);
    console.error(error);
    return false;
  } finally {
    await prisma.$disconnect();
  }
}

// Run tests
try {
  const success = await testChatHistory();
  process.exit(success ? 0 : 1);
} catch (error) {
  console.error(colorize("\n❌ Fatal Error:", "red"), error.message);
  process.exit(1);
}
