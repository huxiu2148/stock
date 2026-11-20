"use client";

import { errorMessage } from "@/lib/errors";
import { useEffect, useMemo, useState } from "react";
import {
  fetchStockTrades,
  createStockTrade,
  updateStockTrade,
  deleteStockTrade,
} from "@/lib/repo/stocks";
import {
  summarizeStockTrades,
  splitPartialSell,
  planMergeSell,
  sortStockTrades,
  isSellingAllShares,
} from "@/lib/calc/stock";
import { formatCurrency } from "@/lib/format";
import type { Market, StockTrade } from "@/types/database";
import { StockForm } from "./StockForm";
import { StockTable } from "./StockTable";
import { StockSplitForm } from "./StockSplitForm";

type Tab = "ALL" | Market;

const TABS: { key: Tab; label: string }[] = [
  { key: "ALL", label: "全部" },
  { key: "TW", label: "台股" },
  { key: "US", label: "美股" },
];

export default function StocksPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trades, setTrades] = useState<StockTrade[]>([]);
  const [tab, setTab] = useState<Tab>("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  const [showSplitForm, setShowSplitForm] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setTrades(await fetchStockTrades());
      } catch (e) {
        setError(errorMessage(e, "資料載入失敗"));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const [brokerFilter, setBrokerFilter] = useState<string>("ALL");

  const knownSymbols = useMemo(() => {
    const map: Record<string, string> = {};
    // trades 依買進日新到舊排序，第一次遇到的名稱即為最新一次輸入的名稱
    for (const t of trades) {
      if (t.name && !map[t.symbol]) map[t.symbol] = t.name;
    }
    return map;
  }, [trades]);

  const knownBrokers = useMemo(() => {
    const set = new Set<string>();
    for (const t of trades) {
      if (t.broker) set.add(t.broker);
    }
    return [...set].sort();
  }, [trades]);

  const filtered = useMemo(() => {
    const scoped = trades
      .filter((t) => tab === "ALL" || t.market === tab)
      .filter((t) => brokerFilter === "ALL" || t.broker === brokerFilter);
    return sortStockTrades(scoped);
  }, [trades, tab, brokerFilter]);

  const summary = useMemo(() => summarizeStockTrades(filtered), [filtered]);

  if (loading) return <p className="text-sm text-slate-400">載入中…</p>;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-600">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="text-xs text-slate-400">已實現損益 (台幣)</div>
          <div
            className={`mt-1 text-xl font-bold ${
              summary.realizedGainTwd >= 0 ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {summary.realizedGainTwd >= 0 ? "+" : ""}
            {formatCurrency(summary.realizedGainTwd)}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="text-xs text-slate-400">持有中部位</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {summary.openPositions} 筆
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="text-xs text-slate-400">持有中投入成本 (台幣)</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatCurrency(summary.investedTwdOpen)}
          </div>
        </div>
      </div>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    tab === t.key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {knownBrokers.length > 0 && (
              <select
                value={brokerFilter}
                onChange={(e) => setBrokerFilter(e.target.value)}
                className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-600 focus:border-slate-500 focus:outline-none"
              >
                <option value="ALL">全部券商</option>
                {knownBrokers.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowSplitForm((v) => !v)}
              className="rounded-lg bg-white px-4 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50"
            >
              {showSplitForm ? "取消分割調整" : "股票分割調整"}
            </button>
            <button
              onClick={() => setShowAddForm((v) => !v)}
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
            >
              {showAddForm ? "取消新增" : "+ 新增交易"}
            </button>
          </div>
        </div>

        {showSplitForm && (
          <div className="mt-4">
            <StockSplitForm
              trades={trades}
              knownSymbols={knownSymbols}
              onCancel={() => setShowSplitForm(false)}
              onApply={async (adjustments) => {
                const updated = new Map<string, StockTrade>();
                for (const a of adjustments) {
                  const saved = await updateStockTrade(a.tradeId, {
                    shares: a.shares,
                    buy_price: a.buy_price,
                    target_sell_price: a.target_sell_price,
                  });
                  updated.set(saved.id, saved);
                }
                setTrades((prev) => prev.map((t) => updated.get(t.id) ?? t));
                setShowSplitForm(false);
              }}
            />
          </div>
        )}

        {showAddForm && (
          <div className="mt-4">
            <StockForm
              knownSymbols={knownSymbols}
              knownBrokers={knownBrokers}
              onSubmit={async (input) => {
                const saved = await createStockTrade(input);
                setTrades((prev) => [saved, ...prev]);
                setShowAddForm(false);
              }}
              onCancel={() => setShowAddForm(false)}
            />
          </div>
        )}

        <div className="mt-4">
          <StockTable
            trades={filtered}
            knownSymbols={knownSymbols}
            knownBrokers={knownBrokers}
            onUpdate={async (id, input) => {
              const saved = await updateStockTrade(id, input);
              setTrades((prev) => prev.map((t) => (t.id === id ? saved : t)));
            }}
            onDelete={(id) =>
              deleteStockTrade(id).then(() =>
                setTrades((prev) => prev.filter((t) => t.id !== id))
              )
            }
            onPartialSell={async (trade, sold) => {
              if (isSellingAllShares(sold.shares, trade.shares)) {
                // 全部賣出，不用拆成兩筆
                const saved = await updateStockTrade(trade.id, {
                  sell_date: sold.sell_date,
                  actual_sell_price: sold.actual_sell_price,
                  fee_sell: sold.fee_sell,
                  tax: sold.tax,
                });
                setTrades((prev) =>
                  prev.map((t) => (t.id === trade.id ? saved : t))
                );
                return;
              }

              const { remainingPatch, soldTrade } = splitPartialSell(trade, sold);
              const updatedRemaining = await updateStockTrade(
                trade.id,
                remainingPatch
              );
              const created = await createStockTrade(soldTrade);
              setTrades((prev) => [
                created,
                ...prev.map((t) => (t.id === trade.id ? updatedRemaining : t)),
              ]);
            }}
            onMergeSell={async (mergeTrades, lines, sold) => {
              const plan = planMergeSell(
                mergeTrades,
                lines,
                sold.fee_sell,
                sold.tax
              );

              const updatedById = new Map<string, StockTrade>();
              const created: StockTrade[] = [];

              for (const item of plan) {
                if (item.isFullSell) {
                  const saved = await updateStockTrade(item.trade.id, {
                    sell_date: sold.sell_date,
                    actual_sell_price: sold.actual_sell_price,
                    fee_sell: item.feeSellShare,
                    tax: item.taxShare,
                  });
                  updatedById.set(saved.id, saved);
                } else {
                  const { remainingPatch, soldTrade } = splitPartialSell(
                    item.trade,
                    {
                      shares: item.soldShares,
                      sell_date: sold.sell_date,
                      actual_sell_price: sold.actual_sell_price,
                      fee_sell: item.feeSellShare,
                      tax: item.taxShare,
                    }
                  );
                  const updatedRemaining = await updateStockTrade(
                    item.trade.id,
                    remainingPatch
                  );
                  updatedById.set(updatedRemaining.id, updatedRemaining);
                  created.push(await createStockTrade(soldTrade));
                }
              }

              setTrades((prev) => [
                ...created,
                ...prev.map((t) => updatedById.get(t.id) ?? t),
              ]);
            }}
          />
        </div>
      </section>
    </div>
  );
}
