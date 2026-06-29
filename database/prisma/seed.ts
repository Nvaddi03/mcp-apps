/**
 * Seed Script — Marketing Intelligence Platform
 * Generates 180 days of realistic marketing data with compelling patterns:
 *   - Google Search: consistently highest ROAS
 *   - Facebook: declining efficiency (triggers alerts)
 *   - TikTok: rising star with great early metrics
 *   - LinkedIn: high CPA but strong B2B conversion quality
 *   - Weekend dip in clicks (~40% drop)
 *   - Holiday spike in Nov-Dec
 *   - One campaign significantly over budget
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ── Deterministic random (seeded) ────────────────────────
let seed = 42;
function rand(): number {
  seed = (seed * 16807 + 0) % 2147483647;
  return (seed - 1) / 2147483646;
}
function randBetween(min: number, max: number): number {
  return min + rand() * (max - min);
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
function uuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (rand() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

async function main() {
  console.log("🗑️  Clearing existing data...");
  // Delete in reverse dependency order
  await prisma.report.deleteMany();
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.teamMember.deleteMany();
  await prisma.team.deleteMany();
  await prisma.budget.deleteMany();
  await prisma.dailyMetric.deleteMany();
  await prisma.creative.deleteMany();
  await prisma.adSet.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.clientContact.deleteMany();
  await prisma.client.deleteMany();
  await prisma.channel.deleteMany();

  console.log("📡 Creating channels...");
  const channelsData = [
    { id: uuid(), name: "Facebook Ads", platform: "meta", icon: "📘", color: "#1877F2", monthlyBudget: 85000 },
    { id: uuid(), name: "Google Ads", platform: "google", icon: "🔍", color: "#4285F4", monthlyBudget: 120000 },
    { id: uuid(), name: "LinkedIn Ads", platform: "linkedin", icon: "💼", color: "#0A66C2", monthlyBudget: 45000 },
    { id: uuid(), name: "TikTok Ads", platform: "tiktok", icon: "🎵", color: "#000000", monthlyBudget: 35000 },
    { id: uuid(), name: "Instagram Ads", platform: "instagram", icon: "📸", color: "#E4405F", monthlyBudget: 60000 },
    { id: uuid(), name: "X/Twitter Ads", platform: "twitter", icon: "🐦", color: "#1DA1F2", monthlyBudget: 25000 },
  ];
  for (const ch of channelsData) {
    await prisma.channel.create({ data: ch });
  }

  console.log("🏢 Creating clients...");
  const clientsData = [
    { id: uuid(), name: "Acme Corp", industry: "SaaS", tier: "Enterprise", monthlyRetainer: 25000 },
    { id: uuid(), name: "TechStart Inc.", industry: "Technology", tier: "Mid-Market", monthlyRetainer: 12000 },
    { id: uuid(), name: "GlobalRetail", industry: "E-commerce", tier: "Enterprise", monthlyRetainer: 30000 },
    { id: uuid(), name: "FinanceFirst", industry: "Finance", tier: "Enterprise", monthlyRetainer: 28000 },
    { id: uuid(), name: "HealthPlus", industry: "Healthcare", tier: "Mid-Market", monthlyRetainer: 15000 },
    { id: uuid(), name: "EduLearn", industry: "Education", tier: "Startup", monthlyRetainer: 5000 },
    { id: uuid(), name: "FoodieApp", industry: "Food & Beverage", tier: "Startup", monthlyRetainer: 6000 },
    { id: uuid(), name: "TravelNow", industry: "Travel", tier: "Mid-Market", monthlyRetainer: 18000 },
    { id: uuid(), name: "AutoDrive", industry: "Automotive", tier: "Enterprise", monthlyRetainer: 35000 },
    { id: uuid(), name: "GreenEnergy Co", industry: "Energy", tier: "Mid-Market", monthlyRetainer: 14000 },
    { id: uuid(), name: "StyleHouse", industry: "Fashion", tier: "Mid-Market", monthlyRetainer: 11000 },
    { id: uuid(), name: "PetCare Plus", industry: "Consumer Goods", tier: "Startup", monthlyRetainer: 4000 },
  ];
  for (const cl of clientsData) {
    await prisma.client.create({ data: cl });
  }

  // Client contacts
  console.log("👤 Creating client contacts...");
  const contactRoles = ["Marketing Director", "CMO", "Head of Digital", "Brand Manager"];
  const firstNames = ["James", "Maria", "David", "Sofia", "Alex", "Emma", "Wei", "Priya", "Carlos", "Aisha", "Tom", "Nina"];
  const lastNames = ["Smith", "Garcia", "Johnson", "Patel", "Chen", "Williams", "Kim", "Brown", "Silva", "Müller", "Taylor", "Anderson"];
  for (const client of clientsData) {
    const numContacts = Math.floor(randBetween(1, 3));
    for (let i = 0; i < numContacts; i++) {
      await prisma.clientContact.create({
        data: {
          id: uuid(),
          clientId: client.id,
          name: `${pick(firstNames)} ${pick(lastNames)}`,
          email: `contact${i}@${client.name.toLowerCase().replace(/\s+/g, "")}.com`,
          role: pick(contactRoles),
        },
      });
    }
  }

  console.log("📢 Creating campaigns...");
  const objectives = ["awareness", "conversions", "traffic", "leads"];
  const statuses = ["active", "active", "active", "active", "paused", "completed", "draft"]; // weighted toward active

  interface CampaignSeed {
    id: string;
    name: string;
    channelId: string;
    clientId: string;
    objective: string;
    status: string;
    totalBudget: number;
    dailyBudget: number;
    startDate: Date;
    endDate: Date | null;
    targetAudience: string;
    // metrics profile for daily metric generation
    baseSpend: number;
    baseCtr: number;
    baseConvRate: number;
    baseRoas: number;
    trend: number; // positive = improving, negative = declining
  }

  const campaignTemplates: Omit<CampaignSeed, "id" | "startDate" | "endDate">[] = [
    // Facebook — declining efficiency
    { name: "FB Brand Awareness Q3", channelId: channelsData[0].id, clientId: clientsData[0].id, objective: "awareness", status: "active", totalBudget: 45000, dailyBudget: 500, targetAudience: "25-54, Professionals, US", baseSpend: 480, baseCtr: 1.8, baseConvRate: 2.1, baseRoas: 2.5, trend: -0.003 },
    { name: "FB Lead Gen - SaaS", channelId: channelsData[0].id, clientId: clientsData[1].id, objective: "leads", status: "active", totalBudget: 30000, dailyBudget: 350, targetAudience: "28-45, Tech Decision Makers", baseSpend: 340, baseCtr: 1.5, baseConvRate: 1.8, baseRoas: 2.2, trend: -0.004 },
    { name: "FB Retargeting - Retail", channelId: channelsData[0].id, clientId: clientsData[2].id, objective: "conversions", status: "active", totalBudget: 25000, dailyBudget: 300, targetAudience: "18-65, Previous Visitors", baseSpend: 290, baseCtr: 3.2, baseConvRate: 4.5, baseRoas: 3.8, trend: -0.002 },
    { name: "FB Video Campaign - Auto", channelId: channelsData[0].id, clientId: clientsData[8].id, objective: "awareness", status: "active", totalBudget: 35000, dailyBudget: 400, targetAudience: "30-55, Auto Enthusiasts", baseSpend: 390, baseCtr: 2.0, baseConvRate: 1.2, baseRoas: 1.8, trend: -0.005 },
    { name: "FB Holiday Push", channelId: channelsData[0].id, clientId: clientsData[2].id, objective: "conversions", status: "completed", totalBudget: 50000, dailyBudget: 600, targetAudience: "18-55, Shoppers, US", baseSpend: 580, baseCtr: 2.5, baseConvRate: 3.8, baseRoas: 4.2, trend: 0.001 },

    // Google — consistently best ROAS
    { name: "Google Search - SaaS Keywords", channelId: channelsData[1].id, clientId: clientsData[0].id, objective: "conversions", status: "active", totalBudget: 60000, dailyBudget: 700, targetAudience: "25-55, B2B Software Buyers", baseSpend: 680, baseCtr: 4.2, baseConvRate: 5.5, baseRoas: 5.2, trend: 0.002 },
    { name: "Google Display - Finance", channelId: channelsData[1].id, clientId: clientsData[3].id, objective: "awareness", status: "active", totalBudget: 40000, dailyBudget: 450, targetAudience: "30-60, Finance Professionals", baseSpend: 440, baseCtr: 0.8, baseConvRate: 1.2, baseRoas: 3.0, trend: 0.001 },
    { name: "Google Shopping - Retail", channelId: channelsData[1].id, clientId: clientsData[2].id, objective: "conversions", status: "active", totalBudget: 55000, dailyBudget: 650, targetAudience: "18-65, Online Shoppers", baseSpend: 630, baseCtr: 3.5, baseConvRate: 6.0, baseRoas: 5.8, trend: 0.003 },
    { name: "Google Search - Healthcare", channelId: channelsData[1].id, clientId: clientsData[4].id, objective: "leads", status: "active", totalBudget: 35000, dailyBudget: 400, targetAudience: "25-65, Health Seekers", baseSpend: 390, baseCtr: 3.8, baseConvRate: 4.2, baseRoas: 4.0, trend: 0.002 },
    { name: "Google Performance Max", channelId: channelsData[1].id, clientId: clientsData[7].id, objective: "conversions", status: "active", totalBudget: 45000, dailyBudget: 500, targetAudience: "22-50, Travel Planners", baseSpend: 490, baseCtr: 2.8, baseConvRate: 3.5, baseRoas: 4.5, trend: 0.002 },
    { name: "Google Brand Campaign", channelId: channelsData[1].id, clientId: clientsData[8].id, objective: "traffic", status: "active", totalBudget: 20000, dailyBudget: 250, targetAudience: "All, Brand Searchers", baseSpend: 240, baseCtr: 8.5, baseConvRate: 7.0, baseRoas: 6.0, trend: 0.001 },

    // LinkedIn — high CPA, strong B2B quality
    { name: "LinkedIn Thought Leadership", channelId: channelsData[2].id, clientId: clientsData[0].id, objective: "awareness", status: "active", totalBudget: 20000, dailyBudget: 250, targetAudience: "VP+, Tech Industry, US/EU", baseSpend: 240, baseCtr: 0.6, baseConvRate: 0.8, baseRoas: 2.8, trend: 0.001 },
    { name: "LinkedIn Lead Gen Forms", channelId: channelsData[2].id, clientId: clientsData[3].id, objective: "leads", status: "active", totalBudget: 25000, dailyBudget: 300, targetAudience: "Director+, Finance", baseSpend: 290, baseCtr: 0.7, baseConvRate: 1.0, baseRoas: 3.2, trend: 0.002 },
    { name: "LinkedIn ABM Campaign", channelId: channelsData[2].id, clientId: clientsData[9].id, objective: "leads", status: "active", totalBudget: 15000, dailyBudget: 180, targetAudience: "C-Suite, Energy Sector", baseSpend: 175, baseCtr: 0.5, baseConvRate: 0.6, baseRoas: 2.5, trend: 0.001 },
    { name: "LinkedIn Recruiting Ads", channelId: channelsData[2].id, clientId: clientsData[1].id, objective: "traffic", status: "paused", totalBudget: 10000, dailyBudget: 120, targetAudience: "Engineers, 3-10 yrs exp", baseSpend: 115, baseCtr: 0.9, baseConvRate: 1.5, baseRoas: 2.0, trend: 0.0 },

    // TikTok — rising star
    { name: "TikTok Viral Challenge - Retail", channelId: channelsData[3].id, clientId: clientsData[2].id, objective: "awareness", status: "active", totalBudget: 20000, dailyBudget: 250, targetAudience: "18-34, Gen Z/Millennials", baseSpend: 240, baseCtr: 2.8, baseConvRate: 2.5, baseRoas: 3.0, trend: 0.006 },
    { name: "TikTok In-Feed - Food", channelId: channelsData[3].id, clientId: clientsData[6].id, objective: "conversions", status: "active", totalBudget: 15000, dailyBudget: 180, targetAudience: "18-30, Foodies", baseSpend: 170, baseCtr: 3.5, baseConvRate: 3.0, baseRoas: 3.5, trend: 0.007 },
    { name: "TikTok Brand Takeover - Fashion", channelId: channelsData[3].id, clientId: clientsData[10].id, objective: "awareness", status: "active", totalBudget: 25000, dailyBudget: 300, targetAudience: "16-28, Fashion Forward", baseSpend: 290, baseCtr: 4.0, baseConvRate: 2.0, baseRoas: 2.8, trend: 0.005 },
    { name: "TikTok Spark Ads - Pet", channelId: channelsData[3].id, clientId: clientsData[11].id, objective: "traffic", status: "active", totalBudget: 8000, dailyBudget: 100, targetAudience: "20-40, Pet Owners", baseSpend: 95, baseCtr: 5.0, baseConvRate: 3.5, baseRoas: 3.2, trend: 0.008 },

    // Instagram — steady performer
    { name: "IG Stories - Travel", channelId: channelsData[4].id, clientId: clientsData[7].id, objective: "traffic", status: "active", totalBudget: 30000, dailyBudget: 350, targetAudience: "22-45, Travel Lovers", baseSpend: 340, baseCtr: 2.2, baseConvRate: 2.8, baseRoas: 3.2, trend: 0.001 },
    { name: "IG Reels - Fashion", channelId: channelsData[4].id, clientId: clientsData[10].id, objective: "awareness", status: "active", totalBudget: 22000, dailyBudget: 260, targetAudience: "18-35, Style Conscious", baseSpend: 250, baseCtr: 3.0, baseConvRate: 2.2, baseRoas: 2.8, trend: 0.002 },
    { name: "IG Shopping - Retail", channelId: channelsData[4].id, clientId: clientsData[2].id, objective: "conversions", status: "active", totalBudget: 35000, dailyBudget: 400, targetAudience: "20-50, Instagram Shoppers", baseSpend: 390, baseCtr: 2.5, baseConvRate: 3.5, baseRoas: 3.8, trend: 0.001 },
    { name: "IG Carousel - Education", channelId: channelsData[4].id, clientId: clientsData[5].id, objective: "leads", status: "active", totalBudget: 12000, dailyBudget: 150, targetAudience: "25-45, Parents, Learners", baseSpend: 145, baseCtr: 1.8, baseConvRate: 2.0, baseRoas: 2.5, trend: 0.001 },
    { name: "IG Influencer Collab - Food", channelId: channelsData[4].id, clientId: clientsData[6].id, objective: "awareness", status: "paused", totalBudget: 18000, dailyBudget: 200, targetAudience: "20-40, Foodies", baseSpend: 190, baseCtr: 3.5, baseConvRate: 2.5, baseRoas: 3.0, trend: 0.0 },

    // X/Twitter — lower performer
    { name: "X Promoted Tweets - Tech", channelId: channelsData[5].id, clientId: clientsData[1].id, objective: "traffic", status: "active", totalBudget: 10000, dailyBudget: 120, targetAudience: "25-50, Tech Community", baseSpend: 115, baseCtr: 1.2, baseConvRate: 1.0, baseRoas: 1.8, trend: -0.001 },
    { name: "X Trend Takeover - Auto", channelId: channelsData[5].id, clientId: clientsData[8].id, objective: "awareness", status: "active", totalBudget: 15000, dailyBudget: 180, targetAudience: "30-55, Auto News", baseSpend: 170, baseCtr: 0.8, baseConvRate: 0.5, baseRoas: 1.5, trend: -0.002 },
    { name: "X Spaces Promo - Energy", channelId: channelsData[5].id, clientId: clientsData[9].id, objective: "awareness", status: "draft", totalBudget: 8000, dailyBudget: 100, targetAudience: "All, Sustainability", baseSpend: 95, baseCtr: 0.6, baseConvRate: 0.4, baseRoas: 1.2, trend: 0.0 },

    // Over-budget campaign (alert trigger)
    { name: "FB Mega Sale Push - OVER BUDGET", channelId: channelsData[0].id, clientId: clientsData[2].id, objective: "conversions", status: "active", totalBudget: 15000, dailyBudget: 180, targetAudience: "18-65, Deal Seekers, US", baseSpend: 280, baseCtr: 3.0, baseConvRate: 4.0, baseRoas: 3.5, trend: 0.001 },

    // Completed campaigns for historical data
    { name: "Google Q2 Search Blitz", channelId: channelsData[1].id, clientId: clientsData[0].id, objective: "conversions", status: "completed", totalBudget: 50000, dailyBudget: 600, targetAudience: "B2B Software", baseSpend: 580, baseCtr: 4.0, baseConvRate: 5.0, baseRoas: 5.0, trend: 0.001 },
    { name: "IG Summer Vibes - Travel", channelId: channelsData[4].id, clientId: clientsData[7].id, objective: "awareness", status: "completed", totalBudget: 20000, dailyBudget: 250, targetAudience: "22-40, Summer Travelers", baseSpend: 240, baseCtr: 2.8, baseConvRate: 2.5, baseRoas: 3.0, trend: 0.0 },
  ];

  const campaigns: CampaignSeed[] = [];
  const now = new Date();
  for (const tmpl of campaignTemplates) {
    const daysAgo = Math.floor(randBetween(30, 180));
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - daysAgo);
    const endDate = tmpl.status === "completed"
      ? new Date(now.getTime() - Math.floor(randBetween(5, 30)) * 86400000)
      : null;
    const camp: CampaignSeed = { ...tmpl, id: uuid(), startDate, endDate };
    campaigns.push(camp);
  }

  for (const c of campaigns) {
    await prisma.campaign.create({
      data: {
        id: c.id,
        name: c.name,
        objective: c.objective,
        status: c.status,
        channelId: c.channelId,
        clientId: c.clientId,
        totalBudget: c.totalBudget,
        dailyBudget: c.dailyBudget,
        startDate: c.startDate,
        endDate: c.endDate,
        targetAudience: c.targetAudience,
      },
    });
  }
  console.log(`   ✅ ${campaigns.length} campaigns created`);

  // ── Ad Sets & Creatives ────────────────────────────────
  console.log("🎯 Creating ad sets & creatives...");
  const adSetNames = [
    "Lookalike 1% - US", "Lookalike 2% - US/CA", "Interest Targeting - Primary",
    "Broad Audience - Retargeting", "Custom Audience - Email", "Demo Targeting - 25-44",
    "Geo Targeting - Tier 1 Cities", "Behavioral - In-Market",
  ];
  const creativeTypes = ["image", "video", "carousel", "text"];
  const creativeNames = [
    "Hero Image - Product Shot", "Video - 30s Product Demo", "Carousel - Feature Showcase",
    "UGC Video - Customer Story", "Static Banner - CTA Focus", "Animated GIF - Sale",
    "Video - 15s Teaser", "Image - Lifestyle Shot", "Carousel - Testimonials",
  ];

  interface AdSetSeed { id: string; campaignId: string; }
  const adSets: AdSetSeed[] = [];

  for (const camp of campaigns) {
    if (camp.status === "draft") continue;
    const numAdSets = Math.floor(randBetween(2, 5));
    for (let i = 0; i < numAdSets; i++) {
      const adSetId = uuid();
      const budget = Math.round(camp.dailyBudget / numAdSets);
      await prisma.adSet.create({
        data: {
          id: adSetId,
          name: pick(adSetNames),
          campaignId: camp.id,
          status: rand() > 0.15 ? "active" : "paused",
          budget,
          targeting: JSON.stringify({ age: "25-54", interests: ["technology", "business"] }),
        },
      });
      adSets.push({ id: adSetId, campaignId: camp.id });

      // Creatives per ad set
      const numCreatives = Math.floor(randBetween(1, 4));
      for (let j = 0; j < numCreatives; j++) {
        await prisma.creative.create({
          data: {
            id: uuid(),
            name: pick(creativeNames),
            type: pick(creativeTypes),
            headline: rand() > 0.3 ? `${camp.name} - Creative ${j + 1}` : null,
            adSetId,
            status: "active",
          },
        });
      }
    }
  }
  console.log(`   ✅ ${adSets.length} ad sets created`);

  // ── Daily Metrics (180 days) ───────────────────────────
  console.log("📊 Generating daily metrics (180 days)...");
  let metricCount = 0;
  const DAYS = 180;
  const batchSize = 500;
  let metricBatch: Parameters<typeof prisma.dailyMetric.create>[0]["data"][] = [];

  for (const camp of campaigns) {
    if (camp.status === "draft") continue;
    const campAdSets = adSets.filter((a) => a.campaignId === camp.id);

    for (let dayOffset = DAYS - 1; dayOffset >= 0; dayOffset--) {
      const date = new Date(now);
      date.setDate(date.getDate() - dayOffset);
      date.setHours(0, 0, 0, 0);

      // Skip dates before campaign start
      if (date < camp.startDate) continue;
      // Skip dates after campaign end (if completed)
      if (camp.endDate && date > camp.endDate) continue;

      const dayOfWeek = date.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const weekendFactor = isWeekend ? 0.6 : 1.0;

      // Holiday spike (Nov-Dec)
      const month = date.getMonth();
      const holidayFactor = (month === 10 || month === 11) ? 1.25 : 1.0;

      // Trend factor — how many days into campaign
      const daysIn = Math.floor((date.getTime() - camp.startDate.getTime()) / 86400000);
      const trendFactor = 1 + camp.trend * daysIn;

      // Campaign-level metrics
      const noise = 0.85 + rand() * 0.3; // ±15% daily noise
      const spend = Math.round(camp.baseSpend * weekendFactor * holidayFactor * noise * 100) / 100;
      const impressions = Math.round(spend / (randBetween(3, 8)) * 1000);
      const ctr = camp.baseCtr * trendFactor * (0.9 + rand() * 0.2);
      const clicks = Math.round(impressions * ctr / 100);
      const convRate = camp.baseConvRate * trendFactor * (0.85 + rand() * 0.3);
      const conversions = Math.max(0, Math.round(clicks * convRate / 100));
      const roas = camp.baseRoas * trendFactor * (0.9 + rand() * 0.2);
      const revenue = Math.round(spend * roas * 100) / 100;
      const cpc = clicks > 0 ? Math.round(spend / clicks * 100) / 100 : 0;
      const cpa = conversions > 0 ? Math.round(spend / conversions * 100) / 100 : 0;
      const cpm = impressions > 0 ? Math.round((spend / impressions) * 1000 * 100) / 100 : 0;

      // Campaign-level daily metric
      metricBatch.push({
        id: uuid(),
        date,
        campaignId: camp.id,
        adSetId: null,
        spend,
        impressions,
        clicks,
        conversions,
        revenue,
        ctr: Math.round(ctr * 100) / 100,
        cpc,
        cpa,
        roas: Math.round(roas * 100) / 100,
        cpm,
      });
      metricCount++;

      // Ad set level metrics (split from campaign total)
      for (let ai = 0; ai < campAdSets.length; ai++) {
        const adSet = campAdSets[ai];
        const share = 1 / campAdSets.length;
        const asNoise = 0.7 + rand() * 0.6;
        const asSpend = Math.round(spend * share * asNoise * 100) / 100;
        const asImpressions = Math.round(impressions * share * asNoise);
        const asClicks = Math.round(clicks * share * asNoise);
        const asConversions = Math.max(0, Math.round(conversions * share * asNoise));
        const asRevenue = Math.round(revenue * share * asNoise * 100) / 100;
        const asCtr = asImpressions > 0 ? Math.round((asClicks / asImpressions) * 100 * 100) / 100 : 0;
        const asCpc = asClicks > 0 ? Math.round(asSpend / asClicks * 100) / 100 : 0;
        const asCpa = asConversions > 0 ? Math.round(asSpend / asConversions * 100) / 100 : 0;
        const asRoas = asSpend > 0 ? Math.round(asRevenue / asSpend * 100) / 100 : 0;
        const asCpm = asImpressions > 0 ? Math.round((asSpend / asImpressions) * 1000 * 100) / 100 : 0;

        metricBatch.push({
          id: uuid(),
          date,
          campaignId: camp.id,
          adSetId: adSet.id,
          spend: asSpend,
          impressions: asImpressions,
          clicks: asClicks,
          conversions: asConversions,
          revenue: asRevenue,
          ctr: asCtr,
          cpc: asCpc,
          cpa: asCpa,
          roas: asRoas,
          cpm: asCpm,
        });
        metricCount++;
      }

      // Flush batch
      if (metricBatch.length >= batchSize) {
        for (const m of metricBatch) {
          await prisma.dailyMetric.create({ data: m });
        }
        metricBatch = [];
        if (metricCount % 5000 === 0) {
          console.log(`   ... ${metricCount} metrics created`);
        }
      }
    }
  }
  // Flush remaining
  for (const m of metricBatch) {
    await prisma.dailyMetric.create({ data: m });
  }
  console.log(`   ✅ ${metricCount} daily metrics created`);

  // ── Budget records ─────────────────────────────────────
  console.log("💰 Creating budget records...");
  const months = [
    "2025-05", "2025-06", "2025-07", "2025-08", "2025-09", "2025-10",
    "2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04",
  ];
  for (const ch of channelsData) {
    for (const month of months) {
      const allocated = ch.monthlyBudget;
      const spentRatio = 0.7 + rand() * 0.5; // 70%-120% of allocated
      const spent = Math.round(allocated * spentRatio * 100) / 100;
      const remaining = Math.round((allocated - spent) * 100) / 100;
      let pacing: string;
      if (spentRatio > 1.05) pacing = "over_budget";
      else if (spentRatio < 0.85) pacing = "under_budget";
      else pacing = "on_track";

      await prisma.budget.create({
        data: {
          id: uuid(),
          month,
          channelId: ch.id,
          allocated,
          spent,
          remaining,
          pacing,
        },
      });
    }
  }

  // ── Teams & Members ────────────────────────────────────
  console.log("👥 Creating teams & members...");
  const teams = [
    { id: uuid(), name: "Paid Social" },
    { id: uuid(), name: "Search & Display" },
    { id: uuid(), name: "Creative & Strategy" },
  ];
  for (const t of teams) {
    await prisma.team.create({ data: t });
  }

  const members = [
    // Paid Social
    { id: uuid(), name: "Sarah Chen", email: "sarah.chen@agency.com", role: "Media Buyer", title: "Senior Media Buyer", teamId: teams[0].id, avatar: "SC", capacity: 40 },
    { id: uuid(), name: "Mike Rodriguez", email: "mike.r@agency.com", role: "Media Buyer", title: "Media Buyer", teamId: teams[0].id, avatar: "MR", capacity: 40 },
    { id: uuid(), name: "Priya Patel", email: "priya.p@agency.com", role: "Account Manager", title: "Senior Account Manager", teamId: teams[0].id, avatar: "PP", capacity: 40 },
    { id: uuid(), name: "James Wilson", email: "james.w@agency.com", role: "Analyst", title: "Performance Analyst", teamId: teams[0].id, avatar: "JW", capacity: 40 },
    { id: uuid(), name: "Emma Thompson", email: "emma.t@agency.com", role: "VP", title: "VP of Paid Social", teamId: teams[0].id, avatar: "ET", capacity: 35 },

    // Search & Display
    { id: uuid(), name: "David Kim", email: "david.k@agency.com", role: "Media Buyer", title: "SEM Specialist", teamId: teams[1].id, avatar: "DK", capacity: 40 },
    { id: uuid(), name: "Sofia Garcia", email: "sofia.g@agency.com", role: "Media Buyer", title: "Display Specialist", teamId: teams[1].id, avatar: "SG", capacity: 40 },
    { id: uuid(), name: "Alex Brown", email: "alex.b@agency.com", role: "Account Manager", title: "Account Director", teamId: teams[1].id, avatar: "AB", capacity: 40 },
    { id: uuid(), name: "Wei Zhang", email: "wei.z@agency.com", role: "Analyst", title: "Data Analyst", teamId: teams[1].id, avatar: "WZ", capacity: 40 },
    { id: uuid(), name: "Carlos Silva", email: "carlos.s@agency.com", role: "VP", title: "VP of Search", teamId: teams[1].id, avatar: "CS", capacity: 35 },

    // Creative & Strategy
    { id: uuid(), name: "Nina Taylor", email: "nina.t@agency.com", role: "Creative Director", title: "Creative Director", teamId: teams[2].id, avatar: "NT", capacity: 35 },
    { id: uuid(), name: "Tom Anderson", email: "tom.a@agency.com", role: "Designer", title: "Senior Designer", teamId: teams[2].id, avatar: "TA", capacity: 40 },
    { id: uuid(), name: "Aisha Müller", email: "aisha.m@agency.com", role: "Copywriter", title: "Lead Copywriter", teamId: teams[2].id, avatar: "AM", capacity: 40 },
    { id: uuid(), name: "Ryan Park", email: "ryan.p@agency.com", role: "Strategist", title: "Marketing Strategist", teamId: teams[2].id, avatar: "RP", capacity: 40 },
    { id: uuid(), name: "Lisa Johnson", email: "lisa.j@agency.com", role: "VP", title: "VP of Strategy", teamId: teams[2].id, avatar: "LJ", capacity: 35 },
  ];
  for (const m of members) {
    await prisma.teamMember.create({ data: m });
  }

  // ── Projects & Tasks ───────────────────────────────────
  console.log("📋 Creating projects & tasks...");
  const projects = [
    { id: uuid(), name: "Q3 Campaign Overhaul", description: "Restructure all Q3 campaigns for better ROAS across channels", status: "active", startDate: new Date("2026-03-01"), endDate: new Date("2026-06-30") },
    { id: uuid(), name: "TikTok Channel Launch", description: "Expand TikTok presence with new ad formats and creator partnerships", status: "active", startDate: new Date("2026-02-15"), endDate: new Date("2026-05-15") },
    { id: uuid(), name: "Holiday Campaign 2026", description: "Plan and execute holiday season campaigns across all channels", status: "active", startDate: new Date("2026-04-01"), endDate: new Date("2026-12-31") },
    { id: uuid(), name: "Client Reporting Automation", description: "Automate monthly client reports with real-time dashboards", status: "active", startDate: new Date("2026-03-15"), endDate: new Date("2026-06-15") },
    { id: uuid(), name: "Q2 Budget Review", description: "Review Q2 spend and optimize Q3 allocations", status: "on_hold", startDate: new Date("2026-04-01"), endDate: new Date("2026-04-30") },
  ];
  for (const p of projects) {
    await prisma.project.create({ data: p });
  }

  const taskTemplates = [
    // Q3 Campaign Overhaul
    { title: "Audit Facebook campaign performance", projectId: projects[0].id, status: "done", priority: "high", assigneeId: members[0].id, estimatedHours: 8, dueDate: new Date("2026-03-20"), tags: '["audit","facebook"]' },
    { title: "Restructure Google Search ad groups", projectId: projects[0].id, status: "in_progress", priority: "high", assigneeId: members[5].id, estimatedHours: 12, dueDate: new Date("2026-04-15"), tags: '["google","restructure"]' },
    { title: "Review LinkedIn targeting parameters", projectId: projects[0].id, status: "in_progress", priority: "medium", assigneeId: members[2].id, estimatedHours: 6, dueDate: new Date("2026-04-20"), tags: '["linkedin","targeting"]' },
    { title: "Create new A/B test plan for Q3", projectId: projects[0].id, status: "todo", priority: "medium", assigneeId: members[3].id, estimatedHours: 10, dueDate: new Date("2026-04-25"), tags: '["testing","strategy"]' },
    { title: "Update creative assets for all channels", projectId: projects[0].id, status: "in_progress", priority: "high", assigneeId: members[11].id, estimatedHours: 20, dueDate: new Date("2026-04-18"), tags: '["creative","design"]' },
    { title: "Set up conversion tracking for new campaigns", projectId: projects[0].id, status: "todo", priority: "critical", assigneeId: members[8].id, estimatedHours: 8, dueDate: new Date("2026-04-22"), tags: '["tracking","analytics"]' },
    { title: "Write Q3 campaign briefs", projectId: projects[0].id, status: "review", priority: "high", assigneeId: members[12].id, estimatedHours: 15, dueDate: new Date("2026-04-10"), tags: '["copy","briefs"]' },
    { title: "Approve Q3 budget allocations", projectId: projects[0].id, status: "todo", priority: "critical", assigneeId: members[4].id, estimatedHours: 4, dueDate: new Date("2026-04-12"), tags: '["budget","approval"]' },

    // TikTok Channel Launch
    { title: "Research TikTok ad formats and best practices", projectId: projects[1].id, status: "done", priority: "high", assigneeId: members[1].id, estimatedHours: 10, dueDate: new Date("2026-03-01"), tags: '["tiktok","research"]' },
    { title: "Identify creator partnership opportunities", projectId: projects[1].id, status: "in_progress", priority: "high", assigneeId: members[13].id, estimatedHours: 12, dueDate: new Date("2026-04-10"), tags: '["tiktok","creators"]' },
    { title: "Design TikTok-native video templates", projectId: projects[1].id, status: "in_progress", priority: "medium", assigneeId: members[11].id, estimatedHours: 16, dueDate: new Date("2026-04-15"), tags: '["tiktok","creative"]' },
    { title: "Set up TikTok Pixel and Events API", projectId: projects[1].id, status: "todo", priority: "high", assigneeId: members[8].id, estimatedHours: 6, dueDate: new Date("2026-04-20"), tags: '["tiktok","tracking"]' },
    { title: "Launch first TikTok test campaigns", projectId: projects[1].id, status: "todo", priority: "critical", assigneeId: members[1].id, estimatedHours: 8, dueDate: new Date("2026-04-25"), tags: '["tiktok","launch"]' },
    { title: "Create TikTok content calendar", projectId: projects[1].id, status: "review", priority: "medium", assigneeId: members[12].id, estimatedHours: 8, dueDate: new Date("2026-04-08"), tags: '["tiktok","content"]' },

    // Holiday Campaign 2026
    { title: "Draft holiday campaign strategy", projectId: projects[2].id, status: "todo", priority: "medium", assigneeId: members[13].id, estimatedHours: 12, dueDate: new Date("2026-05-15"), tags: '["holiday","strategy"]' },
    { title: "Research holiday consumer trends", projectId: projects[2].id, status: "todo", priority: "low", assigneeId: members[3].id, estimatedHours: 8, dueDate: new Date("2026-05-01"), tags: '["holiday","research"]' },
    { title: "Plan Black Friday / Cyber Monday campaigns", projectId: projects[2].id, status: "todo", priority: "high", assigneeId: members[0].id, estimatedHours: 15, dueDate: new Date("2026-08-01"), tags: '["holiday","bfcm"]' },
    { title: "Design holiday creative concepts", projectId: projects[2].id, status: "todo", priority: "medium", assigneeId: members[10].id, estimatedHours: 20, dueDate: new Date("2026-07-15"), tags: '["holiday","creative"]' },

    // Client Reporting Automation
    { title: "Define KPI metrics for automated reports", projectId: projects[3].id, status: "done", priority: "high", assigneeId: members[8].id, estimatedHours: 6, dueDate: new Date("2026-03-25"), tags: '["reporting","kpis"]' },
    { title: "Build report template in data tool", projectId: projects[3].id, status: "in_progress", priority: "high", assigneeId: members[3].id, estimatedHours: 20, dueDate: new Date("2026-04-20"), tags: '["reporting","automation"]' },
    { title: "Set up automated email delivery", projectId: projects[3].id, status: "todo", priority: "medium", assigneeId: members[8].id, estimatedHours: 8, dueDate: new Date("2026-05-01"), tags: '["reporting","email"]' },
    { title: "Client feedback on report format", projectId: projects[3].id, status: "todo", priority: "medium", assigneeId: members[7].id, estimatedHours: 4, dueDate: new Date("2026-05-10"), tags: '["reporting","feedback"]' },

    // Q2 Budget Review
    { title: "Pull Q2 spend data across all channels", projectId: projects[4].id, status: "todo", priority: "high", assigneeId: members[3].id, estimatedHours: 6, dueDate: new Date("2026-04-10"), tags: '["budget","data"]' },
    { title: "Analyze channel-level ROI for Q2", projectId: projects[4].id, status: "todo", priority: "high", assigneeId: members[8].id, estimatedHours: 8, dueDate: new Date("2026-04-15"), tags: '["budget","analysis"]' },
    { title: "Prepare Q3 budget recommendation deck", projectId: projects[4].id, status: "todo", priority: "critical", assigneeId: members[4].id, estimatedHours: 10, dueDate: new Date("2026-04-20"), tags: '["budget","presentation"]' },
    { title: "Schedule budget review meeting with VPs", projectId: projects[4].id, status: "todo", priority: "medium", assigneeId: members[2].id, estimatedHours: 2, dueDate: new Date("2026-04-25"), tags: '["budget","meeting"]' },

    // Additional overdue tasks (for alert scenario)
    { title: "Fix Facebook pixel firing issues", projectId: projects[0].id, status: "in_progress", priority: "critical", assigneeId: members[0].id, estimatedHours: 4, dueDate: new Date("2026-04-05"), tags: '["urgent","facebook","tracking"]' },
    { title: "Submit monthly client reports", projectId: projects[3].id, status: "in_progress", priority: "high", assigneeId: members[2].id, estimatedHours: 6, dueDate: new Date("2026-04-08"), tags: '["urgent","reporting"]' },
    { title: "Review LinkedIn ad disapprovals", projectId: projects[0].id, status: "todo", priority: "high", assigneeId: members[6].id, estimatedHours: 3, dueDate: new Date("2026-04-03"), tags: '["urgent","linkedin","compliance"]' },
  ];

  for (const t of taskTemplates) {
    await prisma.task.create({
      data: {
        id: uuid(),
        title: t.title,
        description: `Task for project: ${projects.find((p) => p.id === t.projectId)?.name}`,
        status: t.status,
        priority: t.priority,
        assigneeId: t.assigneeId,
        projectId: t.projectId,
        dueDate: t.dueDate,
        tags: t.tags,
        estimatedHours: t.estimatedHours,
      },
    });
  }
  console.log(`   ✅ ${taskTemplates.length} tasks created`);

  // ── Reports ────────────────────────────────────────────
  console.log("📄 Creating report templates...");
  const reports = [
    { name: "Monthly ROI Report - March 2026", type: "kpi_summary", parameters: '{"period":"2026-03","channels":"all"}', format: "csv" },
    { name: "Monthly ROI Report - April 2026", type: "kpi_summary", parameters: '{"period":"2026-04","channels":"all"}', format: "csv" },
    { name: "Facebook Channel Report - Q1 2026", type: "channel_report", parameters: '{"channel":"facebook","period":"Q1-2026"}', format: "csv" },
    { name: "Google Ads Performance Report", type: "channel_report", parameters: '{"channel":"google","period":"last_30_days"}', format: "csv" },
    { name: "Client Report - Acme Corp", type: "campaign_report", parameters: '{"client":"acme-corp","period":"last_month"}', format: "csv" },
    { name: "Client Report - GlobalRetail", type: "campaign_report", parameters: '{"client":"globalretail","period":"last_month"}', format: "csv" },
    { name: "Weekly Executive Summary", type: "kpi_summary", parameters: '{"period":"last_week","format":"executive"}', format: "csv" },
    { name: "Campaign Comparison - All Channels", type: "channel_report", parameters: '{"channels":"all","period":"last_month","compare":true}', format: "csv" },
    { name: "Budget Pacing Report - April 2026", type: "kpi_summary", parameters: '{"type":"budget","period":"2026-04"}', format: "csv" },
    { name: "Team Performance Dashboard", type: "kpi_summary", parameters: '{"type":"team","period":"last_month"}', format: "csv" },
  ];
  for (const r of reports) {
    await prisma.report.create({
      data: { id: uuid(), ...r, status: "ready" },
    });
  }

  // ── Summary ────────────────────────────────────────────
  const counts = {
    channels: await prisma.channel.count(),
    clients: await prisma.client.count(),
    contacts: await prisma.clientContact.count(),
    campaigns: await prisma.campaign.count(),
    adSets: await prisma.adSet.count(),
    creatives: await prisma.creative.count(),
    dailyMetrics: await prisma.dailyMetric.count(),
    budgets: await prisma.budget.count(),
    teams: await prisma.team.count(),
    teamMembers: await prisma.teamMember.count(),
    projects: await prisma.project.count(),
    tasks: await prisma.task.count(),
    reports: await prisma.report.count(),
  };

  console.log("\n🎉 Seed complete! Database summary:");
  console.log("─".repeat(40));
  for (const [table, count] of Object.entries(counts)) {
    console.log(`  ${table.padEnd(20)} ${String(count).padStart(6)}`);
  }
  console.log("─".repeat(40));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  console.log(`  ${"TOTAL".padEnd(20)} ${String(total).padStart(6)}`);
  console.log("\n✅ Ready! Run 'npx prisma studio' to browse the data.\n");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
