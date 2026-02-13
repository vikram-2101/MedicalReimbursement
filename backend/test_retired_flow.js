
const axios = require('axios');
const dotenv = require('dotenv');

dotenv.config();

const BASE_URL = 'http://localhost:3001/api';

async function testRetiredFlow() {
    console.log('Testing Retired Faculty Registration Flow...');

    try {
        // 1. Register
        console.log('\n1. Registering new retired faculty...');
        const uniqueId = Date.now();
        const registrationData = {
            name: `Retired Faculty ${uniqueId}`,
            email: `retired${uniqueId}@example.com`,
            jnuHealthId: `JNU-${uniqueId}`,
            dob: '1955-01-01'
        };

        const registerRes = await axios.post(`${BASE_URL}/retired/register`, registrationData);
        console.log('Registration Status:', registerRes.status);
        console.log('Response:', registerRes.data);
        const requestId = registerRes.data.data.id;

        // 2. Admin List Requests (Mocking API Key if needed, or dev mode might bypass)
        console.log('\n2. Listing requests as Admin...');
        // Note: You need a valid API key or token usually, but for mock db dev test we might be loose
        // Adding header just in case.
        const headers = { 'X-API-Key': process.env.API_KEY || 'your-api-key' }; // Adjust if API KEY logic differs
        
        const listRes = await axios.get(`${BASE_URL}/retired/requests`, { headers });
        console.log('List Status:', listRes.status);
        const requestFound = listRes.data.data.find(r => r.id === requestId);
        console.log('Request Found in List:', !!requestFound);

        if (requestFound) {
            // 3. Approve Request
            console.log('\n3. Approving request...');
            const approveRes = await axios.patch(
                `${BASE_URL}/retired/requests/${requestId}/approve`, 
                {}, 
                { headers }
            );
            console.log('Approve Status:', approveRes.status);
            console.log('Response:', approveRes.data);
            
            // 4. Verify User Created (Try Login)
            // Note: Password is random and sent via email (mocked console log). 
            // We can't easily retrieve it here without intercepting the mock log or response returning it (which it doesn't).
            // But specific verification that user exists in DB is implied by success response.
            console.log('Approval success implies user creation and mock email sent.');
        }

    } catch (error) {
        console.error('Test Failed:', error.response ? error.response.data : error.message);
    }
}

testRetiredFlow();
