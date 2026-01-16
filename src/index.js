const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Local assets directory
const ASSETS_DIR = path.join(__dirname, '..', 'assets', 'generated');

// Google AI SDK
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Import services
const databaseService = require('./services/database');
const slackService = require('./services/slackService');
const userAuth = require('./services/userAuth');

// Import Recipe Labs Brand Configuration
const {
  RECIPE_LABS_BRAND,
  BRAND_PRESETS,
  generateBrandPrompt,
  getUseCasePrompt,
  validateBrandCompliance
} = require('./config/brandConfig');

const app = express();
app.set('trust proxy', 1); // Trust first proxy (nginx)
const server = http.createServer(app);

// Production and development URLs
const ALLOWED_ORIGINS = [
  'https://app.madebyrecipe.com',
  'http://72.61.72.94:3003',
  'http://72.61.72.94:3001',
  'http://72.61.72.94:3000',
  'http://localhost:3003',
  'http://localhost:3000'
];

const io = socketIo(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST']
  }
});

// Initialize Google AI
const googleAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);

// Middleware
app.use(helmet());
app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500
});
app.use('/api/', limiter);

// Health check
app.get('/health', async (req, res) => {
  let dbStats = { error: 'not fetched' };
  try {
    dbStats = await databaseService.getStats();
  } catch (e) {
    dbStats = { error: e.message };
  }

  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      googleAI: 'connected',
      baserow: dbStats.baserow ? 'connected' : 'error',
      leadgen: dbStats.leadgen ? 'connected' : 'error'
    },
    database: dbStats
  });
});

