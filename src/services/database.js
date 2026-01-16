// Database Context Service for Recipe Labs Agent
// Fetches and indexes data from Supabase, Baserow, SQLite LeadGen, and HubSpot

const axios = require('axios');
const sqlite3 = require('better-sqlite3');
const path = require('path');

class DatabaseContextService {
  constructor() {
    this.supabaseUrl = process.env.SUPABASE_URL;
    this.supabaseKey = process.env.SUPABASE_ANON_KEY;
    this.baserowUrl = process.env.BASEROW_API_URL || 'https://api.baserow.io/api';
    this.baserowKey = process.env.BASEROW_API_KEY;
    this.baserowTableId = process.env.BASEROW_TABLE_ID || '789729';
    this.hubspotKey = process.env.HUBSPOT_API_KEY;
    this.leadgenDbPath = process.env.LEADGEN_DB_PATH || '/opt/recipe-labs-leadgen/data/leads.db';

    // Cache for database context
    this.cache = {
      baserow: { data: null, timestamp: 0 },
      supabase: { data: null, timestamp: 0 },
      leadgen: { data: null, timestamp: 0 },
      hubspot: { data: null, timestamp: 0 }
    };
    this.cacheTTL = 60000; // 1 minute cache
  }

  // Check if cache is valid
  isCacheValid(source) {
    const cached = this.cache[source];
    return cached.data && (Date.now() - cached.timestamp < this.cacheTTL);
  }

