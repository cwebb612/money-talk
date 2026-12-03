export const dynamic = "force-dynamic";

import connect from "../../../lib/db/mongodb";
import { requirePageUser } from "../../../lib/auth/currentUser";
import Account from "../../../lib/db/models/account";
import HistoryEntry from "../../../lib/db/models/historyEntry";
import TrendsCard from "../../../components/analytics/TrendsCard";
import GrowthCalculatorCard from "../../../components/analytics/growth/GrowthCalculatorCard";
import MonthlyChangeCard from "../../../components/analytics/MonthlyChangeCard";
import AssetsLiabilitiesCard from "../../../components/analytics/AssetsLiabilitiesCard";
import { buildNetWorthSeries, buildAssetLiabilitySeries, currentTotals } from "../../../lib/utils/netWorth";
import Badge from "../../../components/ui/Badge";
import PageHeader from "../../../components/ui/PageHeader";
import { PageContainer, DashboardGrid, GridModule } from "../../../components/ui/DashboardGrid";

async function getAnalyticsData() {
  await connect();

  const accounts = await Account.find().lean();
  const historyEntries = await HistoryEntry.find().sort({ recordedAt: 1 }).lean();

  const accountTypes = new Map(accounts.map((a) => [a._id.toString(), a.type]));
  const chartData = buildNetWorthSeries(historyEntries, accountTypes);
  const assetLiabilitySeries = buildAssetLiabilitySeries(historyEntries, accountTypes);

  // Per-account history
  const accountHistoryMap = new Map<string, { date: string; value: number }[]>();
  for (const entry of historyEntries) {
    const id = entry.accountId.toString();
    if (!accountHistoryMap.has(id)) accountHistoryMap.set(id, []);
    accountHistoryMap.get(id)!.push({ date: entry.date, value: entry.value });
  }

  const accountData = accounts.map((a) => ({
    id: a._id.toString(),
    name: a.name,
    type: a.type as string,
    history: accountHistoryMap.get(a._id.toString()) ?? [],
  }));

  return { chartData, accountData, assetLiabilitySeries, totals: currentTotals(accounts) };
}

export default async function AnalyticsPage() {
  await requirePageUser();
  const { chartData, accountData, assetLiabilitySeries, totals } = await getAnalyticsData();

  return (
    <PageContainer>
      <PageHeader title="Analytics" badge={<Badge>Beta</Badge>} />
      <DashboardGrid>
        <GridModule span="half" stretch>
          <TrendsCard chartData={chartData} accountData={accountData} />
        </GridModule>
        <GridModule span="half" stretch>
          <MonthlyChangeCard chartData={chartData} />
        </GridModule>
        <GridModule span="half" stretch>
          <AssetsLiabilitiesCard series={assetLiabilitySeries} />
        </GridModule>
        <GridModule span="half" stretch>
          <GrowthCalculatorCard chartData={chartData} totals={totals} />
        </GridModule>
      </DashboardGrid>
    </PageContainer>
  );
}
