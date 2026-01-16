// Recipe Labs Slack Notification Service
// Uses the Slack Router for intelligent multi-channel routing

const { router, EventHandlers, CHANNELS, LEGACY_CHANNEL_MAP } = require('./slack-router');

/**
 * SlackService - High-level API for sending Slack notifications
 * Wraps the router with convenient methods for each notification type
 */
class SlackService {
  constructor() {
    this.router = router;
    this.enabled = router.enabled;
  }

  /**
   * Send a message to any channel (legacy interface)
   */
  async send(channel, title, message, fields = [], options = {}) {
    const fullMessage = title ? `*${title}*\n${message}` : message;
    return this.router.sendToChannel(channel, fullMessage, {
      fields,
      ...options
    });
  }

  /**
   * Smart route based on event type
   */
  async smartRoute(eventType, message, data = {}) {
    return this.router.smartRoute(eventType, message, data);
  }

  /**
   * Send to specific channel by key
   */
  async sendToChannel(channelKey, message, options = {}) {
    return this.router.sendToChannel(channelKey, message, options);
  }

  /**
   * Broadcast to multiple channels
   */
  async broadcast(channels, message, options = {}) {
    return this.router.broadcast(channels, message, options);
  }

  // ═══════════════════════════════════════════════════════════════
  // LEADS (→ leads-new, leads-hot, leads-qualified, leads-lost)
  // ═══════════════════════════════════════════════════════════════

  async notifyNewLead(lead) {
    return EventHandlers.newLead(this.router, lead);
  }

  async notifyQualifiedLead(lead) {
    return EventHandlers.leadQualified(this.router, lead);
  }

  async notifyHighScoreLead(lead) {
    const message = `🔥 *High-Score Lead (${lead.score}/100):* ${lead.company || lead.name}`;
    return this.router.sendToChannel('leads-hot', message, {
      data: {
        'Contact': lead.name || 'N/A',
        'Email': lead.email || 'N/A',
        'Category': lead.category || 'N/A',
        'Phone': lead.phone || 'N/A'
      }
    });
  }

  async notifyLeadConverted(lead) {
    return EventHandlers.dealWon(this.router, {
      name: lead.company || lead.name,
      client: lead.company || lead.name,
      value: lead.dealValue ? parseInt(lead.dealValue.replace(/[^0-9]/g, '')) : null,
      rep: lead.source || 'N/A'
    });
  }

