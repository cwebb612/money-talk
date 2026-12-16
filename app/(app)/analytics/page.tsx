export const dynamic = "force-dynamic";

import { requirePageUser } from "../../../lib/auth/currentUser";
import { listAccounts } from "../../../lib/db/accountQueries";
import { allHistoryValues, investmentHistory } from "../../../lib/db/historyQueries";
import TrendsCard from "../../../components/analytics/TrendsCard";
import GrowthCalculatorCard from "../../../components/analytics/growth/GrowthCalculatorCard";
import MonthlyChangeCard from "../../../components/analytics/MonthlyChangeCard";
import AssetsLiabilitiesCard from "../../../components/analytics/AssetsLiabilitiesCard";
import WhatIfCard from "../../../components/analytics/whatif/WhatIfCard";
import BenchmarkCard from "../../../components/analytics/benchmark/BenchmarkCard";
import DividendsCard from "../../../components/analytics/dividends/DividendsCard";
import { currentPositions } from "../../../lib/utils/dividends";
import { buildNetWorthSeries, buildAssetLiabilitySeries, currentTotals } from "../../../lib/utils/netWorth";
import Badge from "../../../components/ui/Badge";
import PageHeader from "../../../components/ui/PageHeader";
import { PageContainer, DashboardGrid, GridModule } from "../../../components/ui/DashboardGrid";

async function getAnalyticsData() {
  const [accounts, historyEntries, investmentEntries] = await Promise.all([listAccounts(), allHistoryValues(), investmentHistory()]);

  const accountTypes = new Map(accounts.map((a) => [a._id, a.type]));
  const chartData = buildNetWorthSeries(historyEntries, accountTypes);
  const assetLiabilitySeries = buildAssetLiabilitySeries(historyEntries, accountTypes);

  const accountHistoryMap = new Map<string, { date: string; value: number }[]>();
  for (const entry of historyEntries) {
    accountHistoryMap.set(entry.accountId, [...(accountHistoryMap.get(entry.accountId) ?? []), { date: entry.date, value: entry.value }]);
  }

  const accountData = accounts.map((a) => ({
    id: a._id,
    name: a.name,
    type: a.type as string,
    history: accountHistoryMap.get(a._id) ?? [],
  }));

  const investmentAccounts = accounts.filter((a) => a.type === "investment");
  const positions = currentPositions(investmentAccounts.map((a) => a.holdings));

  return {
    chartData,
    accountData,
    assetLiabilitySeries,
    totals: currentTotals(accounts),
    investmentAccounts: investmentAccounts.map((a) => ({ id: a._id, name: a.name })),
    investmentEntries,
    positions,
  };
}

export default async function AnalyticsPage() {
  await requirePageUser();
  const { chartData, accountData, assetLiabilitySeries, totals, investmentAccounts, investmentEntries, positions } =
    await getAnalyticsData();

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
        <GridModule span="half">
          <AssetsLiabilitiesCard series={assetLiabilitySeries} />
        </GridModule>
        <GridModule span="half">
          <GrowthCalculatorCard chartData={chartData} totals={totals} />
        </GridModule>
        <GridModule span="full">
          <WhatIfCard holdingTickers={positions.map((p) => p.ticker)} />
        </GridModule>
        <GridModule span="half">
          <BenchmarkCard accounts={investmentAccounts} entries={investmentEntries} />
        </GridModule>
        <GridModule span="half">
          <DividendsCard positions={positions} />
        </GridModule>
      </DashboardGrid>
    </PageContainer>
  );
}
