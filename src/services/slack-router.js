/**
 * Recipe Labs Slack Router
 *
 * Intelligent message routing to 27 dedicated Slack channels
 * Uses Bot Token + Channel IDs for reliable delivery
 * Used by MCP tools, n8n automations, and the slackService
 */

const axios = require('axios');

// ═══════════════════════════════════════════════════════════════════════════
// CHANNEL CONFIGURATION - 27 Channels with IDs
// ═══════════════════════════════════════════════════════════════════════════

const CHANNELS = {
  // ═══════════════════════════════════════════════════════════════
  // SALES & LEADS
  // ═══════════════════════════════════════════════════════════════
  'leads-new': {
    channelId: 'C0A8THLSMBL',
    webhookEnv: 'SLACK_WEBHOOK_LEADS_NEW',
    emoji: '🆕',
    color: '#36a64f',
    description: 'Fresh leads from all sources',
    triggers: ['lead_created', 'form_submission', 'scraped_lead']
  },
  'leads-hot': {
    channelId: 'C0A8Q553DTP',
    webhookEnv: 'SLACK_WEBHOOK_LEADS_HOT',
    emoji: '🔥',
    color: '#ff6b35',
    description: 'High-score leads requiring immediate action',
    triggers: ['lead_score_high', 'demo_request', 'pricing_page_visit']
  },
  'leads-qualified': {
    channelId: 'C0A8C4MUL23',
    webhookEnv: 'SLACK_WEBHOOK_LEADS_QUALIFIED',
    emoji: '✅',
    color: '#2ecc71',
    description: 'Leads marked as qualified',
    triggers: ['lead_qualified', 'status_qualified']
  },
  'leads-lost': {
    channelId: 'C0A9MSW87BJ',
    webhookEnv: 'SLACK_WEBHOOK_LEADS_LOST',
    emoji: '❌',
    color: '#95a5a6',
    description: 'Lost opportunities for analysis',
    triggers: ['lead_lost', 'deal_closed_lost']
  },

  // ═══════════════════════════════════════════════════════════════
  // EMAIL & OUTREACH
  // ═══════════════════════════════════════════════════════════════
  'email-sent': {
    channelId: 'C0A8X5YQVNY',
    webhookEnv: 'SLACK_WEBHOOK_EMAIL_SENT',
    emoji: '📤',
    color: '#3498db',
    description: 'Outbound email log',
    triggers: ['email_sent', 'campaign_email_sent']
  },
  'email-replies': {
    channelId: 'C0A8Q55JLBX',
    webhookEnv: 'SLACK_WEBHOOK_EMAIL_REPLIES',
    emoji: '📬',
    color: '#9b59b6',
    description: 'Inbound email responses',
    triggers: ['email_reply', 'positive_response']
  },
  'email-bounces': {
    channelId: 'C0A8THMNY9Y',
    webhookEnv: 'SLACK_WEBHOOK_EMAIL_BOUNCES',
    emoji: '⚠️',
    color: '#e74c3c',
    description: 'Failed email deliveries',
    triggers: ['hard_bounce', 'soft_bounce']
  },
  'outreach-campaigns': {
    channelId: 'C0A8M6N1K0B',
    webhookEnv: 'SLACK_WEBHOOK_OUTREACH_CAMPAIGNS',
    emoji: '📊',
    color: '#1abc9c',
    description: 'Campaign performance updates',
    triggers: ['campaign_started', 'campaign_ended', 'campaign_milestone']
  },

  // ═══════════════════════════════════════════════════════════════
  // CLIENT & PROJECTS
  // ═══════════════════════════════════════════════════════════════
  'client-inquiries': {
    channelId: 'C0A8M6MC4UT',
    webhookEnv: 'SLACK_WEBHOOK_CLIENT_INQUIRIES',
    emoji: '💼',
    color: '#e67e22',
    description: 'New business inquiries',
    triggers: ['contact_form', 'rfp_received', 'new_inquiry']
  },
  'client-onboarding': {
    channelId: 'C0A8RGMUJK0',
    webhookEnv: 'SLACK_WEBHOOK_CLIENT_ONBOARDING',
    emoji: '🚀',
    color: '#27ae60',
    description: 'New client setup progress',
    triggers: ['contract_signed', 'onboarding_started', 'onboarding_complete']
  },
  'client-feedback': {
    channelId: 'C0A8RGN8346',
    webhookEnv: 'SLACK_WEBHOOK_CLIENT_FEEDBACK',
    emoji: '⭐',
    color: '#f1c40f',
    description: 'Reviews and testimonials',
    triggers: ['survey_response', 'review_posted', 'nps_score']
  },
  'projects-active': {
    channelId: 'C0A8Q550CG5',
    webhookEnv: 'SLACK_WEBHOOK_PROJECTS_ACTIVE',
    emoji: '📁',
    color: '#3498db',
    description: 'Current project updates',
    triggers: ['milestone_completed', 'deliverable_ready', 'project_update']
  },

  // ═══════════════════════════════════════════════════════════════
  // DEALS & REVENUE
  // ═══════════════════════════════════════════════════════════════
  'deals-pipeline': {
    channelId: 'C0A8M6M7FBM',
    webhookEnv: 'SLACK_WEBHOOK_DEALS_PIPELINE',
    emoji: '📈',
    color: '#9b59b6',
    description: 'Deal stage changes',
    triggers: ['deal_stage_change', 'deal_value_change']
  },
  'deals-won': {
    channelId: 'C0A8C4P22Q7',
    webhookEnv: 'SLACK_WEBHOOK_DEALS_WON',
    emoji: '🎉',
    color: '#2ecc71',
    description: 'Closed deals - celebrate!',
    triggers: ['deal_won', 'deal_closed_won']
  },
  'deals-at-risk': {
    channelId: 'C0A96FJ3QN5',
    webhookEnv: 'SLACK_WEBHOOK_DEALS_AT_RISK',
    emoji: '🚨',
    color: '#e74c3c',
    description: 'Stalled or declining deals',
    triggers: ['deal_stalled', 'no_activity_7d', 'negative_signal']
  },
  'invoices': {
    channelId: 'C0A9MSW69J4',
    webhookEnv: 'SLACK_WEBHOOK_INVOICES',
    emoji: '💵',
    color: '#27ae60',
    description: 'Payment notifications',
    triggers: ['invoice_sent', 'payment_received', 'invoice_overdue']
  },

  // ═══════════════════════════════════════════════════════════════
  // AUTOMATION & SYSTEM
  // ═══════════════════════════════════════════════════════════════
  'automation-logs': {
    channelId: 'C0A8RGNCWJJ',
    webhookEnv: 'SLACK_WEBHOOK_AUTOMATION_LOGS',
    emoji: '🤖',
    color: '#7f8c8d',
    description: 'n8n workflow executions',
    triggers: ['workflow_complete', 'workflow_error']
  },
  'system-alerts': {
    channelId: 'C0A96FJCVA5',
    webhookEnv: 'SLACK_WEBHOOK_SYSTEM_ALERTS',
    emoji: '🔔',
    color: '#e74c3c',
    description: 'Critical system notifications',
    triggers: ['api_error', 'rate_limit', 'downtime', 'critical_error']
  },
  'daily-briefing': {
    channelId: 'C0A96FJFEGH',
    webhookEnv: 'SLACK_WEBHOOK_DAILY_BRIEFING',
    emoji: '☀️',
    color: '#f39c12',
    description: 'Morning intelligence report',
    triggers: ['scheduled_8am', 'briefing_generated']
  },
  'ai-insights': {
    channelId: 'C0A8THMFU9Y',
    webhookEnv: 'SLACK_WEBHOOK_AI_INSIGHTS',
    emoji: '🧠',
    color: '#8e44ad',
    description: 'AI-generated observations',
    triggers: ['pattern_detected', 'recommendation', 'anomaly_detected']
  },

  // ═══════════════════════════════════════════════════════════════
  // ANALYTICS & REPORTING
  // ═══════════════════════════════════════════════════════════════
  'metrics-daily': {
    channelId: 'C0A8X5ZJL4C',
    webhookEnv: 'SLACK_WEBHOOK_METRICS_DAILY',
    emoji: '📊',
    color: '#3498db',
    description: 'Daily KPI snapshots',
    triggers: ['daily_metrics', 'eod_report']
  },
  'metrics-weekly': {
    channelId: 'C0A8C4NU2LX',
    webhookEnv: 'SLACK_WEBHOOK_METRICS_WEEKLY',
    emoji: '📈',
    color: '#2980b9',
    description: 'Weekly rollup reports',
    triggers: ['weekly_metrics', 'friday_report']
  },
  'conversion-alerts': {
    channelId: 'C0A9MSWF2RW',
    webhookEnv: 'SLACK_WEBHOOK_CONVERSION_ALERTS',
    emoji: '🎯',
    color: '#e67e22',
    description: 'Conversion rate changes',
    triggers: ['conversion_spike', 'conversion_drop']
  },

  // ═══════════════════════════════════════════════════════════════
  // TALENT & EVENTS (Day Hill Dome)
  // ═══════════════════════════════════════════════════════════════
  'talent-inquiries': {
    channelId: 'C0A9MSVPTGQ',
    webhookEnv: 'SLACK_WEBHOOK_TALENT_INQUIRIES',
    emoji: '🎤',
    color: '#9b59b6',
    description: 'Artist/performer inquiries',
    triggers: ['booking_inquiry', 'talent_form']
  },
  'talent-confirmed': {
    channelId: 'C0A8THG43SN',
    webhookEnv: 'SLACK_WEBHOOK_TALENT_CONFIRMED',
    emoji: '🎪',
    color: '#2ecc71',
    description: 'Confirmed bookings',
    triggers: ['talent_confirmed', 'booking_contract_signed']
  },
  'events-upcoming': {
    channelId: 'C0A8X5ZGKB6',
    webhookEnv: 'SLACK_WEBHOOK_EVENTS_UPCOMING',
    emoji: '📅',
    color: '#3498db',
    description: 'Upcoming event reminders',
    triggers: ['event_7d', 'event_1d', 'event_1h']
  },
  'events-revenue': {
    channelId: 'C0A96FHTT09',
    webhookEnv: 'SLACK_WEBHOOK_EVENTS_REVENUE',
    emoji: '🎟️',
    color: '#27ae60',
    description: 'Ticket sales & revenue',
    triggers: ['ticket_sale', 'sellout', 'revenue_milestone']
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// LEGACY CHANNEL MAPPING - Maps old channel names to new ones
// ═══════════════════════════════════════════════════════════════════════════

const LEGACY_CHANNEL_MAP = {
  'SIGNUPS': 'leads-new',
  'DESIGN': 'projects-active',
  'VIDEO': 'projects-active',
  'AGENT_CHAT': 'ai-insights',
  'AI_EXECUTIVE': 'ai-insights',
  'EMAIL': 'email-sent',
  'LEADS': 'leads-new',
  'WORKFLOWS': 'automation-logs',
  'DATA_SYNC': 'automation-logs',
  'CAMPAIGNS': 'outreach-campaigns',
  'TEAM': 'client-onboarding',
  'SYSTEM': 'system-alerts'
};

// ═══════════════════════════════════════════════════════════════════════════
// SMART ROUTER CLASS
// ═══════════════════════════════════════════════════════════════════════════

class SlackRouter {
  constructor() {
    this.channels = CHANNELS;
    this.botToken = process.env.SLACK_BOT_TOKEN;
    this.defaultWebhook = process.env.SLACK_WEBHOOK_URL;
    this.triggerMap = this.buildTriggerMap();
    this.enabled = !!(this.botToken || this.defaultWebhook);
    this.useApi = !!this.botToken;

    // Log configuration on startup
    if (this.botToken) {
      console.log(`[Slack Router] Using Bot Token API with ${Object.keys(CHANNELS).length} channels`);
    } else if (this.defaultWebhook) {
      const configuredChannels = Object.entries(CHANNELS)
        .filter(([key, config]) => !!process.env[config.webhookEnv])
        .map(([key]) => key);

      if (configuredChannels.length > 0) {
        console.log(`[Slack Router] Using webhooks - configured: ${configuredChannels.join(', ')}`);
      } else {
        console.log(`[Slack Router] Using default webhook for all channels`);
      }
    } else {
      console.log(`[Slack Router] DISABLED - no bot token or webhook configured`);
    }
  }

  /**
   * Build reverse lookup: trigger -> channel
   */
  buildTriggerMap() {
    const map = {};
    for (const [channel, config] of Object.entries(this.channels)) {
      for (const trigger of config.triggers) {
        if (!map[trigger]) map[trigger] = [];
        map[trigger].push(channel);
      }
    }
    return map;
  }

  /**
   * Get webhook URL for a channel (falls back to default)
   */
  getWebhookForChannel(channelKey) {
    const channel = this.channels[channelKey];
    if (!channel) return this.defaultWebhook;

    const specificWebhook = process.env[channel.webhookEnv];
    return specificWebhook || this.defaultWebhook;
  }

  /**
   * Resolve legacy channel name to new channel key
   */
  resolveChannel(channelKey) {
    // Check if it's a legacy channel name
    if (LEGACY_CHANNEL_MAP[channelKey]) {
      return LEGACY_CHANNEL_MAP[channelKey];
    }
    // Check if it's already a valid channel key
    if (this.channels[channelKey]) {
      return channelKey;
    }
    // Default to system-alerts
    return 'system-alerts';
  }

  /**
   * Get channel(s) for a trigger event
   */
  getChannelsForTrigger(trigger) {
    return this.triggerMap[trigger] || [];
  }

  /**
   * Send message to specific channel
   */
  async sendToChannel(channelKey, message, options = {}) {
    if (!this.enabled) {
      console.log('[Slack Router] Disabled - no bot token or webhook configured');
      return { success: false, reason: 'not_configured' };
    }

    // Resolve channel key (handles legacy names)
    const resolvedChannel = this.resolveChannel(channelKey);
    const channel = this.channels[resolvedChannel];

    if (!channel) {
      console.warn(`[Slack Router] Unknown channel: ${channelKey}`);
      return { success: false, error: 'Unknown channel' };
    }

    // Use Bot Token API if available, otherwise fall back to webhooks
    if (this.useApi && channel.channelId) {
      return this.sendViaApi(resolvedChannel, channel, message, options);
    } else {
      return this.sendViaWebhook(resolvedChannel, channel, message, options);
    }
  }

  /**
   * Send message via Slack Bot Token API (chat.postMessage)
   */
  async sendViaApi(resolvedChannel, channel, message, options = {}) {
    const payload = this.buildApiPayload(channel, message, options);

    try {
      const response = await axios.post('https://slack.com/api/chat.postMessage', payload, {
        headers: {
          'Authorization': `Bearer ${this.botToken}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      if (response.data.ok) {
        console.log(`[Slack] ${channel.emoji} #${resolvedChannel}: ${message.substring(0, 50)}...`);
        return {
          success: true,
          channel: resolvedChannel,
          method: 'api',
          ts: response.data.ts
        };
      } else {
        console.error(`[Slack API Error] ${resolvedChannel}: ${response.data.error}`);
        // Fall back to webhook if API fails
        if (this.defaultWebhook) {
          console.log(`[Slack] Falling back to webhook for ${resolvedChannel}`);
          return this.sendViaWebhook(resolvedChannel, channel, message, options);
        }
        return { success: false, error: response.data.error };
      }
    } catch (error) {
      console.error(`[Slack Router Error] ${resolvedChannel}:`, error.message);
      // Fall back to webhook on error
      if (this.defaultWebhook) {
        return this.sendViaWebhook(resolvedChannel, channel, message, options);
      }
      return { success: false, error: error.message };
    }
  }

  /**
   * Send message via webhook (fallback method)
   */
  async sendViaWebhook(resolvedChannel, channel, message, options = {}) {
    const webhookUrl = this.getWebhookForChannel(resolvedChannel);
    const payload = this.buildPayload(channel, message, options);

    try {
      await axios.post(webhookUrl, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 10000
      });

      const isDefaultWebhook = webhookUrl === this.defaultWebhook;
      console.log(`[Slack] ${channel.emoji} ${resolvedChannel}: ${message.substring(0, 50)}...${isDefaultWebhook ? ' (webhook)' : ''}`);

      return {
        success: true,
        channel: resolvedChannel,
        method: 'webhook',
        usedDefault: isDefaultWebhook
      };
    } catch (error) {
      console.error(`[Slack Webhook Error] ${resolvedChannel}:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Build payload for Slack API (chat.postMessage)
   */
  buildApiPayload(channel, message, options = {}) {
    const timestamp = new Date().toLocaleString('en-US', {
      timeZone: 'America/New_York',
      dateStyle: 'short',
      timeStyle: 'short'
    });

    const blocks = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: `${channel.emoji} ${options.title || message.substring(0, 50)}`,
          emoji: true
        }
      }
    ];

    // Add main message section
    if (message) {
      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: message
        }
      });
    }

    // Add data fields if provided
    if (options.data && Object.keys(options.data).length > 0) {
      const fields = Object.entries(options.data)
        .slice(0, 10)
        .map(([key, value]) => ({
          type: 'mrkdwn',
          text: `*${key}:*\n${value || 'N/A'}`
        }));

      blocks.push({
        type: 'section',
        fields
      });
    }

    // Add fields from legacy format
    if (options.fields && options.fields.length > 0) {
      blocks.push({
        type: 'section',
        fields: options.fields.map(f => ({
          type: 'mrkdwn',
          text: `*${f.label}:*\n${f.value || 'N/A'}`
        }))
      });
    }

    // Add action buttons if provided
    if (options.actions && options.actions.length > 0) {
      blocks.push({
        type: 'actions',
        elements: options.actions.map(action => ({
          type: 'button',
          text: { type: 'plain_text', text: action.text, emoji: true },
          url: action.url,
          style: action.style || 'primary'
        }))
      });
    }

    // Add context footer
    blocks.push({
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `Recipe Labs • ${timestamp}`
        }
      ]
    });

    blocks.push({ type: 'divider' });

    return {
      channel: channel.channelId,
      text: message.substring(0, 100), // Fallback text
      attachments: [{
        color: channel.color,
        blocks
      }]
    };
  }

  /**
   * Smart route - automatically determine channel from event type
   */
  async smartRoute(eventType, message, data = {}) {
    const channels = this.getChannelsForTrigger(eventType);

    if (channels.length === 0) {
      // Default to system alerts if no matching channel
      return this.sendToChannel('system-alerts', message, {
        title: `Unrouted Event: ${eventType}`,
        data
      });
    }

    // Send to all matching channels
    const results = await Promise.all(
      channels.map(ch => this.sendToChannel(ch, message, { data }))
    );

    return {
      eventType,
      routedTo: channels,
      results
    };
  }

  /**
   * Build Slack message payload with blocks
   */
  buildPayload(channel, message, options = {}) {
    const timestamp = new Date().toLocaleString('en-US', {
      timeZone: 'America/New_York',
      dateStyle: 'short',
      timeStyle: 'short'
    });

    const blocks = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: `${channel.emoji} ${options.title || message.substring(0, 50)}`,
          emoji: true
        }
      }
    ];

    // Add main message section
    if (message) {
      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: message
        }
      });
    }

    // Add data fields if provided
    if (options.data && Object.keys(options.data).length > 0) {
      const fields = Object.entries(options.data)
        .slice(0, 10) // Max 10 fields
        .map(([key, value]) => ({
          type: 'mrkdwn',
          text: `*${key}:*\n${value || 'N/A'}`
        }));

      blocks.push({
        type: 'section',
        fields
      });
    }

    // Add fields from legacy format
    if (options.fields && options.fields.length > 0) {
      blocks.push({
        type: 'section',
        fields: options.fields.map(f => ({
          type: 'mrkdwn',
          text: `*${f.label}:*\n${f.value || 'N/A'}`
        }))
      });
    }

    // Add action buttons if provided
    if (options.actions && options.actions.length > 0) {
      blocks.push({
        type: 'actions',
        elements: options.actions.map(action => ({
          type: 'button',
          text: { type: 'plain_text', text: action.text, emoji: true },
          url: action.url,
          style: action.style || 'primary'
        }))
      });
    }

    // Add context footer
    blocks.push({
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `📡 Recipe Labs • ${timestamp}`
        }
      ]
    });

    blocks.push({ type: 'divider' });

    return {
      attachments: [{
        color: channel.color,
        blocks
      }]
    };
  }

  /**
   * List all available channels
   */
  listChannels() {
    return Object.entries(this.channels).map(([key, config]) => ({
      key,
      emoji: config.emoji,
      description: config.description,
      triggers: config.triggers,
      hasWebhook: !!process.env[config.webhookEnv]
    }));
  }

  /**
   * Bulk send to multiple channels
   */
  async broadcast(channelKeys, message, options = {}) {
    const results = await Promise.all(
      channelKeys.map(ch => this.sendToChannel(ch, message, options))
    );
    return { channels: channelKeys, results };
  }

  /**
   * Get channel configuration
   */
  getChannel(channelKey) {
    const resolved = this.resolveChannel(channelKey);
    return this.channels[resolved];
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EVENT HANDLERS - Pre-built handlers for common events
// ═══════════════════════════════════════════════════════════════════════════

const EventHandlers = {
  /**
   * New lead created
   */
  async newLead(router, lead) {
    const message = `*New Lead:* ${lead.name || lead.company || 'Unknown'}`;
    const data = {
      'Company': lead.company || 'N/A',
      'Contact': lead.name || 'N/A',
      'Email': lead.email || 'N/A',
      'Source': lead.source || 'Unknown',
      'Category': lead.category || 'General'
    };

    // Check if hot lead (score >= 80)
    if (lead.score && lead.score >= 80) {
      await router.sendToChannel('leads-hot', `🔥 *HOT LEAD (${lead.score}/100):* ${lead.name || lead.company}`, { data });
    }

    return router.sendToChannel('leads-new', message, { data });
  },

  /**
   * Lead qualified
   */
  async leadQualified(router, lead) {
    const message = `*Lead Qualified:* ${lead.company || lead.name}`;
    return router.sendToChannel('leads-qualified', message, {
      data: {
        'Contact': lead.name || 'N/A',
        'Email': lead.email || 'N/A',
        'Score': lead.score?.toString() || 'N/A',
        'Reason': lead.qualificationReason || 'Manual qualification'
      }
    });
  },

  /**
   * Email sent
   */
  async emailSent(router, email) {
    const message = `Email sent to *${email.to || email.recipient}*`;
    return router.sendToChannel('email-sent', message, {
      data: {
        'To': email.to || email.recipient,
        'Subject': email.subject || 'N/A',
        'Campaign': email.campaign || 'Manual'
      }
    });
  },

  /**
   * Email reply received
   */
  async emailReply(router, email) {
    const message = `📬 Reply received from *${email.from || email.sender}*`;
    return router.sendToChannel('email-replies', message, {
      data: {
        'From': email.from || email.sender,
        'Subject': email.subject || 'N/A',
        'Sentiment': email.sentiment || 'N/A'
      }
    });
  },

  /**
   * Deal won
   */
  async dealWon(router, deal) {
    const value = deal.value ? `$${deal.value.toLocaleString()}` : 'N/A';
    const message = `🎉 *DEAL WON!* ${deal.name || deal.client} - ${value}`;
    return router.sendToChannel('deals-won', message, {
      data: {
        'Client': deal.client || deal.name,
        'Value': value,
        'Sales Rep': deal.rep || 'Simeon',
        'Close Date': new Date().toLocaleDateString()
      }
    });
  },

  /**
   * System alert
   */
  async systemAlert(router, alert) {
    const emoji = alert.severity === 'critical' ? '🚨' : '⚠️';
    const message = `${emoji} *${alert.title}*\n${alert.message}`;
    return router.sendToChannel('system-alerts', message, {
      data: {
        'Severity': alert.severity || 'warning',
        'Service': alert.service || 'Unknown',
        'Time': new Date().toISOString()
      }
    });
  },

  /**
   * Client inquiry
   */
  async clientInquiry(router, inquiry) {
    const message = `💼 *New Inquiry* from ${inquiry.name || 'Unknown'}`;
    return router.sendToChannel('client-inquiries', message, {
      data: {
        'Name': inquiry.name || 'N/A',
        'Email': inquiry.email || 'N/A',
        'Company': inquiry.company || 'N/A',
        'Message': inquiry.message?.substring(0, 100) + (inquiry.message?.length > 100 ? '...' : '')
      }
    });
  },

  /**
   * Workflow completed
   */
  async workflowComplete(router, workflow) {
    const message = `✅ Workflow *${workflow.name}* completed`;
    return router.sendToChannel('automation-logs', message, {
      data: {
        'Workflow': workflow.name,
        'Duration': workflow.duration || 'N/A',
        'Items Processed': workflow.itemsProcessed?.toString() || 'N/A'
      }
    });
  },

  /**
   * Workflow error
   */
  async workflowError(router, workflow) {
    const message = `❌ Workflow *${workflow.name}* failed`;
    return router.sendToChannel('automation-logs', message, {
      data: {
        'Workflow': workflow.name,
        'Error': workflow.error || 'Unknown error',
        'Node': workflow.failedNode || 'N/A'
      }
    });
  },

  /**
   * Booking inquiry (Day Hill Dome)
   */
  async bookingInquiry(router, inquiry) {
    const message = `🎤 *Talent Inquiry* from ${inquiry.name || inquiry.artist || 'Unknown'}`;
    return router.sendToChannel('talent-inquiries', message, {
      data: {
        'Artist/Contact': inquiry.name || inquiry.artist || 'N/A',
        'Email': inquiry.email || 'N/A',
        'Event Type': inquiry.eventType || 'N/A',
        'Preferred Date': inquiry.date || 'N/A'
      }
    });
  }
};

// Create singleton instance
const router = new SlackRouter();

// Export for use in other modules
module.exports = {
  CHANNELS,
  LEGACY_CHANNEL_MAP,
  SlackRouter,
  EventHandlers,
  router
};
