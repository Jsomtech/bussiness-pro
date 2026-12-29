'use client';

import { useState, useTransition } from 'react';
import { MessageSquarePlus, BookOpen } from 'lucide-react';
import { createSupportTicketAction } from '@/actions/workspace';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils/format';
import type { SupportedLocale } from '@/i18n';

export function SupportCenter({
  locale,
  tickets,
}: {
  locale: SupportedLocale;
  tickets: {
    id: string;
    ticket_number: string;
    subject: string;
    category: string;
    priority: string;
    status: string;
    created_at: string;
  }[];
}) {
  const isSo = locale === 'so';
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<
    'billing' | 'technical' | 'inventory' | 'pos' | 'onboarding' | 'general'
  >('general');
  const [priority, setPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const guides = isSo
    ? [
        {
          title: 'Sida loo sameeyo Iibka POS & Deymaha',
          body: 'Tag qaybta POS, iskaani barcode ama dooro alaabta. Haddii macmiilku ku qaadanayo deyn ama qayb-bixin, dooro magaciisa kadibna dhammaystir iibka si rasiidka iyo diiwaanka deyntu u abuurmaan.',
        },
        {
          title: 'Sida loo hubiyo EVC Plus, Zaad & Sahal',
          body: 'Marka aad qaaddo lacag moobil ah, geli lambarka tixraaca SMS-ka. Xisaabiyuhu wuxuu ka hubin karaa qaybta Lacag-bixinta (Payments -> Reconcile).',
        },
        {
          title: 'Kala saarista Iibsiga Alaabta & Kharashaadka',
          body: 'Alaabta aad dib u iibinayso ku diiwaangeli qaybta "Iibsiga Alaabta (Purchases)" si ay kaydka ugu biirto. Kirada, korontada iyo mushaharka ku diiwaangeli qaybta "Kharashaadka (Expenses)".',
        },
      ]
    : [
        {
          title: 'Running POS & Credit Sales',
          body: 'Open POS, scan or tap products, and select a registered customer whenever recording partial payments or on-account credit sales.',
        },
        {
          title: 'Reconciling EVC Plus, Zaad & Sahal',
          body: 'Capture SMS reference numbers during checkout, then verify them against your merchant statement inside Payments.',
        },
        {
          title: 'Purchases vs Operating Expenses',
          body: 'Use Purchases for resale stock so inventory balances update cleanly; use Expenses for rent, electricity, transport, and salaries to avoid double counting.',
        },
      ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Guides */}
      <div className="space-y-4 lg:col-span-5">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-brand-blue">
              <BookOpen className="h-4 w-4" />
              <CardTitle>
                {isSo ? 'Tilmaamaha Degdegga ah' : 'Quick Operations Guides'}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {guides.map((g) => (
              <div key={g.title} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <p className="font-bold text-brand-navy">{g.title}</p>
                <p className="mt-1 leading-relaxed text-slate-600">{g.body}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Submit Ticket & History */}
      <div className="space-y-6 lg:col-span-7">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-brand-blue">
              <MessageSquarePlus className="h-4 w-4" />
              <CardTitle>
                {isSo
                  ? 'U Dir Fariin Caawinaad Kooxda J-Som Tech'
                  : 'Open a J-Som Tech Support Ticket'}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {feedback && (
              <div className="rounded-lg bg-blue-50 p-3 text-xs font-medium text-brand-navy">
                {feedback}
              </div>
            )}
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              label={isSo ? 'Cinwaanka Fariinta' : 'Subject'}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as
                      | 'billing'
                      | 'technical'
                      | 'inventory'
                      | 'pos'
                      | 'onboarding'
                      | 'general'
                  )
                }
                label={isSo ? 'Qaybta' : 'Category'}
              >
                <option value="general">General</option>
                <option value="pos">POS & Receipts</option>
                <option value="inventory">Inventory</option>
                <option value="billing">Subscription & Billing</option>
                <option value="technical">Technical Issue</option>
              </Select>
              <Select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as 'low' | 'normal' | 'high' | 'urgent')
                }
                label={isSo ? 'Mudnaanta' : 'Priority'}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </div>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              label={isSo ? 'Sharaxaad Faahfaahsan' : 'Describe Your Request'}
            />
            <Button
              disabled={isPending}
              onClick={() => {
                setFeedback(null);
                startTransition(async () => {
                  const res = await createSupportTicketAction({
                    subject,
                    category,
                    priority,
                    message,
                  });
                  if (!res.ok) setFeedback(res.error || 'Error');
                  else {
                    setFeedback(`Ticket created: ${res.ticketNumber}`);
                    setSubject('');
                    setMessage('');
                  }
                });
              }}
            >
              {isSo ? 'Dir Fariinta' : 'Submit Support Ticket'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {isSo ? 'Fariimahaagii Hore (Support Tickets)' : 'Your Support Tickets'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {tickets.length === 0 ? (
              <p className="py-6 text-center text-slate-400">
                {isSo ? 'Weli wax fariin ah ma aadan dirin.' : 'No support tickets opened yet.'}
              </p>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-bold text-brand-navy">
                      {t.ticket_number} — {t.subject}
                    </p>
                    <p className="text-slate-500">
                      {t.category} • {formatDate(t.created_at, locale)}
                    </p>
                  </div>
                  <Badge variant={t.status === 'resolved' ? 'success' : 'info'}>
                    {t.status}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
