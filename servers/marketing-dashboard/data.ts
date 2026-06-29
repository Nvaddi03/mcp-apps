/**
 * Marketing Dashboard — Mock Data Source
 * In production, replace with real API calls to HubSpot, Google Analytics, etc.
 */

export interface KpiData {
  period: string;
  cac: { value: number; change: number; previousValue: number };
  roi: { value: number; change: number; previousValue: number };
  totalSpend: { value: number; change: number; previousValue: number };
  conversionRate: { value: number; change: number; previousValue: number };
  totalClicks: { value: number; change: number; previousValue: number };
  totalImpressions: { value: number; change: number; previousValue: number };
}

export interface ChannelData {
  channel: string;
  spend: number;
  clicks: number;
  impressions: number;
  conversions: number;
  ctr: number;
  cpa: number;
  color: string;
  logo: string;
  url: string;
}

export interface TrendDataPoint {
  date: string;
  cac: number;
  roi: number;
  spend: number;
}

export interface MarketingData {
  kpis: KpiData;
  channels: ChannelData[];
  trend: TrendDataPoint[];
}

const kpiByPeriod: Record<string, KpiData> = {
  today: {
    period: "Today",
    cac: { value: 42.5, change: -12, previousValue: 48.3 },
    roi: { value: 3.2, change: 15, previousValue: 2.78 },
    totalSpend: { value: 12500, change: 8, previousValue: 11574 },
    conversionRate: { value: 4.8, change: -2, previousValue: 4.9 },
    totalClicks: { value: 4650, change: 22, previousValue: 3811 },
    totalImpressions: { value: 185000, change: 18, previousValue: 156780 },
  },
  last_week: {
    period: "Last Week",
    cac: { value: 45.2, change: -8, previousValue: 49.13 },
    roi: { value: 2.9, change: 10, previousValue: 2.64 },
    totalSpend: { value: 87500, change: 12, previousValue: 78125 },
    conversionRate: { value: 5.1, change: 3, previousValue: 4.95 },
    totalClicks: { value: 32000, change: 15, previousValue: 27826 },
    totalImpressions: { value: 1250000, change: 20, previousValue: 1041667 },
  },
  last_month: {
    period: "Last Month",
    cac: { value: 47.8, change: -5, previousValue: 50.32 },
    roi: { value: 2.6, change: 8, previousValue: 2.41 },
    totalSpend: { value: 375000, change: 15, previousValue: 326087 },
    conversionRate: { value: 4.5, change: -1, previousValue: 4.55 },
    totalClicks: { value: 142000, change: 18, previousValue: 120339 },
    totalImpressions: { value: 5200000, change: 22, previousValue: 4262295 },
  },
};

const channels: ChannelData[] = [
  {
    channel: "Facebook",
    spend: 2400,
    clicks: 1200,
    impressions: 48000,
    conversions: 48,
    ctr: 2.1,
    cpa: 50.0,
    color: "#1877F2",
    logo: "📘",
    url: "https://business.facebook.com/adsmanager",
  },
  {
    channel: "Google",
    spend: 3100,
    clicks: 2800,
    impressions: 82000,
    conversions: 85,
    ctr: 3.4,
    cpa: 36.47,
    color: "#4285F4",
    logo: "🔍",
    url: "https://ads.google.com",
  },
  {
    channel: "LinkedIn",
    spend: 1800,
    clicks: 650,
    impressions: 36000,
    conversions: 22,
    ctr: 1.8,
    cpa: 81.82,
    color: "#0A66C2",
    logo: "💼",
    url: "https://www.linkedin.com/campaignmanager",
  },
  {
    channel: "Instagram",
    spend: 2200,
    clicks: 1800,
    impressions: 95000,
    conversions: 55,
    ctr: 1.9,
    cpa: 40.0,
    color: "#E4405F",
    logo: "📸",
    url: "https://business.facebook.com/adsmanager",
  },
  {
    channel: "Twitter/X",
    spend: 1500,
    clicks: 900,
    impressions: 42000,
    conversions: 18,
    ctr: 2.1,
    cpa: 83.33,
    color: "#000000",
    logo: "🐦",
    url: "https://ads.twitter.com",
  },
];

function generateTrendData(): TrendDataPoint[] {
  const data: TrendDataPoint[] = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    data.push({
      date: date.toISOString().split("T")[0],
      cac: 38 + Math.random() * 15,
      roi: 2.2 + Math.random() * 1.5,
      spend: 10000 + Math.random() * 5000,
    });
  }
  return data;
}

export function getMarketingData(period: string = "today"): MarketingData {
  return {
    kpis: kpiByPeriod[period] || kpiByPeriod.today,
    channels,
    trend: generateTrendData(),
  };
}

export function getChannelDetail(channelName: string): ChannelData | undefined {
  return channels.find(
    (c) => c.channel.toLowerCase() === channelName.toLowerCase()
  );
}