  // Fetch data from Baserow
  async fetchBaserowData() {
    if (this.isCacheValid('baserow')) {
      return this.cache.baserow.data;
    }

    if (!this.baserowKey) {
      console.log('[Database] Baserow API key not configured');
      return [];
    }

    try {
      const response = await axios.get(
        `${this.baserowUrl}/database/rows/table/${this.baserowTableId}/?size=50`,
        {
          headers: {
            'Authorization': `Token ${this.baserowKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const records = response.data.results || [];
      this.cache.baserow = { data: records, timestamp: Date.now() };
      console.log(`[Database] Fetched ${records.length} records from Baserow`);
      return records;
    } catch (error) {
      console.error('[Database] Baserow fetch error:', error.message);
      return this.cache.baserow.data || [];
    }
  }

  // Fetch data from Supabase
  async fetchSupabaseData(table = 'users') {
    if (this.isCacheValid('supabase')) {
      return this.cache.supabase.data;
    }

    if (!this.supabaseUrl || !this.supabaseKey) {
      console.log('[Database] Supabase credentials not configured');
      return [];
    }

    try {
      const response = await axios.get(
        `${this.supabaseUrl}/rest/v1/${table}?select=*&limit=50`,
        {
          headers: {
            'apikey': this.supabaseKey,
            'Authorization': `Bearer ${this.supabaseKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const records = response.data || [];
      this.cache.supabase = { data: records, timestamp: Date.now() };
      console.log(`[Database] Fetched ${records.length} records from Supabase`);
      return records;
    } catch (error) {
      console.error('[Database] Supabase fetch error:', error.message);
      return this.cache.supabase.data || [];
    }
  }

  // Fetch data from SQLite LeadGen database
  fetchLeadgenData() {
    if (this.isCacheValid('leadgen')) {
      return this.cache.leadgen.data;
    }

    try {
      const db = sqlite3(this.leadgenDbPath, { readonly: true });

      // Get lead stats
      const stats = db.prepare('SELECT COUNT(*) as total FROM leads').get();
      const byStatus = db.prepare('SELECT status, COUNT(*) as count FROM leads GROUP BY status').all();
      const topCities = db.prepare('SELECT city, COUNT(*) as count FROM leads WHERE city IS NOT NULL GROUP BY city ORDER BY count DESC LIMIT 5').all();
      const topCategories = db.prepare('SELECT category, COUNT(*) as count FROM leads WHERE category IS NOT NULL GROUP BY category ORDER BY count DESC LIMIT 5').all();

      // Get recent high-score leads
      const topLeads = db.prepare(`
        SELECT id, name, category, city, state, phone, website, email,
               rating, review_count, ai_lead_score, status, ai_insights
        FROM leads
        WHERE ai_lead_score IS NOT NULL
        ORDER BY ai_lead_score DESC
        LIMIT 20
      `).all();

      // Get recent leads
      const recentLeads = db.prepare(`
        SELECT id, name, category, city, state, status, ai_lead_score, created_at
        FROM leads
        ORDER BY created_at DESC
        LIMIT 10
      `).all();

      db.close();

      const data = {
        stats: {
          total: stats.total,
          byStatus: byStatus.reduce((acc, row) => ({ ...acc, [row.status]: row.count }), {}),
          topCities: topCities.reduce((acc, row) => ({ ...acc, [row.city]: row.count }), {}),
          topCategories: topCategories.reduce((acc, row) => ({ ...acc, [row.category]: row.count }), {})
        },
        topLeads,
        recentLeads
      };

      this.cache.leadgen = { data, timestamp: Date.now() };
      console.log(`[Database] Fetched ${stats.total} leads from LeadGen SQLite`);
      return data;
    } catch (error) {
      console.error('[Database] LeadGen fetch error:', error.message);
      return this.cache.leadgen.data || { stats: {}, topLeads: [], recentLeads: [] };
    }
  }

  // Fetch data from HubSpot
  async fetchHubspotData() {
    if (this.isCacheValid('hubspot')) {
      return this.cache.hubspot.data;
    }

    if (!this.hubspotKey) {
      console.log('[Database] HubSpot API key not configured');
      return { contacts: [], companies: [], deals: [] };
    }

    try {
      // Fetch contacts
      const contactsResponse = await axios.get(
        'https://api.hubapi.com/crm/v3/objects/contacts?limit=20&properties=email,firstname,lastname,phone,company',
        {
          headers: {
            'Authorization': `Bearer ${this.hubspotKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      // Fetch companies
      const companiesResponse = await axios.get(
        'https://api.hubapi.com/crm/v3/objects/companies?limit=20&properties=name,domain,industry,numberofemployees',
        {
          headers: {
            'Authorization': `Bearer ${this.hubspotKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      // Fetch deals
      const dealsResponse = await axios.get(
        'https://api.hubapi.com/crm/v3/objects/deals?limit=20&properties=dealname,amount,dealstage,closedate',
        {
          headers: {
            'Authorization': `Bearer ${this.hubspotKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      const data = {
        contacts: contactsResponse.data.results || [],
        companies: companiesResponse.data.results || [],
        deals: dealsResponse.data.results || []
      };

      this.cache.hubspot = { data, timestamp: Date.now() };
      console.log(`[Database] Fetched ${data.contacts.length} contacts, ${data.companies.length} companies, ${data.deals.length} deals from HubSpot`);
      return data;
    } catch (error) {
      console.error('[Database] HubSpot fetch error:', error.message);
      return this.cache.hubspot.data || { contacts: [], companies: [], deals: [] };
    }
  }

  // Format Baserow records for AI context
  formatBaserowContext(records) {
    if (!records || records.length === 0) return '';

    const fieldMapping = {
      'field_6735126': 'record_id',
      'field_6735127': 'email',
      'field_6735128': 'subject',
      'field_6735149': 'company',
      'field_6735150': 'sender_email',
      'field_6735151': 'sender_name',
      'field_6735152': 'website',
      'field_6735153': 'created_at',
      'field_6735154': 'status',
      'field_6735155': 'priority',
      'field_6735156': 'updated_at',
      'field_6735157': 'last_contact',
      'field_6735158': 'is_active',
      'field_6735159': 'is_processed'
    };

    const formattedRecords = records.map(record => {
      const formatted = { id: record.id };
      for (const [field, value] of Object.entries(record)) {
        if (field.startsWith('field_') && fieldMapping[field]) {
          formatted[fieldMapping[field]] = value;
        } else if (!field.startsWith('field_') && field !== 'order') {
          formatted[field] = value;
        }
      }
      return formatted;
    });

    return `
BASEROW DATABASE (Email Campaigns - ${records.length} records):
${JSON.stringify(formattedRecords.slice(0, 10), null, 2)}
${records.length > 10 ? `\n... and ${records.length - 10} more records` : ''}
`;
  }

  // Format LeadGen data for AI context
  formatLeadgenContext(data) {
    if (!data || !data.stats) return '';

    return `
LEADGEN DATABASE (Local Leads - ${data.stats.total || 0} total leads):
Status Breakdown: ${JSON.stringify(data.stats.byStatus || {})}
Top Cities: ${JSON.stringify(data.stats.topCities || {})}
Top Categories: ${JSON.stringify(data.stats.topCategories || {})}

Top 10 High-Score Leads:
${JSON.stringify(data.topLeads?.slice(0, 10) || [], null, 2)}

Recent Leads:
${JSON.stringify(data.recentLeads?.slice(0, 5) || [], null, 2)}
`;
  }

  // Format HubSpot data for AI context
  formatHubspotContext(data) {
    if (!data) return '';

    const contacts = data.contacts?.map(c => ({
      id: c.id,
      email: c.properties?.email,
      name: `${c.properties?.firstname || ''} ${c.properties?.lastname || ''}`.trim(),
      company: c.properties?.company,
      phone: c.properties?.phone
    })) || [];

    const companies = data.companies?.map(c => ({
      id: c.id,
      name: c.properties?.name,
      domain: c.properties?.domain,
      industry: c.properties?.industry,
      employees: c.properties?.numberofemployees
    })) || [];

    const deals = data.deals?.map(d => ({
      id: d.id,
      name: d.properties?.dealname,
      amount: d.properties?.amount,
      stage: d.properties?.dealstage,
      closeDate: d.properties?.closedate
    })) || [];

    if (contacts.length === 0 && companies.length === 0 && deals.length === 0) return '';

    return `
HUBSPOT CRM DATA:
Contacts (${contacts.length}): ${JSON.stringify(contacts.slice(0, 5), null, 2)}
Companies (${companies.length}): ${JSON.stringify(companies.slice(0, 5), null, 2)}
Deals (${deals.length}): ${JSON.stringify(deals.slice(0, 5), null, 2)}
`;
  }

  // Get full database context for AI
  async getDatabaseContext() {
    try {
      const [baserowData, supabaseData, hubspotData] = await Promise.all([
        this.fetchBaserowData(),
        this.fetchSupabaseData(),
        this.fetchHubspotData()
      ]);

      // LeadGen is sync (SQLite)
      const leadgenData = this.fetchLeadgenData();

      const baserowContext = this.formatBaserowContext(baserowData);
      const leadgenContext = this.formatLeadgenContext(leadgenData);
      const hubspotContext = this.formatHubspotContext(hubspotData);

      const context = `
=== COMPANY DATABASE INFORMATION ===
${baserowContext}
${leadgenContext}
${hubspotContext}
=== END DATABASE INFORMATION ===
`;

      return {
        context,
        stats: {
          baserowRecords: baserowData.length,
          supabaseRecords: supabaseData.length,
          leadgenTotal: leadgenData?.stats?.total || 0,
          hubspotContacts: hubspotData?.contacts?.length || 0,
          hubspotCompanies: hubspotData?.companies?.length || 0,
          hubspotDeals: hubspotData?.deals?.length || 0,
          lastUpdated: new Date().toISOString()
        }
      };
    } catch (error) {
      console.error('[Database] Error getting database context:', error.message);
      return {
        context: '',
        stats: { error: error.message }
      };
    }
  }

  // Search LeadGen database
  searchLeadgen(query) {
    try {
      const db = sqlite3(this.leadgenDbPath, { readonly: true });
      const results = db.prepare(`
        SELECT id, name, category, city, state, phone, website, email,
               rating, ai_lead_score, status
        FROM leads
        WHERE search_text LIKE ?
        ORDER BY ai_lead_score DESC
        LIMIT 20
      `).all(`%${query}%`);
      db.close();
      return results;
    } catch (error) {
      console.error('[Database] LeadGen search error:', error.message);
      return [];
    }
  }

  // Search all databases
  async searchDatabase(query) {
    const baserowData = await this.fetchBaserowData();
    const queryLower = query.toLowerCase();

    const baserowMatches = baserowData.filter(record => {
      return Object.values(record).some(value =>
        value && String(value).toLowerCase().includes(queryLower)
      );
    });

    const leadgenMatches = this.searchLeadgen(query);

    return {
      baserow: baserowMatches,
      leadgen: leadgenMatches,
      total: baserowMatches.length + leadgenMatches.length,
      query
    };
  }

  // Get database statistics
  async getStats() {
    const baserowData = await this.fetchBaserowData();
    const supabaseData = await this.fetchSupabaseData();
    const leadgenData = this.fetchLeadgenData();
    const hubspotData = await this.fetchHubspotData();

    return {
      baserow: {
        totalRecords: baserowData.length,
        tableId: this.baserowTableId
      },
      supabase: {
        totalRecords: supabaseData.length,
        url: this.supabaseUrl
      },
      leadgen: {
        totalLeads: leadgenData?.stats?.total || 0,
        byStatus: leadgenData?.stats?.byStatus || {},
        stats: leadgenData?.stats || {},
        topLeads: leadgenData?.topLeads || [],
        recentLeads: leadgenData?.recentLeads || [],
        dbPath: this.leadgenDbPath
      },
      hubspot: {
        contacts: hubspotData?.contacts?.length || 0,
        companies: hubspotData?.companies?.length || 0,
        deals: hubspotData?.deals?.length || 0,
        configured: !!this.hubspotKey
      },
      lastUpdated: new Date().toISOString()
    };
  }

  // Clear cache
  clearCache() {
    this.cache = {
      baserow: { data: null, timestamp: 0 },
      supabase: { data: null, timestamp: 0 },
      leadgen: { data: null, timestamp: 0 },
      hubspot: { data: null, timestamp: 0 }
    };
    console.log('[Database] Cache cleared');
  }
}

module.exports = new DatabaseContextService();
