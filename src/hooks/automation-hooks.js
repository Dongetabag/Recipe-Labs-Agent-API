/**
 * Recipe Labs - Automation Hooks
 *
 * Triggers n8n workflows and Slack notifications automatically
 * when business events occur in the system.
 */

const N8N_BASE = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook';

// ═══════════════════════════════════════════════════════════════════════════
// WEBHOOK ENDPOINTS (n8n)
// ═══════════════════════════════════════════════════════════════════════════

const WEBHOOKS = {
  leadCreated: `${N8N_BASE}/lead-created`,
  dealWon: `${N8N_BASE}/deal-won`,
  systemAlert: `${N8N_BASE}/system-alert`,
  clientInquiry: `${N8N_BASE}/client-inquiry`,
  emailSent: `${N8N_BASE}/email-sent`,
  emailReply: `${N8N_BASE}/email-reply`,
  workflowComplete: `${N8N_BASE}/workflow-complete`,
};

// ═══════════════════════════════════════════════════════════════════════════
// HOOK TRIGGERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Trigger when a new lead is created
 */
async function onLeadCreated(lead) {
  try {
    const response = await fetch(WEBHOOKS.leadCreated, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: lead.id,
        name: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
        category: lead.category,
        score: lead.score || 0,
        createdAt: new Date().toISOString()
      })
    });
    console.log(`[Hook] Lead created notification sent: ${lead.name}`);
    return response.ok;
  } catch (error) {
    console.error('[Hook] Lead created error:', error.message);
    return false;
  }
}

/**
 * Trigger when a lead is updated (check for qualification/scoring changes)
 */
async function onLeadUpdated(lead, previousLead) {
  // Check if lead just became hot (score crossed 80)
  if (lead.score >= 80 && (previousLead?.score || 0) < 80) {
    return onLeadCreated({ ...lead, _wasPromoted: true });
  }

  // Check if status changed to qualified
  if (lead.status === 'qualified' && previousLead?.status !== 'qualified') {
    return triggerWebhook(`${N8N_BASE}/lead-qualified`, lead);
  }

  return true;
}

/**
 * Trigger when a deal is won
 */
async function onDealWon(deal) {
  try {
    const response = await fetch(WEBHOOKS.dealWon, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: deal.name,
        client: deal.client,
        value: deal.value,
        rep: deal.rep || 'Simeon',
        closedAt: new Date().toISOString()
      })
    });
    console.log(`[Hook] Deal won celebration sent: ${deal.name} - ${deal.value}`);
    return response.ok;
  } catch (error) {
    console.error('[Hook] Deal won error:', error.message);
    return false;
  }
}

/**
 * Trigger system alert
 */
async function onSystemAlert(alert) {
  try {
    const response = await fetch(WEBHOOKS.systemAlert, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: alert.title,
        message: alert.message,
        severity: alert.severity || 'warning',
        service: alert.service || 'unknown',
        timestamp: new Date().toISOString()
      })
    });
    console.log(`[Hook] System alert sent: ${alert.title}`);
    return response.ok;
  } catch (error) {
    console.error('[Hook] System alert error:', error.message);
    return false;
  }
}

/**
 * Trigger when client inquiry comes in
 */
async function onClientInquiry(inquiry) {
  try {
    const response = await fetch(WEBHOOKS.clientInquiry, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: inquiry.name,
        email: inquiry.email,
        company: inquiry.company,
        message: inquiry.message,
        source: inquiry.source || 'website',
        timestamp: new Date().toISOString()
      })
    });
    console.log(`[Hook] Client inquiry sent: ${inquiry.name}`);
    return response.ok;
  } catch (error) {
    console.error('[Hook] Client inquiry error:', error.message);
    return false;
  }
}

/**
 * Trigger when email is sent
 */
async function onEmailSent(email) {
  return triggerWebhook(WEBHOOKS.emailSent, {
    to: email.to,
    subject: email.subject,
    campaign: email.campaign,
    leadId: email.leadId,
    timestamp: new Date().toISOString()
  });
}

/**
 * Trigger when email reply is detected
 */
async function onEmailReply(reply) {
  return triggerWebhook(WEBHOOKS.emailReply, {
    from: reply.from,
    subject: reply.subject,
    sentiment: reply.sentiment || 'neutral',
    leadId: reply.leadId,
    timestamp: new Date().toISOString()
  });
}

/**
 * Generic webhook trigger
 */
async function triggerWebhook(url, data) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return response.ok;
  } catch (error) {
    console.error(`[Hook] Webhook error (${url}):`, error.message);
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPRESS MIDDLEWARE - Auto-trigger hooks on API routes
// ═══════════════════════════════════════════════════════════════════════════

function automationMiddleware(req, res, next) {
  // Store original json method
  const originalJson = res.json.bind(res);

  // Override json to intercept responses
  res.json = function(data) {
    // Check if this is a successful create/update operation
    if (res.statusCode >= 200 && res.statusCode < 300) {
      const path = req.path.toLowerCase();

      // Lead created
      if (req.method === 'POST' && path.includes('/lead')) {
        onLeadCreated(data).catch(console.error);
      }

      // Deal won (check for status change)
      if (path.includes('/deal') && data.status === 'won') {
        onDealWon(data).catch(console.error);
      }

      // Contact form / inquiry
      if (path.includes('/contact') || path.includes('/inquiry')) {
        onClientInquiry(data).catch(console.error);
      }
    }

    return originalJson(data);
  };

  next();
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

module.exports = {
  // Individual triggers
  onLeadCreated,
  onLeadUpdated,
  onDealWon,
  onSystemAlert,
  onClientInquiry,
  onEmailSent,
  onEmailReply,
  triggerWebhook,

  // Middleware
  automationMiddleware,

  // Config
  WEBHOOKS
};