  async notifyLeadGenBatch(data) {
    const message = `Lead Generation Batch Complete`;
    return this.router.sendToChannel('leads-new', message, {
      data: {
        'New Leads': data.newLeads?.toString() || '0',
        'Qualified': data.qualified?.toString() || '0',
        'Category': data.category || 'N/A',
        'Location': data.location || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // EMAIL (→ email-sent, email-replies, email-bounces, outreach-campaigns)
  // ═══════════════════════════════════════════════════════════════

  async notifyEmailSent(data) {
    return EventHandlers.emailSent(this.router, {
      to: data.recipientCount ? `${data.recipientCount} recipients` : 'recipient',
      subject: data.subject,
      campaign: data.campaignName
    });
  }

  async notifyEmailOpen(data) {
    const message = `👁️ Email Opened by *${data.contactName || data.email}*`;
    return this.router.sendToChannel('email-replies', message, {
      data: {
        'Contact': data.contactName || data.email,
        'Campaign': data.campaignName || 'N/A',
        'Company': data.company || 'N/A',
        'Open Count': data.openCount?.toString() || '1'
      }
    });
  }

  async notifyEmailClick(data) {
    const message = `🔗 Link Clicked by *${data.contactName || data.email}*`;
    return this.router.sendToChannel('email-replies', message, {
      data: {
        'Contact': data.contactName || data.email,
        'Campaign': data.campaignName || 'N/A',
        'Link': data.linkUrl || 'N/A',
        'Company': data.company || 'N/A'
      }
    });
  }

  async notifyEmailBounce(data) {
    const message = `⚠️ Email Bounced: *${data.email}*`;
    return this.router.sendToChannel('email-bounces', message, {
      data: {
        'Email': data.email,
        'Campaign': data.campaignName || 'N/A',
        'Reason': data.bounceReason || 'Unknown',
        'Type': data.bounceType || 'N/A'
      }
    });
  }

  async notifyEmailMilestone(data) {
    const message = `🎉 Campaign *${data.campaignName}* reached ${data.milestone}`;
    return this.router.sendToChannel('outreach-campaigns', message, {
      data: {
        'Open Rate': data.openRate || 'N/A',
        'Click Rate': data.clickRate || 'N/A',
        'Total Sent': data.totalSent?.toString() || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // SIGNUPS & AUTH (→ leads-new, client-onboarding)
  // ═══════════════════════════════════════════════════════════════

  async notifySignup(user) {
    const message = `👤 *New Signup:* ${user.name || user.email || 'Unknown'}`;
    return this.router.sendToChannel('leads-new', message, {
      data: {
        'Name': user.name || 'N/A',
        'Email': user.email || 'N/A',
        'Role': user.role || 'N/A',
        'Department': user.department || 'N/A'
      }
    });
  }

  async notifyOnboardingComplete(user) {
    const message = `🚀 *Onboarding Complete:* ${user.name}`;
    return this.router.sendToChannel('client-onboarding', message, {
      data: {
        'Name': user.name,
        'Specialization': user.specialization || 'N/A',
        'Primary Focus': user.primaryFocus || 'N/A',
        'Work Style': user.workStyle || 'N/A'
      }
    });
  }

  async notifyLogin(user) {
    // Login notifications are usually too noisy - route to daily-briefing aggregate
    const message = `User Login: *${user.name || user.email}*`;
    return this.router.sendToChannel('daily-briefing', message, {
      data: {
        'User': user.name || user.email,
        'Time': new Date().toLocaleTimeString()
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // DESIGN & VIDEO (→ projects-active)
  // ═══════════════════════════════════════════════════════════════

  async notifyDesignStarted(data) {
    const message = `🎨 Design Started: *${data.type || 'design'}*`;
    return this.router.sendToChannel('projects-active', message, {
      data: {
        'User': data.user || 'Unknown',
        'Type': data.type || 'N/A',
        'Prompt': (data.prompt || '').substring(0, 100)
      }
    });
  }

  async notifyDesignComplete(data) {
    const message = `✅ Design Complete: *${data.type || 'Design'}*`;
    return this.router.sendToChannel('projects-active', message, {
      data: {
        'User': data.user || 'Unknown',
        'Duration': data.duration || 'N/A',
        'Asset ID': data.assetId || 'N/A'
      },
      actions: data.previewUrl ? [{ text: 'View Design', url: data.previewUrl }] : undefined
    });
  }

  async notifyDesignFailed(data) {
    const message = `❌ Design Failed: *${data.type || 'design'}*`;
    return this.router.sendToChannel('system-alerts', message, {
      data: {
        'User': data.user || 'Unknown',
        'Error': data.error || 'Unknown error'
      }
    });
  }

  async notifyVideoStarted(data) {
    const message = `🎬 Video Started: *${data.title || 'video'}*`;
    return this.router.sendToChannel('projects-active', message, {
      data: {
        'User': data.user || 'Unknown',
        'Duration': data.targetDuration || 'N/A',
        'Style': data.style || 'N/A'
      }
    });
  }

  async notifyVideoComplete(data) {
    const message = `✅ Video Complete: *${data.title || 'Video'}*`;
    return this.router.sendToChannel('projects-active', message, {
      data: {
        'User': data.user || 'Unknown',
        'Duration': data.duration || 'N/A',
        'Render Time': data.renderTime || 'N/A'
      },
      actions: data.previewUrl ? [{ text: 'Watch Video', url: data.previewUrl }] : undefined
    });
  }

  async notifyVideoFailed(data) {
    const message = `❌ Video Failed: *${data.title || 'video'}*`;
    return this.router.sendToChannel('system-alerts', message, {
      data: {
        'User': data.user || 'Unknown',
        'Error': data.error || 'Unknown error'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // AI AGENT (→ ai-insights)
  // ═══════════════════════════════════════════════════════════════

  async notifyAgentChat(data) {
    const truncatedQuery = (data.query || '').substring(0, 100);
    const truncatedResponse = (data.response || '').substring(0, 150);

    const message = `🤖 Agent Chat with *${data.user || 'User'}*`;
    return this.router.sendToChannel('ai-insights', message, {
      data: {
        'Query': truncatedQuery + (data.query?.length > 100 ? '...' : ''),
        'Response': truncatedResponse + (data.response?.length > 150 ? '...' : ''),
        'Response Time': data.responseTime ? `${data.responseTime}ms` : 'N/A'
      }
    });
  }

  async notifyAgentError(data) {
    const message = `⚠️ Agent Error for *${data.user || 'user'}*`;
    return this.router.sendToChannel('system-alerts', message, {
      data: {
        'Query': (data.query || '').substring(0, 100),
        'Error': data.error || 'Unknown'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // AI EXECUTIVE (→ ai-insights, daily-briefing)
  // ═══════════════════════════════════════════════════════════════

  async notifyAIExecutiveInsight(data) {
    const message = `🧠 *AI Insight:* ${data.title || 'Strategic Insight'}\n${data.insight || ''}`;
    return this.router.sendToChannel('ai-insights', message, {
      data: {
        'Category': data.category || 'General',
        'Confidence': data.confidence || 'N/A',
        'Impact': data.impact || 'N/A'
      }
    });
  }

  async notifyAIExecutiveAction(data) {
    const message = `🧠 *AI Recommends:* ${data.action || 'Action'}`;
    return this.router.sendToChannel('ai-insights', message, {
      data: {
        'Reason': data.reason || 'N/A',
        'Priority': data.priority || 'Normal',
        'Affected': data.affected || 'N/A'
      }
    });
  }

  async notifyAIExecutiveReport(data) {
    const message = `📊 *Executive Report:* ${data.title || 'Report'} is ready`;
    return this.router.sendToChannel('daily-briefing', message, {
      data: {
        'Type': data.type || 'Analysis',
        'Period': data.period || 'N/A',
        'Key Metrics': data.keyMetrics || 'N/A'
      },
      actions: data.reportUrl ? [{ text: 'View Report', url: data.reportUrl }] : undefined
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // WORKFLOWS (→ automation-logs)
  // ═══════════════════════════════════════════════════════════════

  async notifyWorkflowStarted(data) {
    const message = `⚡ Workflow Started: *${data.workflowName}*`;
    return this.router.sendToChannel('automation-logs', message, {
      data: {
        'Workflow ID': data.workflowId || 'N/A',
        'Trigger': data.trigger || 'Manual',
        'Execution ID': data.executionId || 'N/A'
      }
    });
  }

  async notifyWorkflowComplete(data) {
    return EventHandlers.workflowComplete(this.router, {
      name: data.workflowName,
      duration: data.duration,
      itemsProcessed: data.itemsProcessed
    });
  }

  async notifyWorkflowFailed(data) {
    return EventHandlers.workflowError(this.router, {
      name: data.workflowName,
      error: data.error,
      failedNode: data.failedNode
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // DATA SYNC (→ automation-logs)
  // ═══════════════════════════════════════════════════════════════

  async notifyDataSync(data) {
    const message = `🔄 Data Sync Complete: *${data.source}*`;
    return this.router.sendToChannel('automation-logs', message, {
      data: {
        'Records': data.recordCount?.toString() || 'N/A',
        'Created': data.created?.toString() || '0',
        'Updated': data.updated?.toString() || '0',
        'Duration': data.duration || 'N/A'
      }
    });
  }

  async notifyDataSyncFailed(data) {
    const message = `❌ Sync Failed: *${data.source}*`;
    return this.router.sendToChannel('system-alerts', message, {
      data: {
        'Source': data.source,
        'Error': data.error || 'Unknown',
        'Last Success': data.lastSuccess || 'N/A'
      }
    });
  }

  async notifyHubSpotSync(data) {
    const message = `🔄 HubSpot Sync Complete`;
    return this.router.sendToChannel('automation-logs', message, {
      data: {
        'Contacts': data.contacts?.toString() || '0',
        'Companies': data.companies?.toString() || '0',
        'Deals': data.deals?.toString() || '0'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // CAMPAIGNS (→ outreach-campaigns)
  // ═══════════════════════════════════════════════════════════════

  async notifyCampaignCreated(data) {
    const message = `📢 Campaign Created: *${data.name}*`;
    return this.router.sendToChannel('outreach-campaigns', message, {
      data: {
        'Created By': data.createdBy || 'Unknown',
        'Type': data.type || 'N/A',
        'Target': data.target || 'N/A',
        'Budget': data.budget || 'N/A'
      }
    });
  }

  async notifyCampaignLaunched(data) {
    const message = `🚀 Campaign Launched: *${data.name}*`;
    return this.router.sendToChannel('outreach-campaigns', message, {
      data: {
        'Audience': data.audienceSize?.toString() || 'N/A',
        'Channels': data.channels || 'N/A',
        'Duration': data.duration || 'N/A'
      }
    });
  }

  async notifyCampaignMilestone(data) {
    const message = `🎯 Campaign *${data.name}* reached ${data.milestone}`;
    return this.router.sendToChannel('outreach-campaigns', message, {
      data: {
        'Performance': data.performance || 'N/A',
        'Conversions': data.conversions?.toString() || 'N/A',
        'ROI': data.roi || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // TEAM (→ client-onboarding)
  // ═══════════════════════════════════════════════════════════════

  async notifyTeamMemberJoined(data) {
    const message = `👥 Team Member Joined: *${data.name}*`;
    return this.router.sendToChannel('client-onboarding', message, {
      data: {
        'Name': data.name,
        'Email': data.email || 'N/A',
        'Role': data.role || 'N/A',
        'Department': data.department || 'N/A'
      }
    });
  }

  async notifyTeamInviteSent(data) {
    const message = `📧 Invite Sent: *${data.invitedBy}* invited ${data.email}`;
    return this.router.sendToChannel('client-onboarding', message, {
      data: {
        'Invited': data.email,
        'Role': data.role || 'Member',
        'Team': data.team || 'N/A'
      }
    });
  }

  async notifyRoleChanged(data) {
    const message = `🔄 Role Changed: *${data.name}*`;
    return this.router.sendToChannel('client-onboarding', message, {
      data: {
        'Old Role': data.oldRole || 'N/A',
        'New Role': data.newRole || 'N/A',
        'Changed By': data.changedBy || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // SYSTEM (→ system-alerts)
  // ═══════════════════════════════════════════════════════════════

  async notifySystemError(data) {
    return EventHandlers.systemAlert(this.router, {
      title: data.service ? `${data.service} Error` : 'System Error',
      message: data.error || 'Unknown error',
      severity: data.severity || 'warning',
      service: data.service
    });
  }

  async notifyServiceDown(data) {
    const message = `🔴 Service Down: *${data.service}*`;
    return this.router.sendToChannel('system-alerts', message, {
      data: {
        'Service': data.service,
        'Last Check': data.lastCheck || 'N/A',
        'Downtime': data.downtime || 'N/A'
      }
    });
  }

  async notifyServiceRecovered(data) {
    const message = `🟢 Service Recovered: *${data.service}*`;
    return this.router.sendToChannel('system-alerts', message, {
      data: {
        'Service': data.service,
        'Downtime': data.downtime || 'N/A',
        'Resolution': data.resolution || 'Auto-recovered'
      }
    });
  }

  async notifyDeployment(data) {
    const message = `🚀 Deployment: *${data.app || 'App'}* to ${data.environment || 'production'}`;
    return this.router.sendToChannel('system-alerts', message, {
      data: {
        'App': data.app || 'N/A',
        'Version': data.version || 'N/A',
        'Deployed By': data.deployedBy || 'CI/CD',
        'Changes': data.changes || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // DEALS (→ deals-pipeline, deals-won, deals-at-risk, invoices)
  // ═══════════════════════════════════════════════════════════════

  async notifyDealStageChange(data) {
    const message = `📈 Deal Stage Changed: *${data.name || data.client}*`;
    return this.router.sendToChannel('deals-pipeline', message, {
      data: {
        'Client': data.client || data.name,
        'From': data.fromStage || 'N/A',
        'To': data.toStage || 'N/A',
        'Value': data.value ? `$${data.value.toLocaleString()}` : 'N/A'
      }
    });
  }

  async notifyDealWon(data) {
    return EventHandlers.dealWon(this.router, data);
  }

  async notifyDealAtRisk(data) {
    const message = `🚨 Deal At Risk: *${data.name || data.client}*`;
    return this.router.sendToChannel('deals-at-risk', message, {
      data: {
        'Client': data.client || data.name,
        'Value': data.value ? `$${data.value.toLocaleString()}` : 'N/A',
        'Days Stalled': data.daysSinceActivity?.toString() || 'N/A',
        'Risk Reason': data.riskReason || 'No recent activity'
      }
    });
  }

  async notifyInvoice(data) {
    const emoji = data.status === 'paid' ? '✅' : data.status === 'overdue' ? '⚠️' : '📄';
    const message = `${emoji} Invoice ${data.status}: *${data.client}*`;
    return this.router.sendToChannel('invoices', message, {
      data: {
        'Client': data.client,
        'Amount': data.amount ? `$${data.amount.toLocaleString()}` : 'N/A',
        'Status': data.status || 'sent',
        'Due Date': data.dueDate || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // TALENT & EVENTS - Day Hill Dome (→ talent-*, events-*)
  // ═══════════════════════════════════════════════════════════════

  async notifyTalentInquiry(data) {
    return EventHandlers.bookingInquiry(this.router, data);
  }

  async notifyTalentConfirmed(data) {
    const message = `🎪 Talent Confirmed: *${data.artist || data.name}*`;
    return this.router.sendToChannel('talent-confirmed', message, {
      data: {
        'Artist': data.artist || data.name,
        'Event Date': data.eventDate || 'N/A',
        'Event Type': data.eventType || 'N/A',
        'Contract Value': data.value ? `$${data.value.toLocaleString()}` : 'N/A'
      }
    });
  }

  async notifyEventReminder(data) {
    const emoji = data.timeUntil === '1h' ? '🔔' : '📅';
    const message = `${emoji} Event Reminder: *${data.name}* in ${data.timeUntil}`;
    return this.router.sendToChannel('events-upcoming', message, {
      data: {
        'Event': data.name,
        'Date/Time': data.dateTime || 'N/A',
        'Venue': data.venue || 'Day Hill Dome',
        'Tickets Sold': data.ticketsSold?.toString() || 'N/A'
      }
    });
  }

  async notifyEventRevenue(data) {
    const message = `🎟️ Event Revenue: *${data.name}*`;
    return this.router.sendToChannel('events-revenue', message, {
      data: {
        'Event': data.name,
        'Tickets Sold': data.ticketsSold?.toString() || 'N/A',
        'Revenue': data.revenue ? `$${data.revenue.toLocaleString()}` : 'N/A',
        'Milestone': data.milestone || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // METRICS & REPORTING (→ metrics-daily, metrics-weekly, conversion-alerts)
  // ═══════════════════════════════════════════════════════════════

  async notifyDailyMetrics(data) {
    const message = `📊 Daily Metrics Report`;
    return this.router.sendToChannel('metrics-daily', message, {
      data: {
        'New Leads': data.newLeads?.toString() || 'N/A',
        'Qualified': data.qualified?.toString() || 'N/A',
        'Emails Sent': data.emailsSent?.toString() || 'N/A',
        'Revenue': data.revenue ? `$${data.revenue.toLocaleString()}` : 'N/A'
      }
    });
  }

  async notifyWeeklyMetrics(data) {
    const message = `📈 Weekly Metrics Report`;
    return this.router.sendToChannel('metrics-weekly', message, {
      data: {
        'Total Leads': data.totalLeads?.toString() || 'N/A',
        'Conversion Rate': data.conversionRate || 'N/A',
        'Total Revenue': data.totalRevenue ? `$${data.totalRevenue.toLocaleString()}` : 'N/A',
        'Top Category': data.topCategory || 'N/A'
      }
    });
  }

  async notifyConversionAlert(data) {
    const emoji = data.direction === 'up' ? '📈' : '📉';
    const message = `${emoji} Conversion Rate ${data.direction === 'up' ? 'Increased' : 'Decreased'}`;
    return this.router.sendToChannel('conversion-alerts', message, {
      data: {
        'Previous': data.previousRate || 'N/A',
        'Current': data.currentRate || 'N/A',
        'Change': data.change || 'N/A',
        'Period': data.period || 'N/A'
      }
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // CLIENT INQUIRIES (→ client-inquiries, client-feedback)
  // ═══════════════════════════════════════════════════════════════

  async notifyClientInquiry(data) {
    return EventHandlers.clientInquiry(this.router, data);
  }

  async notifyClientFeedback(data) {
    const emoji = data.rating >= 4 ? '⭐' : data.rating >= 3 ? '👍' : '👎';
    const message = `${emoji} Client Feedback: *${data.client}*`;
    return this.router.sendToChannel('client-feedback', message, {
      data: {
        'Client': data.client,
        'Rating': data.rating ? `${data.rating}/5` : 'N/A',
        'NPS': data.nps?.toString() || 'N/A',
        'Feedback': (data.feedback || '').substring(0, 150)
      }
    });
  }
}

// Export singleton instance
const slackService = new SlackService();
module.exports = slackService;
