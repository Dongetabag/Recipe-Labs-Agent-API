const axios = require('axios');

class N8nService {
  constructor() {
    this.baseURL = process.env.N8N_API_URL || 'https://n8n.srv1167160.hstgr.cloud';
    this.apiKey = process.env.N8N_API_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1OWQyOTc0OC1kM2ZlLTQyZjUtOGJiZS1iMzg2YzA5YTMwNmUiLCJpc3MiOiJuOG4iLCJhdWQiOiJwdWJsaWMtYXBpIiwiaWF0IjoxNzY3NjMwNDI1fQ.Vg8Lwx5QNluxMvb8DWABDbAQ1vA89zF7Kj0sBHP5xNE';
  }

  async executeWorkflow(workflowId, inputData) {
    try {
      const response = await axios.post(
        `${this.baseURL}/api/v1/workflows/${workflowId}/execute`,
        { data: inputData },
        {
          headers: {
            'X-N8N-API-KEY': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );
      return response.data;
    } catch (error) {
      throw new Error(`n8n API error: ${error.message}`);
    }
  }

  async triggerWebhook(webhookPath, data) {
    try {
      const response = await axios.post(
        `${this.baseURL}/webhook/${webhookPath}`,
        data,
        {
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );
      return response.data;
    } catch (error) {
      throw new Error(`n8n webhook error: ${error.message}`);
    }
  }

  async getWorkflow(workflowId) {
    try {
      const response = await axios.get(
        `${this.baseURL}/api/v1/workflows/${workflowId}`,
        {
          headers: {
            'X-N8N-API-KEY': this.apiKey
          }
        }
      );
      return response.data;
    } catch (error) {
      throw new Error(`n8n API error: ${error.message}`);
    }
  }

  async createWorkflow(workflowData) {
    try {
      const response = await axios.post(
        `${this.baseURL}/api/v1/workflows`,
        workflowData,
        {
          headers: {
            'X-N8N-API-KEY': this.apiKey,
            'Content-Type': 'application/json'
          }
        }
      );
      return response.data;
    } catch (error) {
      throw new Error(`n8n API error: ${error.message}`);
    }
  }
}

module.exports = new N8nService();