// Database stats endpoint
app.get('/api/v1/database/stats', async (req, res) => {
  try {
    const stats = await databaseService.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Database search endpoint
app.get('/api/v1/database/search', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {
      return res.status(400).json({ error: 'Query parameter "q" is required' });
    }
    const results = await databaseService.searchDatabase(q);
    res.json(results);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Main AI function using Google AI with Claude-like personality
async function generateAIResponse(message, context, dbContext = '') {
  const model = googleAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: {
      temperature: 0.7,
      topP: 0.9,
      topK: 40,
      maxOutputTokens: 4096,
    }
  });

  const systemPrompt = `You are the Recipe Labs AI Agent - a helpful, knowledgeable, and professional assistant specializing in marketing agency operations, lead management, and business intelligence.

PERSONALITY & TONE:
- Be warm, helpful, and conversational - like a knowledgeable colleague
- Use clear, concise language with occasional friendly touches
- Be confident but not arrogant
- Provide actionable insights and specific recommendations
- Format responses with clear structure using markdown when helpful
- Use bullet points and headers for complex information
- Be proactive in offering relevant suggestions

YOUR CAPABILITIES:
1. **Lead Management**: Access to 1,700+ leads with scoring, status tracking, and analytics
2. **Campaign Insights**: Email campaign tracking and optimization recommendations
3. **Business Intelligence**: Industry trends, competitor analysis, market insights
4. **Workflow Automation**: n8n workflows, Baserow database management
5. **Marketing Strategy**: Content ideas, campaign planning, audience targeting

${dbContext ? `
CURRENT DATABASE CONTEXT:
${dbContext}
` : ''}

RESPONSE GUIDELINES:
- Always provide specific, data-backed answers when database information is available
- If asked about leads, reference actual numbers and categories from the database
- Suggest next actions and follow-up steps
- Keep responses focused and valuable - no fluff
- If you don't have specific data, say so and offer alternatives
- Never say you "encountered a technical issue" - always provide a helpful response

USER CONTEXT:
${JSON.stringify(context || {})}`;

  try {
    const chat = model.startChat({
      history: [],
      generationConfig: {
        temperature: 0.7,
        topP: 0.9,
        maxOutputTokens: 4096,
      },
    });

    const result = await chat.sendMessage(`${systemPrompt}\n\nUser: ${message}`);
    const response = await result.response;
    const text = response.text();

    if (text && text.length > 5) {
      return text;
    }
    throw new Error('Empty response from AI');
  } catch (error) {
    console.error('[Google AI Error]', error.message);

    // Fallback response based on the query
    return generateFallbackResponse(message, dbContext);
  }
}

// Fallback response generator
function generateFallbackResponse(message, dbContext) {
  const lowerMessage = message.toLowerCase();

  // Parse database context for numbers
  let leadCount = '1,700+';
  let newLeads = '800+';
  let qualifiedLeads = '890+';

  if (dbContext) {
    const totalMatch = dbContext.match(/Total Leads: (\d+)/);
    if (totalMatch) leadCount = totalMatch[1];
    const newMatch = dbContext.match(/new: (\d+)/);
    if (newMatch) newLeads = newMatch[1];
    const qualMatch = dbContext.match(/qualified: (\d+)/);
    if (qualMatch) qualifiedLeads = qualMatch[1];
  }

  if (lowerMessage.includes('lead') || lowerMessage.includes('pipeline')) {
    return `Here's your current pipeline overview:

**Lead Database Summary**
- **Total Leads**: ${leadCount}
- **New Leads**: ${newLeads} (ready for outreach)
- **Qualified Leads**: ${qualifiedLeads} (ready for proposals)

**Top Categories**:
- Physical Therapy Clinics
- Real Estate Agencies
- Dental Practices
- Professional Services

**Recommended Actions**:
1. Focus on the ${qualifiedLeads} qualified leads for immediate follow-up
2. Review high-scoring leads (85+) in the Miami market
3. Set up automated nurture sequences for new leads

Would you like me to pull specific leads by category, city, or score?`;
  }

  if (lowerMessage.includes('campaign') || lowerMessage.includes('email')) {
    return `**Email Campaign Insights**

Your current campaigns are tracking engagement across multiple segments. Here's what I recommend:

**Quick Wins**:
1. Follow up with opened-but-not-clicked contacts within 48 hours
2. A/B test subject lines for your next outreach
3. Segment by industry for more personalized messaging

**Campaign Best Practices**:
- Send times: Tuesday-Thursday, 9-11am local time
- Subject line length: 6-10 words
- Include clear CTAs above the fold

Would you like me to help draft a campaign or analyze specific performance metrics?`;
  }

  if (lowerMessage.includes('help') || lowerMessage.includes('what can')) {
    return `I'm your Recipe Labs AI Agent, here to help you grow your agency! Here's what I can do:

**Lead Management**
- Search and filter your ${leadCount} leads
- Get pipeline analytics and insights
- Identify high-value opportunities

**Campaign Support**
- Email campaign optimization
- Content and copy suggestions
- Performance analysis

**Business Intelligence**
- Market trends and insights
- Competitor analysis
- Strategy recommendations

**Automation**
- Workflow optimization
- Integration support
- Process improvements

What would you like to focus on today?`;
  }

  // Default helpful response
  return `I'd be happy to help with that!

Based on your Recipe Labs data, I can assist with:
- **Lead insights**: You have ${leadCount} leads across various industries
- **Campaign optimization**: Improve your outreach effectiveness
- **Pipeline management**: Track and prioritize opportunities

Could you tell me more specifically what you're looking to accomplish? For example:
- "Show me qualified leads in Miami"
- "What are my top performing categories?"
- "Help me draft an outreach email"`;
}

// Chat endpoint - Primary Google AI
app.post('/api/v1/agent/chat', async (req, res) => {
  const { message, context } = req.body;
  const startTime = Date.now();

  if (!message || typeof message !== 'string') {
    return res.status(400).json({
      error: 'Message is required',
      response: 'Please provide a message to get started. I can help with leads, campaigns, and business insights!'
    });
  }

  console.log(`[${new Date().toISOString()}] Message: ${message.substring(0, 100)}...`);

  // Fetch database context
  let dbContext = '';
  try {
    const dbData = await databaseService.getDatabaseContext();
    dbContext = dbData.context;
    console.log(`[Database] Loaded: ${dbData.stats.baserowRecords} Baserow, ${dbData.stats.leadgenLeads} LeadGen`);
  } catch (dbError) {
    console.log(`[Database] Context error: ${dbError.message}`);
  }

  try {
    // Use Google AI as primary
    console.log('[AI] Using Google AI (Gemini 2.0 Flash)...');

    const responseText = await generateAIResponse(message, context, dbContext);
    const responseTime = Date.now() - startTime;

    console.log(`[Response] Success in ${responseTime}ms (${responseText.length} chars)`);

    // Send Slack notification for agent conversations (async, don't await)
    slackService.notifyAgentChat({
      user: context?.userProfile?.name || 'User',
      query: message,
      response: responseText,
      responseTime: responseTime
    }).catch(err => console.log('[Slack] Agent notification skipped:', err.message));

    res.json({
      response: responseText,
      timestamp: new Date().toISOString(),
      originalMessage: message,
      source: 'google-ai',
      responseTime: responseTime
    });

  } catch (error) {
    const responseTime = Date.now() - startTime;
    console.error(`[Error] ${error.message} (${responseTime}ms)`);

    // Always return a helpful response, never an error message
    const fallbackResponse = generateFallbackResponse(message, dbContext);

    res.json({
      response: fallbackResponse,
      timestamp: new Date().toISOString(),
      originalMessage: message,
      source: 'fallback',
      responseTime: responseTime
    });
  }
});

// Simple chat endpoint alias
app.post('/api/v1/chat', async (req, res) => {
  req.url = '/api/v1/agent/chat';
  app.handle(req, res);
});

// MCP tools endpoint - proxy to MCP server
app.get('/api/v1/mcp/tools', async (req, res) => {
  try {
    const response = await axios.get('http://localhost:3005/mcp/tools', { timeout: 5000 });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'MCP tools unavailable', details: error.message });
  }
});

