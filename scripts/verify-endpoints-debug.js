/**
 * Debug endpoint verification with detailed error logging
 */

import axios from 'axios';

const BASE_URL = 'http://localhost:5000';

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
  console.log('\n🔍 Testing AI Chat Endpoints\n');

  const token = await getAuthToken();
  if (!token) {
    console.error('Cannot get auth token');
    return;
  }

  const headers = { Authorization: `Bearer ${token}` };

  // Test Send Message
  console.log('1. Testing Send Message endpoint...');
  try {
    const response = await axios.post(`${BASE_URL}/api/ai-chat/message`, {
      message: 'Show me all leads',
      conversationId: null
    }, { headers });
    console.log('✅ Send Message SUCCESS');
    console.log('Response:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    console.log('❌ Send Message FAILED');
    console.log('Status:', error.response?.status);
    console.log('Data:', error.response?.data);
  }

  console.log('\n2. Testing Health endpoint...');
  try {
    const response = await axios.post(`${BASE_URL}/api/ai-chat/health`, {}, { headers });
    console.log('✅ Health SUCCESS');
    console.log('Response:', JSON.stringify(response.data, null, 2));
  } catch (error) {
    console.log('❌ Health FAILED');
    console.log('Status:', error.response?.status);
    console.log('Data:', error.response?.data);
  }

  console.log('\n3. Testing Get Conversations endpoint...');
  try {
    const response = await axios.get(`${BASE_URL}/api/ai-chat/conversations`, { headers });
    console.log('✅ Conversations SUCCESS');
    console.log('Response: Got', response.data.data.length, 'conversations');
  } catch (error) {
    console.log('❌ Conversations FAILED');
    console.log('Status:', error.response?.status);
    console.log('Data:', error.response?.data);
  }

  process.exit(0);
}

testEndpoints();
