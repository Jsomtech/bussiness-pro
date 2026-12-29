'use client';

import { useState } from 'react';
import { FileSpreadsheet, FileText, Download } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';
import type { SupportedLocale } from '@/i18n';
import type { BranchSummary } from '@/lib/auth/context';

export function BulkExportPanel({
  locale,
  categories,
  suppliers,
  branches,
}: {
  locale: SupportedLocale;
  categories: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  branches: BranchSummary[];
}) {
  const isSo = locale === 'so';
  const [categoryId, setCategoryId] = useState('all');
  const [supplierId, setSupplierId] = useState('all');
  const [stockStatus, setStockStatus] = useState('all');
  const [productStatus, setProductStatus] = useState('all');
  const [branchId, setBranchId] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const buildUrl = (format: 'xlsx' | 'csv' | 'docx') => {
    const params = new URLSearchParams({
      format,
      categoryId,
      supplierId,
      stockStatus,
      productStatus,
      branchId,
    });
    if (dateFrom) params.set('from', dateFrom);
    if (dateTo) params.set('to', dateTo);
    return `/api/products/export?${params.toString()}`;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isSo
            ? 'Kala Saar Xogta Ka Hor Dhoofinta (Export Filters)'
            : 'Filter Products Before Bulk Export'}
        </CardTitle>
        <CardDescription>
          {isSo
            ? 'Xogta la dhoofiyo waxaa ku jira qiimaha kartoonka, darzanka, xabbadda, qiimaha iibinta, iyo xadka ugu yar (Min Price).'
            : 'Exported Excel, CSV, and Word files include exact landed costs, pricing strategy, minimum selling prices, and stock quantities.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            label={isSo ? 'Qaybta Alaabta' : 'Product Category'}
          >
            <option value="all">{isSo ? 'Dhammaan Qaybaha' : 'All Categories'}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            label={isSo ? 'Alaab-qeybiyaha' : 'Supplier'}
          >
            <option value="all">{isSo ? 'Dhammaan Alaab-qeybiyeyaasha' : 'All Suppliers'}</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>

          <Select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            label={isSo ? 'Laanta' : 'Branch'}
          >
            <option value="all">{isSo ? 'Dhammaan Laamaha' : 'All Authorized Branches'}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.code})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <Select
            value={stockStatus}
            onChange={(e) => setStockStatus(e.target.value)}
            label={isSo ? 'Xaaladda Kaydka' : 'Stock Status'}
          >
            <option value="all">{isSo ? 'Dhammaan' : 'All Stock Levels'}</option>
            <option value="in_stock">{isSo ? 'Kayd Leh (In Stock)' : 'In Stock'}</option>
            <option value="low_stock">{isSo ? 'Gabaabsi (Low Stock)' : 'Low Stock'}</option>
            <option value="out_of_stock">{isSo ? 'Dhammaaday (Out of Stock)' : 'Out of Stock'}</option>
          </Select>

          <Select
            value={productStatus}
            onChange={(e) => setProductStatus(e.target.value)}
            label={isSo ? 'Xaaladda Alaabta' : 'Product Status'}
          >
            <option value="all">{isSo ? 'Dhammaan' : 'All Statuses'}</option>
            <option value="active">{isSo ? 'Shaqeynaya (Active)' : 'Active'}</option>
            <option value="archived">{isSo ? 'La Kaydiyay (Archived)' : 'Archived'}</option>
          </Select>

          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            label={isSo ? 'Taariikhda Iibsiga (Laga Bilaabo)' : 'Purchase Date From'}
          />

          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            label={isSo ? 'Taariikhda Iibsiga (Ilaa)' : 'Purchase Date To'}
          />
        </div>

        <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
          <a
            href={buildUrl('xlsx')}
            className={cn(buttonVariants({ variant: 'primary', size: 'md' }))}
          >
            <FileSpreadsheet className="h-4 w-4" />
            {isSo ? 'Dhoofi Excel (.xlsx)' : 'Export Excel (.xlsx)'}
            <Download className="h-3.5 w-3.5" />
          </a>

          <a
            href={buildUrl('csv')}
            className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}
          >
            <FileText className="h-4 w-4" />
            {isSo ? 'Dhoofi CSV (.csv)' : 'Export CSV (.csv)'}
            <Download className="h-3.5 w-3.5" />
          </a>

          <a
            href={buildUrl('docx')}
            className={cn(buttonVariants({ variant: 'outline', size: 'md' }))}
          >
            <FileText className="h-4 w-4" />
            {isSo ? 'Dhoofi Word (.docx)' : 'Export Word (.docx)'}
            <Download className="h-3.5 w-3.5" />
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
