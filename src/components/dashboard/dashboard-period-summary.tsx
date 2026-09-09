/**
 * DashboardPeriodSummary Component
 * تقرير احترافي للفترة الزمنية: جداول + انحرافات + رسوم بيانية + طباعة
 */

import { useMemo, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, LineChart, Line,
} from "recharts";
import { CHART_COLORS } from "./dashboard-charts";
import { classifyViolation, type ViolationClass } from "@/lib/violation-classification";

export interface PeriodOption {
  days: number;
  label: string;
}

export interface DashboardPeriodSummaryProps {
  periods: PeriodOption[];
  periodDays: string;
  setPeriodDays: (val: string) => void;
  periodStart: string;
  periodEnd: string;
  rows: any[];
  prevRows: any[];
}

const SEVERITIES = ["حرج", "عالي", "متوسط", "منخفض"];

const nameOf = (v: any) => v.employees?.name || v.employee_name || "غير محدد";
const typeOf = (v: any) => v.violation_types?.name || "غير محدد";
const deptOf = (v: any) => v.employees?.department || v.employee_department || "—";

function tally(list: any[], key: (v: any) => string) {
  const acc: Record<string, number> = {};
  list.forEach((v) => {
    const k = key(v) || "غير محدد";
    acc[k] = (acc[k] || 0) + 1;
  });
  return acc;
}

function pct(n: number, total: number) {
  return total ? `${((n / total) * 100).toFixed(1)}%` : "0%";
}

function devText(cur: number, prev: number) {
  const diff = cur - prev;
  if (prev === 0) return diff === 0 ? "—" : `+${diff} (جديد)`;
  const p = ((diff / prev) * 100).toFixed(0);
  return `${diff > 0 ? "+" : ""}${diff} (${diff > 0 ? "+" : ""}${p}%)`;
}

function devClass(cur: number, prev: number) {
  const diff = cur - prev;
  if (diff > 0) return "text-red-600";
  if (diff < 0) return "text-emerald-600";
  return "text-muted-foreground";
}