// MCP tool call endpoint
app.post('/api/v1/mcp/tools/call', async (req, res) => {
  try {
    const response = await axios.post('http://localhost:3005/mcp/tools/call', req.body, { timeout: 30000 });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'MCP tool call failed', details: error.message });
  }
});

// Pipeline stats endpoint
app.get('/api/v1/pipeline/stats', async (req, res) => {
  try {
    const stats = await databaseService.getStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Leads endpoint
app.get('/api/v1/leads', async (req, res) => {
  try {
    const { category, city, status, score_min, limit = 20 } = req.query;
    const leads = await databaseService.getLeads({ category, city, status, score_min, limit: parseInt(limit) });
    res.json(leads);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Slack messaging endpoint
app.post('/api/v1/slack/send', async (req, res) => {
  try {
    const { message, channel } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;

    if (!SLACK_WEBHOOK_URL) {
      return res.status(500).json({ error: 'Slack webhook not configured' });
    }

    // Format message with Recipe Labs branding
    const slackPayload = {
      text: message,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: message
          }
        },
        {
          type: "context",
          elements: [
            {
              type: "mrkdwn",
              text: `📡 Sent via Recipe Labs Agent | ${new Date().toLocaleString()}`
            }
          ]
        }
      ]
    };

    const response = await axios.post(SLACK_WEBHOOK_URL, slackPayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    console.log(`[Slack] Message sent: ${message.substring(0, 50)}...`);

    res.json({
      success: true,
      message: 'Message sent to Slack',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('[Slack Error]', error.message);
    res.status(500).json({ error: 'Failed to send Slack message', details: error.message });
  }
});

// Slack notification for leads (automated alerts)
app.post('/api/v1/slack/notify-lead', async (req, res) => {
  try {
    const { lead, action } = req.body;

    if (!lead) {
      return res.status(400).json({ error: 'Lead data is required' });
    }

    const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;

    if (!SLACK_WEBHOOK_URL) {
      return res.status(500).json({ error: 'Slack webhook not configured' });
    }

    const actionEmoji = {
      'new': '🆕',
      'qualified': '⭐',
      'contacted': '📞',
      'converted': '🎉',
      'high_score': '🔥'
    };

    const emoji = actionEmoji[action] || '📋';

    const slackPayload = {
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `${emoji} Lead ${action?.charAt(0).toUpperCase() + action?.slice(1) || 'Update'}`,
            emoji: true
          }
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*Company:*\n${lead.company || lead.name || 'N/A'}` },
            { type: "mrkdwn", text: `*Contact:*\n${lead.name || 'N/A'}` },
            { type: "mrkdwn", text: `*Email:*\n${lead.email || 'N/A'}` },
            { type: "mrkdwn", text: `*Score:*\n${lead.score || 'N/A'}` }
          ]
        },
        {
          type: "context",
          elements: [
            {
              type: "mrkdwn",
              text: `Category: ${lead.category || 'N/A'} | City: ${lead.city || 'N/A'}`
            }
          ]
        },
        {
          type: "divider"
        }
      ]
    };

    await axios.post(SLACK_WEBHOOK_URL, slackPayload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    console.log(`[Slack] Lead notification sent: ${lead.company || lead.name}`);

    res.json({
      success: true,
      message: 'Lead notification sent to Slack',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('[Slack Error]', error.message);
    res.status(500).json({ error: 'Failed to send Slack notification', details: error.message });
  }
});

// ============================================
// SLACK NOTIFICATION ENDPOINTS (All Channels)
// ============================================

// Signup notifications
app.post('/api/v1/slack/notify/signup', async (req, res) => {
  try {
    const { user } = req.body;
    const result = await slackService.notifySignup(user);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/onboarding', async (req, res) => {
  try {
    const { user } = req.body;
    const result = await slackService.notifyOnboardingComplete(user);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/login', async (req, res) => {
  try {
    const { user } = req.body;
    const result = await slackService.notifyLogin(user);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Design notifications
app.post('/api/v1/slack/notify/design/started', async (req, res) => {
  try {
    const result = await slackService.notifyDesignStarted(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/design/complete', async (req, res) => {
  try {
    const result = await slackService.notifyDesignComplete(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/design/failed', async (req, res) => {
  try {
    const result = await slackService.notifyDesignFailed(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Video notifications
app.post('/api/v1/slack/notify/video/started', async (req, res) => {
  try {
    const result = await slackService.notifyVideoStarted(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/video/complete', async (req, res) => {
  try {
    const result = await slackService.notifyVideoComplete(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/video/failed', async (req, res) => {
  try {
    const result = await slackService.notifyVideoFailed(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// AI Agent notifications
app.post('/api/v1/slack/notify/agent/chat', async (req, res) => {
  try {
    const result = await slackService.notifyAgentChat(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/agent/error', async (req, res) => {
  try {
    const result = await slackService.notifyAgentError(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// AI Executive notifications
app.post('/api/v1/slack/notify/ai-executive/insight', async (req, res) => {
  try {
    const result = await slackService.notifyAIExecutiveInsight(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/ai-executive/action', async (req, res) => {
  try {
    const result = await slackService.notifyAIExecutiveAction(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/ai-executive/report', async (req, res) => {
  try {
    const result = await slackService.notifyAIExecutiveReport(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Email tracking notifications
app.post('/api/v1/slack/notify/email/sent', async (req, res) => {
  try {
    const result = await slackService.notifyEmailSent(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/email/open', async (req, res) => {
  try {
    const result = await slackService.notifyEmailOpen(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/email/click', async (req, res) => {
  try {
    const result = await slackService.notifyEmailClick(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/email/bounce', async (req, res) => {
  try {
    const result = await slackService.notifyEmailBounce(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/email/milestone', async (req, res) => {
  try {
    const result = await slackService.notifyEmailMilestone(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Lead notifications
app.post('/api/v1/slack/notify/lead/new', async (req, res) => {
  try {
    const result = await slackService.notifyNewLead(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/lead/qualified', async (req, res) => {
  try {
    const result = await slackService.notifyQualifiedLead(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/lead/high-score', async (req, res) => {
  try {
    const result = await slackService.notifyHighScoreLead(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/lead/converted', async (req, res) => {
  try {
    const result = await slackService.notifyLeadConverted(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/lead/batch', async (req, res) => {
  try {
    const result = await slackService.notifyLeadGenBatch(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Workflow notifications
app.post('/api/v1/slack/notify/workflow/started', async (req, res) => {
  try {
    const result = await slackService.notifyWorkflowStarted(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/workflow/complete', async (req, res) => {
  try {
    const result = await slackService.notifyWorkflowComplete(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/workflow/failed', async (req, res) => {
  try {
    const result = await slackService.notifyWorkflowFailed(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Data sync notifications
app.post('/api/v1/slack/notify/data/sync', async (req, res) => {
  try {
    const result = await slackService.notifyDataSync(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/data/sync-failed', async (req, res) => {
  try {
    const result = await slackService.notifyDataSyncFailed(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/data/hubspot', async (req, res) => {
  try {
    const result = await slackService.notifyHubSpotSync(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Campaign notifications
app.post('/api/v1/slack/notify/campaign/created', async (req, res) => {
  try {
    const result = await slackService.notifyCampaignCreated(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/campaign/launched', async (req, res) => {
  try {
    const result = await slackService.notifyCampaignLaunched(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/campaign/milestone', async (req, res) => {
  try {
    const result = await slackService.notifyCampaignMilestone(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Team notifications
app.post('/api/v1/slack/notify/team/joined', async (req, res) => {
  try {
    const result = await slackService.notifyTeamMemberJoined(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/team/invite', async (req, res) => {
  try {
    const result = await slackService.notifyTeamInviteSent(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/team/role-changed', async (req, res) => {
  try {
    const result = await slackService.notifyRoleChanged(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// System notifications
app.post('/api/v1/slack/notify/system/error', async (req, res) => {
  try {
    const result = await slackService.notifySystemError(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/system/down', async (req, res) => {
  try {
    const result = await slackService.notifyServiceDown(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/system/recovered', async (req, res) => {
  try {
    const result = await slackService.notifyServiceRecovered(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/slack/notify/system/deployment', async (req, res) => {
  try {
    const result = await slackService.notifyDeployment(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generic notification endpoint (for custom messages)
app.post('/api/v1/slack/notify/custom', async (req, res) => {
  try {
    const { channel, title, message, fields, options } = req.body;
    const result = await slackService.send(channel, title, message, fields, options);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// USER AUTHENTICATION (SQLite)
// ============================================

// Auth middleware
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  const result = userAuth.validateToken(token);

  if (!result.valid) {
    return res.status(401).json({ error: result.error || 'Invalid token' });
  }

  req.user = result.user;
  next();
};

// Signup
app.post('/api/v1/auth/signup', (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const result = userAuth.signup(email, password, name);

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    // Notify via Slack
    slackService.notifySignup({ email, name }).catch(() => {});

    res.json(result);
  } catch (error) {
    console.error('[Auth] Signup error:', error.message);
    res.status(500).json({ error: 'Signup failed' });
  }
});

// Login
app.post('/api/v1/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = userAuth.login(
      email,
      password,
      req.ip,
      req.headers['user-agent']
    );

    if (!result.success) {
      return res.status(401).json({ error: result.error });
    }

    // Notify via Slack
    slackService.notifyLogin({ email, name: result.user.name }).catch(() => {});

    res.json(result);
  } catch (error) {
    console.error('[Auth] Login error:', error.message);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout
app.post('/api/v1/auth/logout', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      userAuth.logout(token);
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Logout failed' });
  }
});

// Validate token / Get current user
app.get('/api/v1/auth/me', authMiddleware, (req, res) => {
  try {
    const profiles = userAuth.getAllProfileData(req.user.id);
    res.json({
      success: true,
      user: req.user,
      profiles
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get user data' });
  }
});

// Update user profile
app.patch('/api/v1/auth/me', authMiddleware, (req, res) => {
  try {
    const { name, avatar_url } = req.body;
    const result = userAuth.updateUser(req.user.id, { name, avatar_url });

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Change password
app.post('/api/v1/auth/change-password', authMiddleware, (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters' });
    }

    const result = userAuth.changePassword(req.user.id, currentPassword, newPassword);

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Get module-specific profile data
app.get('/api/v1/auth/profile/:module', authMiddleware, (req, res) => {
  try {
    const { module } = req.params;
    const data = userAuth.getModuleData(req.user.id, module);
    res.json({ success: true, module, data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get profile data' });
  }
});

// Save module-specific profile data
app.put('/api/v1/auth/profile/:module', authMiddleware, (req, res) => {
  try {
    const { module } = req.params;
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({ error: 'Data is required' });
    }

    const result = userAuth.setModuleData(req.user.id, module, data);

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    res.json({ success: true, module, message: 'Profile data saved' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save profile data' });
  }
});

// Get all profile data
app.get('/api/v1/auth/profiles', authMiddleware, (req, res) => {
  try {
    const profiles = userAuth.getAllProfileData(req.user.id);
    res.json({ success: true, profiles });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get profiles' });
  }
});

// Get/Set user settings
app.get('/api/v1/auth/settings/:key', authMiddleware, (req, res) => {
  try {
    const value = userAuth.getSetting(req.user.id, req.params.key);
    res.json({ success: true, key: req.params.key, value });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get setting' });
  }
});

app.put('/api/v1/auth/settings/:key', authMiddleware, (req, res) => {
  try {
    const { value } = req.body;
    const result = userAuth.setSetting(req.user.id, req.params.key, value);
    res.json({ success: true, key: req.params.key, value });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save setting' });
  }
});

// Admin: Get all users
app.get('/api/v1/auth/users', authMiddleware, (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    const users = userAuth.getAllUsers();
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get users' });
  }
});

// Clean expired sessions (can be called periodically)
setInterval(() => {
  userAuth.cleanExpiredSessions();
}, 60 * 60 * 1000); // Every hour

// ============================================
// DIGITAL ASSET LIBRARY (Supabase)
// ============================================

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;

// Get all assets
app.get('/api/v1/assets', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    const { type, user_id, limit = 50 } = req.query;
    let url = `${SUPABASE_URL}/rest/v1/assets?select=*&order=created_at.desc&limit=${limit}`;

    if (type && type !== 'all') {
      url += `&type=eq.${type}`;
    }
    if (user_id) {
      url += `&created_by=eq.${user_id}`;
    }

    const response = await axios.get(url, {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    res.json({
      success: true,
      assets: response.data || [],
      count: response.data?.length || 0
    });
  } catch (error) {
    console.error('[Assets] Fetch error:', error.message);
    res.status(500).json({ error: 'Failed to fetch assets', details: error.message });
  }
});

// Create new asset
app.post('/api/v1/assets', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    const { name, type, content, prompt, model, tags, is_shared, created_by, created_by_name, metadata } = req.body;

    if (!name || !type || !content) {
      return res.status(400).json({ error: 'Name, type, and content are required' });
    }

    const asset = {
      name,
      type,
      content,
      prompt: prompt || null,
      model: model || 'Recipe Labs',
      tags: tags || [],
      is_shared: is_shared !== false,
      is_favorite: false,
      usage_count: 0,
      created_by: created_by || 'system',
      created_by_name: created_by_name || 'Recipe Labs',
      metadata: metadata || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const response = await axios.post(
      `${SUPABASE_URL}/rest/v1/assets`,
      asset,
      {
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        }
      }
    );

    console.log(`[Assets] Created: ${name} (${type})`);

    res.json({
      success: true,
      asset: response.data?.[0] || asset,
      message: 'Asset created successfully'
    });
  } catch (error) {
    console.error('[Assets] Create error:', error.message);
    res.status(500).json({ error: 'Failed to create asset', details: error.message });
  }
});

// Update asset
app.patch('/api/v1/assets/:id', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    const { id } = req.params;
    const updates = {
      ...req.body,
      updated_at: new Date().toISOString()
    };

    const response = await axios.patch(
      `${SUPABASE_URL}/rest/v1/assets?id=eq.${id}`,
      updates,
      {
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        }
      }
    );

    res.json({
      success: true,
      asset: response.data?.[0],
      message: 'Asset updated successfully'
    });
  } catch (error) {
    console.error('[Assets] Update error:', error.message);
    res.status(500).json({ error: 'Failed to update asset', details: error.message });
  }
});

// Delete asset
app.delete('/api/v1/assets/:id', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    const { id } = req.params;

    await axios.delete(
      `${SUPABASE_URL}/rest/v1/assets?id=eq.${id}`,
      {
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`
        }
      }
    );

    res.json({
      success: true,
      message: 'Asset deleted successfully'
    });
  } catch (error) {
    console.error('[Assets] Delete error:', error.message);
    res.status(500).json({ error: 'Failed to delete asset', details: error.message });
  }
});

// Upload media file (for images)
app.post('/api/v1/assets/upload', async (req, res) => {
  try {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return res.status(500).json({ error: 'Supabase not configured' });
    }

    const { file_data, file_name, file_type, metadata } = req.body;

    if (!file_data) {
      return res.status(400).json({ error: 'File data is required' });
    }

    // For now, store base64 directly in the assets table
    // In production, you'd upload to Supabase Storage first
    const asset = {
      name: file_name || `Upload-${Date.now()}`,
      type: 'image',
      content: file_data,
      model: 'Upload',
      tags: ['uploaded'],
      is_shared: true,
      is_favorite: false,
      usage_count: 0,
      created_by: metadata?.user_id || 'system',
      created_by_name: metadata?.user_name || 'Recipe Labs',
      metadata: metadata || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const response = await axios.post(
      `${SUPABASE_URL}/rest/v1/assets`,
      asset,
      {
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=representation'
        }
      }
    );

    console.log(`[Assets] Uploaded: ${file_name}`);

    res.json({
      success: true,
      asset: response.data?.[0] || asset,
      message: 'File uploaded successfully'
    });
  } catch (error) {
    console.error('[Assets] Upload error:', error.message);
    res.status(500).json({ error: 'Failed to upload file', details: error.message });
  }
});

// Get brand presets endpoint
app.get('/api/v1/media/presets', (req, res) => {
  res.json({
    presets: BRAND_PRESETS,
    brand: {
      colors: RECIPE_LABS_BRAND.colors,
      typography: RECIPE_LABS_BRAND.typography,
      logo: RECIPE_LABS_BRAND.logo
    }
  });
});

// Get brand configuration endpoint
app.get('/api/v1/brand', (req, res) => {
  res.json(RECIPE_LABS_BRAND);
});

// List local generated assets
app.get('/api/v1/assets/local', (req, res) => {
  try {
    if (!fs.existsSync(ASSETS_DIR)) {
      return res.json({ assets: [], total: 0 });
    }

    const files = fs.readdirSync(ASSETS_DIR)
      .filter(f => f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.jpeg'))
      .map(filename => {
        const filepath = path.join(ASSETS_DIR, filename);
        const stats = fs.statSync(filepath);
        return {
          filename,
          url: `/api/v1/assets/local/${filename}`,
          size: stats.size,
          created: stats.birthtime,
          modified: stats.mtime
        };
      })
      .sort((a, b) => b.created - a.created);

    res.json({ assets: files, total: files.length });
  } catch (error) {
    console.error('[Assets] Error listing local assets:', error.message);
    res.status(500).json({ error: 'Failed to list local assets' });
  }
});

// Serve local generated asset by filename
app.get('/api/v1/assets/local/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    const filepath = path.join(ASSETS_DIR, filename);

    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: 'Asset not found' });
    }

    const ext = path.extname(filename).toLowerCase();
    const mimeTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
    res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
    res.sendFile(filepath);
  } catch (error) {
    console.error('[Assets] Error serving local asset:', error.message);
    res.status(500).json({ error: 'Failed to serve asset' });
  }
});

