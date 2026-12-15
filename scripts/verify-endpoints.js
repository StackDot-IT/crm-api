/**
 * Verify AI Chat Endpoints
 * Tests core AI Chat API endpoints to ensure they're responding correctly
 */

import axios from 'axios';

const BASE_URL = 'http://localhost:5000';
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

// Get auth token (use test user)
async function getAuthToken() {
  try {
    const response = await axios.post(`${BASE_URL}/api/auth/login`, {
      email: 'superadmin@gmail.com',
      password: 'superadmin123'
    });
    return response.data.data.accessToken;
  } catch (error) {
    console.error('Failed to get auth token:', error.message);
    return null;
  }
}

async function testEndpoints() {
  console.log('\n' + colorize('════════════════════════════════════════════════════', 'cyan'));
  console.log(colorize('🔍 AI CHAT ENDPOINT VERIFICATION', 'blue'));
  console.log(colorize('════════════════════════════════════════════════════\n', 'cyan'));

  let passed = 0;
  let failed = 0;

  try {
    // Test 1: Server Health (root endpoint)
    console.log(colorize('[1/5]', 'blue') + ' Testing Server Health endpoint...');
    try {
      const response = await axios.get(`${BASE_URL}/`);
      if (response.data.success) {
        console.log(colorize('✅ PASS', 'green') + ` - Server is running (v${response.data.version})\n`);
        passed++;
      } else {
        console.log(colorize('❌ FAIL', 'red') + ' - Server health check failed\n');
        failed++;
      }
    } catch (error) {
      console.log(colorize('❌ FAIL', 'red') + ` - ${error.message}\n`);
      failed++;
    }

    // Test 2: Get auth token for other tests
    console.log(colorize('[2/5]', 'blue') + ' Getting authentication token...');
    const token = await getAuthToken();
    if (token) {
      console.log(colorize('✅ PASS', 'green') + ' - Authentication successful\n');
      passed++;
    } else {
      console.log(colorize('❌ FAIL', 'red') + ' - Authentication failed\n');
      failed++;
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };

    // Test 3: Send Message to AI Chat
    console.log(colorize('[3/5]', 'blue') + ' Testing Send Message endpoint...');
    try {
      const response = await axios.post(`${BASE_URL}/api/ai-chat/message`, {
        message: 'Show me all leads',
        conversationId: null
      }, { headers });

      if (response.data.success && response.data.data.message) {
        console.log(colorize('✅ PASS', 'green') + ` - Message sent and AI responded`);
        console.log(`   Classification: ${response.data.data.classification}`);
        console.log(`   Intent: ${response.data.data.intent}\n`);
        passed++;
      } else {
        console.log(colorize('❌ FAIL', 'red') + ' - Invalid response\n');
        failed++;
      }
    } catch (error) {
      console.log(colorize('❌ FAIL', 'red') + ` - ${error.message}\n`);
      failed++;
    }

    // Test 4: AI Chat Health Check
    console.log(colorize('[4/5]', 'blue') + ' Testing AI Chat Health endpoint...');
    try {
      const response = await axios.post(`${BASE_URL}/api/ai-chat/health`, {}, { headers });
      if (response.data.success) {
        console.log(colorize('✅ PASS', 'green') + ' - AI Chat health check OK\n');
        passed++;
      } else {
        console.log(colorize('❌ FAIL', 'red') + ' - AI Chat health check failed\n');
        failed++;
      }
    } catch (error) {
      console.log(colorize('❌ FAIL', 'red') + ` - ${error.message}\n`);
      failed++;
    }

    // Test 5: Get Conversations
    console.log(colorize('[5/5]', 'blue') + ' Testing Get Conversations endpoint...');
    try {
      const response = await axios.get(`${BASE_URL}/api/ai-chat/conversations`, { headers });
      if (response.data.success && Array.isArray(response.data.data)) {
        console.log(colorize('✅ PASS', 'green') + ` - Retrieved ${response.data.data.length} conversations\n`);
        passed++;
      } else {
        console.log(colorize('❌ FAIL', 'red') + ' - Invalid response\n');
        failed++;
      }
    } catch (error) {
      console.log(colorize('❌ FAIL', 'red') + ` - ${error.message}\n`);
      failed++;
    }

    console.log(colorize('════════════════════════════════════════════════════', 'cyan'));
    console.log(colorize(`📊 RESULTS: ${passed} passed, ${failed} failed`, 'blue'));
    if (failed === 0) {
      console.log(colorize('✨ All AI Chat endpoints verified successfully!', 'green'));
    }
    console.log(colorize('════════════════════════════════════════════════════\n', 'cyan'));

  } catch (error) {
    console.error('Verification failed:', error.message);
  }

  process.exit(0);
}

testEndpoints();
