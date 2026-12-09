'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Package,
  Layers,
  CheckCircle2,
  Printer,
  Sparkles,
  RefreshCw,
  BarChart3,
  PieChart,
  Activity,
  ArrowUpRight,
  Calendar,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { useSocket } from '@/lib/socket-context';

interface DashboardMetricsState {
  ordersTodayCount: number;
  ordersTodayVolume: number;
  totalOrdersCount: number;
  activeProductionCount: number;
  printingCount: number;
  finishingCount: number;
  slaRiskCount: number;
  qcRejectionsCount: number;
  readyToDispatchCount: number;
}

type TimeRangeFilter = '7D' | '30D' | 'TODAY';
type MetricViewFilter = 'REVENUE' | 'ORDERS';

export default function AdminDashboardPage() {
  const { isConnected, lastEvent, subscribeToOperations } = useSocket();
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [data, setData] = useState<DashboardMetricsState>({
    ordersTodayCount: 0,
    ordersTodayVolume: 0,
    totalOrdersCount: 0,
    activeProductionCount: 0,
    printingCount: 0,
    finishingCount: 0,
    slaRiskCount: 0,
    qcRejectionsCount: 0,
    readyToDispatchCount: 0,
  });

  const [rawOrders, setRawOrders] = useState<any[]>([]);
  const [telemetry, setTelemetry] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('7D');
  const [metricView, setMetricView] = useState<MetricViewFilter>('REVENUE');
  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);

  const periodDays = timeRange === '30D' ? 30 : timeRange === 'TODAY' ? 1 : 7;

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [oeMetrics, boardData, ordersData, execTelemetry] = await Promise.allSettled([
        api.getOperationsDashboard(),
        api.getProductionBoard(),
        api.getOrders({ limit: 100 }),
        api.getExecutiveTelemetry(periodDays),
      ]);

      const allRejected =
        oeMetrics.status === 'rejected' &&
        boardData.status === 'rejected' &&
        ordersData.status === 'rejected' &&
        execTelemetry.status === 'rejected';

      if (allRejected) {
        const reason = (ordersData as PromiseRejectedResult).reason;
        setErrorMsg(reason?.message || 'Unable to connect to production API.');
      }

      const oe = oeMetrics.status === 'fulfilled' ? oeMetrics.value : null;
      const board = boardData.status === 'fulfilled' ? boardData.value : null;
      const ordersRes = ordersData.status === 'fulfilled' ? ordersData.value : null;
      const exec = execTelemetry.status === 'fulfilled' ? execTelemetry.value : null;
      setTelemetry(exec);

      const ordersList = Array.isArray(ordersRes?.data) ? ordersRes.data : [];
      setRawOrders(ordersList);

      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const todayOrders = ordersList.filter((o: any) => new Date(o.createdAt) >= startOfToday);
      const ordersTodayCount = todayOrders.length;
      const ordersTodayVolume = todayOrders.reduce(
        (acc: number, o: any) => acc + (Number(o.totalAmount) || 0),
        0
      );
      const totalOrdersCount = ordersRes?.meta?.total ?? ordersList.length;

      const printingCount = board?.metrics?.printing ?? oe?.statusBreakdown?.PRINTING ?? 0;
      const finishingCount = board?.metrics?.finishing ?? oe?.statusBreakdown?.FINISHING ?? 0;
      const activeProductionCount =
        (oe?.productionPending ?? 0) > 0
          ? oe.productionPending
          : board?.metrics?.activeJobs ?? printingCount + finishingCount;

      const slaRiskCount = oe?.atRiskOverdue ?? 0;
      const qcRejectionsCount = oe?.qcPending ?? board?.metrics?.finalQc ?? 0;
      const readyToDispatchCount = oe?.dispatchReady ?? board?.metrics?.readyForDispatch ?? 0;

      setData({
        ordersTodayCount,
        ordersTodayVolume,
        totalOrdersCount,
        activeProductionCount,
        printingCount,
        finishingCount,
        slaRiskCount,
        qcRejectionsCount,
        readyToDispatchCount,
      });
    } catch (err: any) {
      console.error('Failed to load dynamic admin dashboard data:', err);
      setErrorMsg(err?.message || 'Failed to load executive telemetry.');
    } finally {
      setIsLoading(false);
    }
  }, [periodDays]);

  useEffect(() => {
    fetchDashboardData();
    subscribeToOperations();
  }, [fetchDashboardData, subscribeToOperations]);

  useEffect(() => {
    if (lastEvent) {
      fetchDashboardData();
    }
  }, [lastEvent, fetchDashboardData]);

  // Dynamic Trend Dataset for Chart 1 (Pure PostgreSQL order records; 0 when DB empty)
  const chartPoints = useMemo(() => {
    const daysCount = timeRange === '30D' ? 30 : timeRange === '7D' ? 7 : 8;
    const result: Array<{ label: string; date: string; revenue: number; orders: number }> = [];

    if (timeRange === 'TODAY') {
      const now = new Date();
      const todayPrefix = now.toISOString().slice(0, 10);
      const todayOrders = rawOrders.filter(
        (o) => o.createdAt && String(o.createdAt).startsWith(todayPrefix) && o.status !== 'CANCELLED',
      );
      const windows = [
        { label: '08:00', startHr: 0, endHr: 9 },
        { label: '10:00', startHr: 9, endHr: 11 },
        { label: '12:00', startHr: 11, endHr: 13 },
        { label: '14:00', startHr: 13, endHr: 15 },
        { label: '16:00', startHr: 15, endHr: 17 },
        { label: '18:00', startHr: 17, endHr: 19 },
        { label: '20:00', startHr: 19, endHr: 21 },
        { label: '22:00', startHr: 21, endHr: 24 },
      ];
      windows.forEach((win) => {
        const matched = todayOrders.filter((o) => {
          const hr = new Date(o.createdAt).getHours();
          return hr >= win.startHr && hr < win.endHr;
        });
        result.push({
          label: win.label,
          date: `Today, ${win.label}`,
          revenue: matched.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0),
          orders: matched.length,
        });
      });
    } else {
      const now = new Date();
      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const dateStr = d.toISOString().slice(0, 10);
        const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });

        const matched = rawOrders.filter(
          (o) => o.createdAt && String(o.createdAt).startsWith(dateStr) && o.status !== 'CANCELLED',
        );
        const actualRev = matched.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);
        const actualCount = matched.length;

        result.push({
          label: daysCount > 10 ? d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : dayLabel.split(',')[0],
          date: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
          revenue: actualRev,
          orders: actualCount,
        });
      }
    }

    return result;
  }, [rawOrders, timeRange]);

  // SVG Area Chart Coordinate Calculations
  const { svgAreaPath, svgLinePath, plottedCoordinates, maxMetricValue } = useMemo(() => {
    const width = 640;
    const height = 180;
    const paddingX = 24;
    const paddingTop = 20;
    const paddingBottom = 28;

    const values = chartPoints.map((p) => (metricView === 'REVENUE' ? p.revenue : p.orders));
    const maxVal = Math.max(...values, metricView === 'REVENUE' ? 50000 : 10);
    const minVal = 0;

    const plotted = chartPoints.map((point, index) => {
      const val = metricView === 'REVENUE' ? point.revenue : point.orders;
      const x = paddingX + (index * (width - paddingX * 2)) / Math.max(1, chartPoints.length - 1);
      const y = paddingTop + (1 - (val - minVal) / (maxVal - minVal || 1)) * (height - paddingTop - paddingBottom);
      return { x, y, point, value: val };
    });

    if (plotted.length === 0) {
      return { svgAreaPath: '', svgLinePath: '', plottedCoordinates: [], maxMetricValue: 0 };
    }

    // Generate smooth bezier curve path
    let lineD = `M ${plotted[0].x} ${plotted[0].y}`;
    for (let i = 0; i < plotted.length - 1; i++) {
      const p0 = plotted[i === 0 ? 0 : i - 1];
      const p1 = plotted[i];
      const p2 = plotted[i + 1];
      const p3 = plotted[i + 2] || p2;

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      lineD += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }

    const firstX = plotted[0].x;
    const lastX = plotted[plotted.length - 1].x;
    const bottomY = height - paddingBottom;
    const areaD = `${lineD} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;

    return {
      svgAreaPath: areaD,
      svgLinePath: lineD,
      plottedCoordinates: plotted,
      maxMetricValue: maxVal,
    };
  }, [chartPoints, metricView]);

  // Stage Distribution for Chart 2 (Donut Pipeline — pure count from orders)
  const stageDistribution = useMemo(() => {
    let prepress = 0;
    let printing = 0;
    let finishing = 0;
    let qc = 0;
    let dispatch = 0;

    rawOrders.forEach((o) => {
      const st = (o.status || '').toUpperCase();
      if (st === 'CANCELLED') return;
      if (['ORDER_CREATED', 'PAYMENT_PENDING', 'PAYMENT_CONFIRMED', 'DESIGN_REQUIRED', 'ARTWORK_REVIEW', 'ORDER_REVIEW', 'CUSTOMER_APPROVAL_REQUIRED'].includes(st)) {
        prepress++;
      } else if (['PRINTING', 'PRODUCTION_QUEUE', 'PRE_PRODUCTION_QC', 'ARTWORK_APPROVED'].includes(st)) {
        printing++;
      } else if (['FINISHING'].includes(st)) {
        finishing++;
      } else if (['QUALITY_CHECK'].includes(st)) {
        qc++;
      } else if (['PACKING', 'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(st)) {
        dispatch++;
      }
    });

    const total = prepress + printing + finishing + qc + dispatch;

    return [
      { name: 'Prepress & Artwork', count: prepress, color: '#0284C7', percentage: total > 0 ? Math.round((prepress / total) * 100) : 0, link: '/prepress/artwork' },
      { name: 'Press Printing', count: printing, color: '#F59E0B', percentage: total > 0 ? Math.round((printing / total) * 100) : 0, link: '/production/queue' },
      { name: 'Finishing & Die-Cut', count: finishing, color: '#8B5CF6', percentage: total > 0 ? Math.round((finishing / total) * 100) : 0, link: '/production/queue' },
      { name: 'Quality Inspection', count: qc, color: '#6366F1', percentage: total > 0 ? Math.round((qc / total) * 100) : 0, link: '/qc/inspection' },
      { name: 'Packing & Dispatch', count: dispatch, color: '#10B981', percentage: total > 0 ? Math.round((dispatch / total) * 100) : 0, link: '/dispatch/manifest' },
    ];
  }, [rawOrders]);

  const totalPeriodRevenue = chartPoints.reduce((sum, p) => sum + p.revenue, 0);
  const totalPeriodOrders = chartPoints.reduce((sum, p) => sum + p.orders, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6">
      {/* 1. ERP Control Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 border-b border-slate-200/90 pb-4 sm:pb-5 bg-white p-4 sm:p-5 rounded-xl border shadow-xs">
        <div>
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1 sm:mb-1.5 flex-wrap">
            <span className="bg-[#F4C41C] text-slate-950 text-[9.5px] sm:text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-[#E0B212]/40 shadow-xs">
              EXECUTIVE TELEMETRY
            </span>
            <span className="text-[11px] sm:text-[12px] font-mono text-slate-500 font-medium">
              SHOP-FLOOR OPERATING SYSTEM
            </span>
            {isConnected && (
              <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                LIVE
              </span>
            )}
          </div>
          <h1 className="text-[20px] xs:text-[22px] sm:text-[28px] font-bold text-slate-900 tracking-tight leading-tight">
            Operational Overview & Production Intelligence
          </h1>
          <p className="text-[12.5px] sm:text-[14px] text-slate-500 mt-1 leading-normal line-clamp-2 sm:line-clamp-none">
            Real-time shop-floor throughput, order distribution across 5 gates, and department utilization.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto mt-1 sm:mt-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => fetchDashboardData()}
            disabled={isLoading}
            className="flex items-center justify-center gap-1.5 h-9 sm:h-10 px-3 text-xs sm:text-[13px] font-semibold shrink-0 cursor-pointer"
            title="Refresh plant telemetry"
          >
            <RefreshCw className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isLoading ? 'animate-spin text-slate-600' : 'text-slate-500'}`} />
            <span>Refresh</span>
          </Button>

          <Link href="/sales/orders" className="flex-1 sm:flex-initial">
            <Button variant="primary" size="md" className="w-full justify-center h-9 sm:h-10 px-3.5 text-xs sm:text-[13px] font-bold cursor-pointer">
              <span>Master Orders Stream</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 ml-1" />
            </Button>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-800 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <Button variant="outline" size="xs" onClick={() => fetchDashboardData()}>
            Retry
          </Button>
        </div>
      )}

      {/* 2. Top 5 Manufacturing Health Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        {/* Card 1: Orders Today */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3 sm:p-4 shadow-card">
          <span className="text-[10px] sm:text-[11px] font-mono uppercase font-semibold text-slate-500 block truncate">
            ORDERS TODAY
          </span>
          <span className="text-[22px] sm:text-[28px] font-bold text-slate-900 mt-1 block tabular-nums leading-tight">
            {isLoading ? '—' : data.ordersTodayCount}
          </span>
          <span className="text-[10.5px] sm:text-[11px] text-slate-500 font-mono mt-0.5 block truncate">
            {isLoading
              ? 'Loading revenue...'
              : data.ordersTodayCount > 0
                ? `${formatCurrency(data.ordersTodayVolume)} Gross Volume`
                : `${data.totalOrdersCount} Total In System`}
          </span>
        </div>

        {/* Card 2: Active Production */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-3 sm:p-4 shadow-card">
          <span className="text-[10px] sm:text-[11px] font-mono uppercase font-semibold text-slate-500 block truncate">
            ACTIVE PRODUCTION
          </span>
          <span className="text-[22px] sm:text-[28px] font-bold text-slate-900 mt-1 block tabular-nums leading-tight">
            {isLoading ? '—' : data.activeProductionCount}
          </span>
          <span className="text-[10.5px] sm:text-[11px] text-slate-500 font-mono mt-0.5 block truncate">
            {isLoading
              ? 'Syncing shop floor...'
              : data.activeProductionCount > 0
                ? `${data.printingCount} Print • ${data.finishingCount} Finish`
                : 'All Queues Current'}
          </span>
        </div>

        {/* Card 3: SLA Risk (<12H) */}
        <div
          className={`rounded-xl p-3 sm:p-4 shadow-card border ${
            data.slaRiskCount > 0
              ? 'bg-amber-50/70 border-amber-300'
              : 'bg-white border-slate-200/90'
          }`}
        >
          <span
            className={`text-[10px] sm:text-[11px] font-mono uppercase block truncate ${
              data.slaRiskCount > 0 ? 'font-semibold text-amber-900' : 'font-semibold text-slate-500'
            }`}
          >
            SLA RISK (&lt;12H)
          </span>
          <span
            className={`text-[22px] sm:text-[28px] font-bold mt-1 block tabular-nums leading-tight ${
              data.slaRiskCount > 0 ? 'text-amber-950' : 'text-slate-900'
            }`}
          >
            {isLoading ? '—' : data.slaRiskCount}
          </span>
          <span
            className={`text-[10.5px] sm:text-[11px] font-medium mt-0.5 block truncate ${
              data.slaRiskCount > 0 ? 'text-amber-800' : 'text-slate-500'
            }`}
          >
            {isLoading ? 'Checking SLAs...' : data.slaRiskCount > 0 ? 'Approaching Cutoff' : 'Deliveries On Track'}
          </span>
        </div>

        {/* Card 4: QC Rejections / Pending Gates */}
        <div
          className={`rounded-xl p-3 sm:p-4 shadow-card border ${
            data.qcRejectionsCount > 0
              ? 'bg-rose-50/70 border-rose-300'
              : 'bg-white border-slate-200/90'
          }`}
        >
          <span
            className={`text-[10px] sm:text-[11px] font-mono uppercase block truncate ${
              data.qcRejectionsCount > 0 ? 'font-semibold text-rose-900' : 'font-semibold text-slate-500'
            }`}
          >
            QC GATES & HOLDS
          </span>
          <span
            className={`text-[22px] sm:text-[28px] font-bold mt-1 block tabular-nums leading-tight ${
              data.qcRejectionsCount > 0 ? 'text-rose-950' : 'text-slate-900'
            }`}
          >
            {isLoading ? '—' : data.qcRejectionsCount}
          </span>
          <span
            className={`text-[10.5px] sm:text-[11px] font-medium mt-0.5 block truncate ${
              data.qcRejectionsCount > 0 ? 'text-rose-700' : 'text-slate-500'
            }`}
          >
            {isLoading ? 'Auditing quality...' : data.qcRejectionsCount > 0 ? 'Sign-Off Needed' : 'No Active Defect'}
          </span>
        </div>

        {/* Card 5: Ready to Dispatch */}
        <div className="col-span-2 sm:col-span-1 bg-white border border-slate-200/90 rounded-xl p-3 sm:p-4 shadow-card flex sm:block items-center justify-between">
          <div>
            <span className="text-[10px] sm:text-[11px] font-mono uppercase font-semibold text-slate-500 block">
              READY TO DISPATCH
            </span>
            <span className="text-[10.5px] sm:text-[11px] text-slate-500 font-mono mt-0.5 block">
              {isLoading
                ? 'Checking manifests...'
                : data.readyToDispatchCount > 0
                  ? `${data.readyToDispatchCount} Manifests Prepared`
                  : 'Awaiting Pack Station'}
            </span>
          </div>
          <span className="text-[22px] sm:text-[28px] font-bold text-slate-900 mt-0 sm:mt-1 block tabular-nums leading-tight">
            {isLoading ? '—' : data.readyToDispatchCount}
          </span>
        </div>
      </div>

      {/* 3. REPLACED CHART GROUP: Dynamic Commercial & Shop-Floor Visual Analytics */}
      <div className="space-y-4 sm:space-y-6">
        {/* Chart Control Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/90 shadow-2xs">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-amber-100/80 rounded-lg text-amber-900 border border-amber-300">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[14px] sm:text-[15px] font-bold text-slate-900 leading-tight">
                Production Velocity & Gate Intelligence
              </h2>
              <p className="text-[11px] sm:text-[12px] text-slate-500 font-medium">
                Live output analytics, quality gate distribution, and workload balances
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Metric Mode Toggle */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMetricView('REVENUE')}
                className={`px-3 py-1 rounded-md transition ${
                  metricView === 'REVENUE'
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Revenue (₹)
              </button>
              <button
                type="button"
                onClick={() => setMetricView('ORDERS')}
                className={`px-3 py-1 rounded-md transition ${
                  metricView === 'ORDERS'
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Order Volume
              </button>
            </div>

            {/* Time Window Selector */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-semibold">
              {(['7D', '30D', 'TODAY'] as TimeRangeFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTimeRange(tab)}
                  className={`px-2.5 py-1 rounded-md transition ${
                    timeRange === tab
                      ? 'bg-slate-900 text-[#F4C41C] shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === '7D' ? '7 Days' : tab === '30D' ? '30 Days' : 'Today'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Top Chart Row: Line/Area Curve (7 cols) + Pipeline Donut (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* Chart Card 1: Production Velocity & Revenue Trend */}
          <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-card space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3 gap-2">
              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400 tracking-wider">
                  {metricView === 'REVENUE' ? 'GROSS REVENUE VELOCITY' : 'COMPLETED ORDER OUTPUT'}
                </span>
                <div className="flex items-baseline gap-2.5 mt-0.5">
                  <span className="text-[22px] sm:text-[26px] font-extrabold text-slate-900 font-mono tracking-tight tabular-nums">
                    {metricView === 'REVENUE' ? formatCurrency(totalPeriodRevenue) : `${totalPeriodOrders} Orders`}
                  </span>
                  {telemetry?.revenueGrowthPercent !== null && telemetry?.revenueGrowthPercent !== undefined ? (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        telemetry.revenueGrowthPercent >= 0
                          ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                          : 'text-rose-800 bg-rose-50 border-rose-200'
                      }`}
                    >
                      <TrendingUp className="h-3 w-3" />
                      {telemetry.revenueGrowthPercent >= 0 ? `+${telemetry.revenueGrowthPercent}%` : `${telemetry.revenueGrowthPercent}%`} vs prior
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                      Growth: N/A
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-mono text-slate-400 block uppercase">PEAK THROUGHPUT</span>
                <span className="text-xs font-bold font-mono text-slate-800">
                  {metricView === 'REVENUE'
                    ? formatCurrency(maxMetricValue)
                    : `${maxMetricValue} jobs/day`}
                </span>
              </div>
            </div>

            {/* Responsive SVG Area Chart */}
            <div className="relative w-full pt-1">
              <svg
                viewBox="0 0 640 180"
                className="w-full h-44 sm:h-48 overflow-visible select-none"
              >
                <defs>
                  <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Guide Lines */}
                <line x1="24" y1="20" x2="616" y2="20" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="24" y1="80" x2="616" y2="80" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="24" y1="140" x2="616" y2="140" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="24" y1="152" x2="616" y2="152" stroke="#E2E8F0" strokeWidth="1.2" />

                {/* Shaded Area Fill */}
                {svgAreaPath && (
                  <path d={svgAreaPath} fill="url(#areaGradient)" className="transition-all duration-300" />
                )}

                {/* Primary Trend Line */}
                {svgLinePath && (
                  <path
                    d={svgLinePath}
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="drop-shadow-xs"
                  />
                )}

                {/* Data Points */}
                {plottedCoordinates.map((coord, idx) => {
                  const isHovered = hoveredPointIndex === idx;
                  return (
                    <g key={idx}>
                      <circle
                        cx={coord.x}
                        cy={coord.y}
                        r={isHovered ? 6 : 4}
                        fill="#FFFFFF"
                        stroke="#D97706"
                        strokeWidth={isHovered ? 3 : 2}
                        className="cursor-pointer transition-all duration-150"
                        onMouseEnter={() => setHoveredPointIndex(idx)}
                        onMouseLeave={() => setHoveredPointIndex(null)}
                      />
                      {/* X-axis Label */}
                      <text
                        x={coord.x}
                        y={172}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={500}
                        fill="#64748B"
                        className="font-mono select-none"
                      >
                        {coord.point.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Tooltip Hover Overlay */}
              {hoveredPointIndex !== null && plottedCoordinates[hoveredPointIndex] && (
                <div
                  className="absolute -top-3 z-20 pointer-events-none transform -translate-x-1/2 bg-slate-900 text-white px-3 py-1.5 rounded-lg shadow-xl border border-slate-800 text-xs font-mono"
                  style={{
                    left: `${(plottedCoordinates[hoveredPointIndex].x / 640) * 100}%`,
                  }}
                >
                  <div className="text-[10px] text-amber-400 font-bold">
                    {plottedCoordinates[hoveredPointIndex].point.date}
                  </div>
                  <div className="font-bold">
                    {formatCurrency(plottedCoordinates[hoveredPointIndex].point.revenue)}
                  </div>
                  <div className="text-[10px] text-slate-300">
                    {plottedCoordinates[hoveredPointIndex].point.orders} jobs processed
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Chart Card 2: 5-Gate Workflow Pipeline Donut */}
          <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-[14px] sm:text-[15px] font-bold text-slate-900 flex items-center gap-2">
                <PieChart className="h-4 w-4 text-slate-700" />
                <span>5-Gate Pipeline Distribution</span>
              </h3>
              <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                LIVE STAGES
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 pt-1">
              {/* Donut Ring Visualizer */}
              <div className="relative shrink-0 flex items-center justify-center">
                <svg width="140" height="140" viewBox="0 0 140 140" className="transform -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r="52"
                    fill="transparent"
                    stroke="#F1F5F9"
                    strokeWidth="16"
                  />
                  {stageDistribution.map((item, idx) => {
                    const radius = 52;
                    const circumference = 2 * Math.PI * radius;
                    const strokeDasharray = `${(item.percentage / 100) * circumference} ${circumference}`;
                    let accumulated = 0;
                    for (let j = 0; j < idx; j++) {
                      accumulated += (stageDistribution[j].percentage / 100) * circumference;
                    }
                    const strokeDashoffset = -accumulated;

                    return (
                      <circle
                        key={item.name}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="transparent"
                        stroke={item.color}
                        strokeWidth="16"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-300 hover:opacity-85"
                      />
                    );
                  })}
                </svg>

                {/* Donut Center Label */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-xl font-black text-slate-900 font-mono leading-none">
                    {data.activeProductionCount + data.qcRejectionsCount + data.readyToDispatchCount}
                  </span>
                  <span className="text-[9px] font-mono uppercase font-bold text-slate-400 mt-0.5">
                    Active Jobs
                  </span>
                </div>
              </div>

              {/* Stage Legend & Deep Links */}
              <div className="space-y-2 flex-1 w-full text-xs">
                {stageDistribution.map((stage) => (
                  <Link
                    key={stage.name}
                    href={stage.link}
                    className="flex items-center justify-between p-1.5 rounded-lg hover:bg-slate-50 transition group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: stage.color }} />
                      <span className="font-semibold text-slate-800 truncate group-hover:text-slate-950">
                        {stage.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-mono shrink-0">
                      <span className="text-[11px] text-slate-500 font-medium">
                        {stage.count} jobs
                      </span>
                      <span className="font-bold text-slate-900 bg-slate-100 px-1.5 py-0.2 rounded text-[10px]">
                        {stage.percentage}%
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Chart Row: Workload Capacity Matrix (6 cols) + SLA Performance (6 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Card 3: Department Capacity & Workload Balance */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Printer className="h-4 w-4 text-slate-700" />
                <h3 className="text-[14px] sm:text-[15px] font-bold text-slate-900">
                  Shop-Floor Line Utilization & Capacity
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {(telemetry?.machines?.length || 0) > 0 ? `${telemetry.machines.length} ACTIVE PRESSES` : 'NO MACHINES'}
              </span>
            </div>

            {isLoading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading machine work centers...</div>
            ) : !telemetry?.machines || telemetry.machines.length === 0 ? (
              <div className="py-8 px-4 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-1.5">
                <Printer className="h-7 w-7 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">No machines configured</p>
                <p className="text-[11px] text-slate-500">
                  Configure active presses in Shop Floor Work Centers to monitor real-time job card utilization.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {telemetry.machines.map((m: any) => (
                  <div key={m.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{m.name} ({m.type})</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        <strong className="text-slate-900 font-bold">{m.activeJobs}</strong> active jobs • {m.hourlyCapacity}/hr cap
                      </span>
                    </div>

                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden flex items-center">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          m.status === 'RUNNING' ? 'bg-amber-500' : m.status === 'QUEUED' ? 'bg-blue-600' : 'bg-slate-300'
                        }`}
                        style={{ width: `${m.loadPercent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 4: Quality & Delivery Turnaround SLA Scorecard */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-slate-700" />
                <h3 className="text-[14px] sm:text-[15px] font-bold text-slate-900">
                  Plant Quality & SLA Fulfillment Benchmarks
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                POSTGRES TELEMETRY
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1">
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400 block">
                  FIRST-PASS PREFLIGHT YIELD
                </span>
                <div className="text-xl font-black text-slate-900 font-mono">
                  {telemetry?.benchmarks?.preflightPassRate !== null && telemetry?.benchmarks?.preflightPassRate !== undefined
                    ? `${telemetry.benchmarks.preflightPassRate}%`
                    : 'N/A'}
                </div>
                <p className="text-[10px] text-slate-500 font-medium">
                  {telemetry?.benchmarks?.preflightTotal > 0
                    ? `${telemetry.benchmarks.preflightTotal} prepress audits`
                    : 'No measurable records'}
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1">
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400 block">
                  ON-TIME DISPATCH SLA
                </span>
                <div className="text-xl font-black text-slate-900 font-mono">
                  {telemetry?.benchmarks?.dispatchSlaCompliance !== null && telemetry?.benchmarks?.dispatchSlaCompliance !== undefined
                    ? `${telemetry.benchmarks.dispatchSlaCompliance}%`
                    : 'N/A'}
                </div>
                <p className="text-[10px] text-slate-500 font-medium">
                  {telemetry?.benchmarks?.slaOrderTotal > 0
                    ? `${telemetry.benchmarks.slaOrderTotal} tracked orders`
                    : 'No measurable records'}
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1">
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400 block">
                  AVG MANIFEST TURNAROUND
                </span>
                <div className="text-xl font-black text-slate-900 font-mono">
                  {telemetry?.benchmarks?.avgTurnaroundHours !== null && telemetry?.benchmarks?.avgTurnaroundHours !== undefined
                    ? `${telemetry.benchmarks.avgTurnaroundHours} Hrs`
                    : 'N/A'}
                </div>
                <p className="text-[10px] text-slate-500 font-medium">
                  {telemetry?.benchmarks?.dispatchedTotal > 0
                    ? `${telemetry.benchmarks.dispatchedTotal} dispatched orders`
                    : 'No dispatched orders yet'}
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1">
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400 block">
                  ZERO-DEFECT QC PASS RATE
                </span>
                <div className="text-xl font-black text-slate-900 font-mono">
                  {telemetry?.benchmarks?.finalQcPassRate !== null && telemetry?.benchmarks?.finalQcPassRate !== undefined
                    ? `${telemetry.benchmarks.finalQcPassRate}%`
                    : 'N/A'}
                </div>
                <p className="text-[10px] text-slate-500 font-medium">
                  {telemetry?.benchmarks?.finalQcTotal > 0
                    ? `${telemetry.benchmarks.finalQcTotal} final QC inspections`
                    : 'No QC inspections yet'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