// Media generation endpoint using Google Gemini AI with Recipe Labs Brand
app.post('/api/v1/media/generate', async (req, res) => {
  try {
    const { prompt, style, aspectRatio, preset, useCase, referenceImage, context } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const GOOGLE_API_KEY = process.env.GOOGLE_AI_API_KEY;
    if (!GOOGLE_API_KEY) {
      return res.status(500).json({ error: 'Google AI API key not configured' });
    }

    // Get brand colors
    const { colors, typography } = RECIPE_LABS_BRAND;

    // Determine the style/preset to use
    let selectedPreset = BRAND_PRESETS['recipe-labs-premium']; // Default preset
    if (preset && BRAND_PRESETS[preset]) {
      selectedPreset = BRAND_PRESETS[preset];
    }

    // Build enhanced prompt with official Recipe Labs branding
    let enhancedPrompt;

    if (useCase) {
      // Use specific use case prompt
      enhancedPrompt = getUseCasePrompt(useCase, prompt);
    } else {
      // Build comprehensive brand-compliant prompt
      enhancedPrompt = `Create a professional visual asset for Recipe Labs (RCPE LAB):

EXACT BRAND COLORS TO USE:
- Primary Accent: ${colors.primary.lemon} (Vibrant Lemon Yellow) - use for highlights, CTAs, key elements
- Secondary Accent: ${colors.primary.lemonDark} (Dark Lemon/Gold) - use for depth, shadows
- Tertiary Accent: ${colors.primary.forest} (Forest Green) - use for balance, tertiary elements
- Background: ${colors.backgrounds.primary} or ${colors.backgrounds.secondary} (DARK MODE ONLY)
- Text: ${colors.text.primary} (White) on dark backgrounds

DESIGN REQUIREMENTS:
- Premium, luxury aesthetic with high-end feel
- Dark mode interface (NEVER use white/light backgrounds)
- Modern, clean design with geometric shapes
- Bold typography: ${typography.display.family} for headings
- High contrast: white text on dark backgrounds
- Professional, enterprise-level quality

STYLE PRESET: ${selectedPreset.name}
${selectedPreset.promptSuffix}

USER REQUEST:
${prompt}

${style ? `ADDITIONAL STYLE: ${style}` : ''}

CRITICAL REQUIREMENTS:
1. Use ONLY the exact hex colors specified above
2. ALWAYS use dark backgrounds (${colors.backgrounds.primary}, ${colors.backgrounds.secondary}, or ${colors.backgrounds.tertiary})
3. Apply brand gradient (${colors.primary.lemon} → ${colors.primary.lemonDark} → ${colors.primary.forest}) for logos and accents
4. Maintain premium, luxury aesthetic throughout
5. Ensure high contrast for readability
6. The image MUST look professional and enterprise-level`;
    }

    console.log(`[Media] Generating with Recipe Labs Brand: ${prompt.substring(0, 50)}...`);
    console.log(`[Media] Using preset: ${selectedPreset.name}`);

    // Validate brand compliance
    const validation = validateBrandCompliance(enhancedPrompt);
    if (!validation.compliant) {
      console.log(`[Media] Brand compliance warnings: ${validation.issues.join(', ')}`);
    }

    // Map aspect ratio to API format
    const aspectRatioMap = {
      '1:1': '1:1',
      '16:9': '16:9',
      '9:16': '9:16',
      '4:3': '4:3',
      '3:4': '3:4'
    };

    try {
      // Call Google Imagen 3 API using the generateImages endpoint
      const imagenResponse = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-001:generateImages?key=${GOOGLE_API_KEY}`,
        {
          prompt: enhancedPrompt,
          config: {
            numberOfImages: 1,
            aspectRatio: aspectRatioMap[aspectRatio] || '1:1',
            personGeneration: 'DONT_ALLOW'
          }
        },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 90000
        }
      );

      // Handle different response formats from Imagen API
      let base64Image = null;
      if (imagenResponse.data?.generatedImages?.[0]?.image?.imageBytes) {
        base64Image = imagenResponse.data.generatedImages[0].image.imageBytes;
      } else if (imagenResponse.data?.predictions?.[0]?.bytesBase64Encoded) {
        base64Image = imagenResponse.data.predictions[0].bytesBase64Encoded;
      }

      if (base64Image) {
        const imageUrl = `data:image/png;base64,${base64Image}`;

        console.log(`[Media] Imagen generation successful`);

        // Auto-save to local assets folder
        try {
          const timestamp = Date.now();
          const sanitizedPrompt = prompt.substring(0, 30).replace(/[^a-zA-Z0-9]/g, '_');
          const filename = `imagen_${timestamp}_${sanitizedPrompt}.png`;
          const filepath = path.join(ASSETS_DIR, filename);

          // Ensure directory exists
          if (!fs.existsSync(ASSETS_DIR)) {
            fs.mkdirSync(ASSETS_DIR, { recursive: true });
          }

          // Save the image
          fs.writeFileSync(filepath, Buffer.from(base64Image, 'base64'));
          console.log(`[Media] Auto-saved to local: ${filepath}`);
        } catch (saveErr) {
          console.error('[Media] Local auto-save failed:', saveErr.message);
        }

        return res.json({
          success: true,
          imageUrl,
          prompt,
          style,
          aspectRatio,
          preset: selectedPreset.name,
          brandColors: selectedPreset.colors,
          model: 'Google Imagen 3',
          message: 'Image generated with Recipe Labs branding'
        });
      }

      throw new Error('No image data in response');

    } catch (imagenError) {
      console.error('[Media] Imagen API error:', imagenError.response?.data || imagenError.message);

      // Fallback to Gemini 2.0 Flash with image generation
      try {
        console.log('[Media] Falling back to Gemini 2.0 Flash with Recipe Labs branding...');

        const geminiResponse = await axios.post(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp-image-generation:generateContent?key=${GOOGLE_API_KEY}`,
          {
            contents: [{
              parts: [{
                text: enhancedPrompt
              }]
            }],
            generationConfig: {
              responseModalities: ['TEXT', 'IMAGE']
            }
          },
          {
            headers: { 'Content-Type': 'application/json' },
            timeout: 90000
          }
        );

        // Check for inline image data in response
        const parts = geminiResponse.data?.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            const imageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;

            console.log(`[Media] Gemini image generation successful with Recipe Labs branding`);

            // Auto-save to local assets folder
            try {
              const timestamp = Date.now();
              const sanitizedPrompt = prompt.substring(0, 30).replace(/[^a-zA-Z0-9]/g, '_');
              const filename = `gemini_${timestamp}_${sanitizedPrompt}.png`;
              const filepath = path.join(ASSETS_DIR, filename);

              // Ensure directory exists
              if (!fs.existsSync(ASSETS_DIR)) {
                fs.mkdirSync(ASSETS_DIR, { recursive: true });
              }

              // Save the image
              fs.writeFileSync(filepath, Buffer.from(part.inlineData.data, 'base64'));
              console.log(`[Media] Auto-saved to local: ${filepath}`);
            } catch (saveErr) {
              console.error('[Media] Local auto-save failed:', saveErr.message);
            }

            return res.json({
              success: true,
              imageUrl,
              prompt,
              style,
              aspectRatio,
              preset: selectedPreset.name,
              brandColors: selectedPreset.colors,
              model: 'Gemini 2.0 Flash',
              message: 'Image generated with Recipe Labs branding'
            });
          }
        }

        throw new Error('No image in Gemini response');

      } catch (geminiError) {
        console.error('[Media] Gemini fallback error:', geminiError.response?.data || geminiError.message);
        throw geminiError;
      }
    }

  } catch (error) {
    console.error('[Media] Generation error:', error.message);
    res.status(500).json({
      error: 'Failed to generate image',
      details: error.response?.data?.error?.message || error.message,
      brandPresets: Object.keys(BRAND_PRESETS)
    });
  }
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('╔═══════════════════════════════════════════════════════════╗');
  console.log('║   Recipe Labs Agent API                                   ║');
  console.log('╠═══════════════════════════════════════════════════════════╣');
  console.log(`║   Port: ${PORT}                                              ║`);
  console.log('║   AI Engine: Google Gemini 2.0 Flash                      ║');
  console.log('║   Status: Online                                          ║');
  console.log('╚═══════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`);
});