export function DashboardPeriodSummary({
  periods,
  periodDays,
  setPeriodDays,
  periodStart,
  periodEnd,
  rows,
  prevRows,
}: DashboardPeriodSummaryProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const total = rows.length;
  const prevTotal = prevRows.length;

  const byClass = useMemo(() => tally(rows, (v) => classifyViolation(v)), [rows]);
  const prevByClass = useMemo(() => tally(prevRows, (v) => classifyViolation(v)), [prevRows]);
  const classRows: { name: ViolationClass; cur: number; prev: number }[] = (
    ["سلامة الغذاء", "الجودة"] as ViolationClass[]
  ).map((c) => ({ name: c, cur: byClass[c] || 0, prev: prevByClass[c] || 0 }));

  const bySeverity = useMemo(() => tally(rows, (v) => v.severity || "غير محدد"), [rows]);
  const prevBySeverity = useMemo(() => tally(prevRows, (v) => v.severity || "غير محدد"), [prevRows]);

  const typeRows = useMemo(() => {
    const cur = tally(rows, typeOf);
    const prev = tally(prevRows, typeOf);
    return Object.entries(cur)
      .map(([name, count]) => ({ name, count, prev: prev[name] || 0 }))
      .sort((a, b) => b.count - a.count);
  }, [rows, prevRows]);

  const empRows = useMemo(() => {
    const acc: Record<string, { name: string; dept: string; total: number; fs: number; q: number }> = {};
    rows.forEach((v) => {
      const n = nameOf(v);
      if (!acc[n]) acc[n] = { name: n, dept: deptOf(v), total: 0, fs: 0, q: 0 };
      acc[n].total += 1;
      if (classifyViolation(v) === "سلامة الغذاء") acc[n].fs += 1;
      else acc[n].q += 1;
    });
    return Object.values(acc).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [rows]);

  const trendData = useMemo(() => {
    const buckets: Record<string, number> = {};
    rows.forEach((v) => {
      const d = String(v.violation_date || "").slice(0, 10);
      if (!d) return;
      buckets[d] = (buckets[d] || 0) + 1;
    });
    return Object.entries(buckets)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, value]) => ({ name, value }));
  }, [rows]);

  const classChart = classRows.map((c) => ({ name: c.name, value: c.cur }));
  const typeChart = typeRows.slice(0, 8).map((t) => ({ name: t.name, value: t.count }));

  const handlePrint = () => {
    const svgs = Array.from(containerRef.current?.querySelectorAll("svg.recharts-surface") || [])
      .map((s) => `<div class="chart">${(s as SVGElement).outerHTML}</div>`)
      .join("");

    const rowsHtml = (arr: string[][]) => arr.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("");

    const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<title>تقرير الفترة الزمنية</title>
<style>
 body{font-family:"Cairo","Segoe UI",Tahoma,sans-serif;padding:16px;color:#0f172a;direction:rtl}
 h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:16px 0 6px}
 .meta{font-size:11px;color:#475569;margin-bottom:8px}
 table{width:100%;border-collapse:collapse;font-size:11px;margin-bottom:8px}
 th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:right}
 th{background:#e2e8f0}
 .kpis{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}
 .kpi{border:1px solid #cbd5e1;border-radius:6px;padding:6px 10px;font-size:11px}
 .kpi b{display:block;font-size:16px}
 .charts{display:flex;flex-wrap:wrap;gap:8px}
 .chart{border:1px solid #e2e8f0;border-radius:6px;padding:4px}
 @page{size:A4;margin:10mm}
</style></head><body>
<h1>تقرير المخالفات حسب الفترة الزمنية</h1>
<div class="meta">من ${periodStart} إلى ${periodEnd} — إجمالي ${total} مخالفة (الفترة السابقة: ${prevTotal}، الانحراف: ${devText(total, prevTotal)})</div>
<div class="kpis">
 ${classRows.map((c) => `<div class="kpi">${c.name}<b>${c.cur}</b>${pct(c.cur, total)} — انحراف ${devText(c.cur, c.prev)}</div>`).join("")}
</div>
<h2>التصنيف حسب شدة الخطورة</h2>
<table><thead><tr><th>الخطورة</th><th>التصنيف</th><th>العدد</th><th>النسبة</th><th>الانحراف</th></tr></thead>
<tbody>${rowsHtml(SEVERITIES.map((s) => [
  s,
  s === "حرج" || s === "عالي" ? "سلامة الغذاء" : "الجودة",
  String(bySeverity[s] || 0),
  pct(bySeverity[s] || 0, total),
  devText(bySeverity[s] || 0, prevBySeverity[s] || 0),
]))}</tbody></table>
<h2>أنواع المخالفات</h2>
<table><thead><tr><th>النوع</th><th>العدد</th><th>النسبة</th><th>الفترة السابقة</th><th>الانحراف</th></tr></thead>
<tbody>${rowsHtml(typeRows.map((t) => [t.name, String(t.count), pct(t.count, total), String(t.prev), devText(t.count, t.prev)]))}</tbody></table>
<h2>أكثر العمال مخالفة</h2>
<table><thead><tr><th>الاسم</th><th>القسم</th><th>سلامة الغذاء</th><th>الجودة</th><th>الإجمالي</th></tr></thead>
<tbody>${rowsHtml(empRows.map((e) => [e.name, e.dept, String(e.fs), String(e.q), String(e.total)]))}</tbody></table>
<h2>الرسوم البيانية</h2>
<div class="charts">${svgs}</div>
<script>window.onload=function(){setTimeout(function(){window.print()},600)}<\/script>
</body></html>`;

    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html);
    w.document.close();
  };

  return (
    <Card ref={containerRef}>
      <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">تقرير الفترة الزمنية</CardTitle>
        <Button size="sm" variant="outline" onClick={handlePrint} disabled={total === 0}>
          <Printer className="w-4 h-4 ml-1" /> طباعة التقرير
        </Button>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label className="text-xs">الفترة</Label>
            <Select value={periodDays} onValueChange={setPeriodDays}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.days} value={String(p.days)}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex items-end text-xs text-muted-foreground">
            من {periodStart} إلى {periodEnd} — {total} مخالفة • الفترة السابقة {prevTotal} •{" "}
            <span className={devClass(total, prevTotal)}>الانحراف {devText(total, prevTotal)}</span>
          </div>
        </div>

        {/* KPI classification cards */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border p-4">
            <div className="text-xs text-muted-foreground mb-1">إجمالي المخالفات</div>
            <div className="text-2xl font-bold">{total}</div>
            <div className={`text-xs mt-1 ${devClass(total, prevTotal)}`}>الانحراف {devText(total, prevTotal)}</div>
          </div>
          {classRows.map((c) => (
            <div key={c.name} className="rounded-lg border p-4">
              <div className="text-xs text-muted-foreground mb-1">{c.name}</div>
              <div className="text-2xl font-bold">{c.cur} <span className="text-sm font-normal text-muted-foreground">({pct(c.cur, total)})</span></div>
              <div className={`text-xs mt-1 ${devClass(c.cur, c.prev)}`}>الانحراف {devText(c.cur, c.prev)}</div>
            </div>
          ))}
        </div>

        {/* Severity table */}
        <div>
          <div className="text-sm font-semibold mb-2">التقسيم حسب شدة الخطورة</div>
          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">الخطورة</TableHead>
                  <TableHead className="text-right">التصنيف</TableHead>
                  <TableHead className="text-right">العدد</TableHead>
                  <TableHead className="text-right">النسبة</TableHead>
                  <TableHead className="text-right">الانحراف</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {SEVERITIES.map((s) => {
                  const cur = bySeverity[s] || 0;
                  const prev = prevBySeverity[s] || 0;
                  return (
                    <TableRow key={s}>
                      <TableCell className="font-medium">{s}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {s === "حرج" || s === "عالي" ? "سلامة الغذاء (Food Safety)" : "الجودة (Quality)"}
                      </TableCell>
                      <TableCell>{cur}</TableCell>
                      <TableCell>{pct(cur, total)}</TableCell>
                      <TableCell className={`text-xs ${devClass(cur, prev)}`}>{devText(cur, prev)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Types table */}
        <div>
          <div className="text-sm font-semibold mb-2">أنواع المخالفات خلال الفترة</div>
          <div className="rounded-lg border overflow-x-auto max-h-[320px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">نوع المخالفة</TableHead>
                  <TableHead className="text-right">العدد</TableHead>
                  <TableHead className="text-right">النسبة</TableHead>
                  <TableHead className="text-right">الفترة السابقة</TableHead>
                  <TableHead className="text-right">الانحراف</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typeRows.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">لا توجد بيانات</TableCell></TableRow>
                ) : typeRows.map((t) => (
                  <TableRow key={t.name}>
                    <TableCell className="font-medium break-words">{t.name}</TableCell>
                    <TableCell>{t.count}</TableCell>
                    <TableCell>{pct(t.count, total)}</TableCell>
                    <TableCell>{t.prev}</TableCell>
                    <TableCell className={`text-xs ${devClass(t.count, t.prev)}`}>{devText(t.count, t.prev)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Employees table */}
        <div>
          <div className="text-sm font-semibold mb-2">أكثر العمال مخالفة خلال الفترة</div>
          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">الاسم</TableHead>
                  <TableHead className="text-right">القسم</TableHead>
                  <TableHead className="text-right">سلامة الغذاء</TableHead>
                  <TableHead className="text-right">الجودة</TableHead>
                  <TableHead className="text-right">الإجمالي</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {empRows.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">لا توجد بيانات</TableCell></TableRow>
                ) : empRows.map((e) => (
                  <TableRow key={e.name}>
                    <TableCell className="font-medium break-words">{e.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground break-words">{e.dept}</TableCell>
                    <TableCell>{e.fs}</TableCell>
                    <TableCell>{e.q}</TableCell>
                    <TableCell className="font-semibold">{e.total}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border p-3 min-w-0">
            <div className="text-sm font-semibold mb-2">التصنيف (سلامة الغذاء / الجودة)</div>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={classChart} dataKey="value" nameKey="name" outerRadius="70%" label={({ value }) => value}>
                  {classChart.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? "oklch(0.55 0.2 25)" : "oklch(0.52 0.11 220)"} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-lg border p-3 min-w-0">
            <div className="text-sm font-semibold mb-2">أعلى أنواع المخالفات</div>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={typeChart} margin={{ top: 8, right: 8, left: 0, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.01 240)" />
                <XAxis dataKey="name" fontSize={10} angle={-30} textAnchor="end" height={60} interval={0} />
                <YAxis fontSize={11} allowDecimals={false} width={30} />
                <Tooltip />
                <Bar dataKey="value" name="عدد" radius={[6, 6, 0, 0]}>
                  {typeChart.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-lg border p-3 min-w-0 lg:col-span-2">
            <div className="text-sm font-semibold mb-2">تطور المخالفات خلال الفترة</div>
            {trendData.length === 0 ? (
              <div className="h-[220px] flex items-center justify-center text-sm text-muted-foreground">لا توجد بيانات</div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={trendData} margin={{ top: 8, right: 8, left: 0, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.01 240)" />
                  <XAxis dataKey="name" fontSize={10} angle={-30} textAnchor="end" height={50} minTickGap={8} />
                  <YAxis fontSize={11} allowDecimals={false} width={30} />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" name="عدد المخالفات" stroke="oklch(0.52 0.11 180)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
